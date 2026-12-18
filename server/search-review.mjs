import {dimensions,reviewLimits,safePrompt,reviewScopes} from './candidate-review.mjs'
import {reviewTurn} from '../src/lib/review-turn.js'
import {randomUUID} from 'node:crypto'

const elapsed=then=>Math.round(performance.now()-then)
const failures=new Set(['REVIEW_DISABLED','REVIEW_BUSY','REVIEW_QUOTA','PROVIDER_LIMIT',
  'INVALID_REVIEW','PROVIDER_UNAVAILABLE','PRIVATE_OR_LONG_QUERY','INVALID_SEARCH','SEARCH_TIMEOUT'])

export function reviewFailure(error){
  if(error?.name==='TimeoutError')return 'SEARCH_TIMEOUT'
  return failures.has(error?.message)?error.message:'REVIEW_UNAVAILABLE'
}

export function validateReviewRequest(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_SEARCH')
  const {query,scope='all',theme='',maximum=6,exclude=[],expand=false}=input
  if(!safePrompt(query))throw Error('PRIVATE_OR_LONG_QUERY')
  if(!reviewScopes.includes(scope)||theme!==''&&
    (scope!=='skills'||!['design','image'].includes(theme))||
    !Number.isSafeInteger(maximum)||maximum<1||maximum>reviewLimits.results||
    !Array.isArray(exclude)||exclude.length>120||typeof expand!=='boolean'||
    exclude.some(x=>typeof x!=='string'||!x||x.length>260||/\p{Cc}/u.test(x)))throw Error('INVALID_SEARCH')
  return {query:query.trim(),scope,theme,maximum,exclude,expand}
}

export const reviewDepth=query=>dimensions(query,true).length?64:reviewLimits.choices+6

// All callers nominate from the deployment's own release. Only a bounded
// list of public fields is serialized for review. No browser-supplied cards.
export function createReviewSearch({catalogue,semantic,select,timeoutMs=4120,onPool}){
  if(!catalogue?.reviewPool||!select)return null
  return async function search(input,{signal:outer,alternatives=[]}={}){
    const start=performance.now()
    const request=validateReviewRequest(input)
    const deadline=AbortSignal.timeout(timeoutMs)
    const signal=outer?AbortSignal.any([outer,deadline]):deadline
    signal.throwIfAborted()
    const connection=select.prepare?.(signal)
    try{
      const pool=await catalogue.reviewPool({...request,alternatives,semantic,signal,
        limit:reviewDepth(request.query)})
      signal.throwIfAborted()
      const poolMs=elapsed(start)
      onPool?.(pool,request)
      const ranking=performance.now()
      let result
      try{
        result=await select({...request,rows:pool.rows,signal,connection})
        signal.throwIfAborted()
      }catch(error){
        // MCP callers can judge an already materialized deck themselves.
        // Never attach this fallback to an HTTP response or cancelled request.
        if(pool.rows.length&&(!outer?.aborted||outer.reason?.name==='TimeoutError')){
          const failure=Error(reviewFailure(error))
          failure.pool=pool.rows
          failure.poolMs=poolMs
          failure.reviewMs=elapsed(ranking)
          throw failure
        }
        throw error
      }
      return {
        scope:request.scope,theme:request.theme,revision:pool.revision,total:pool.total,library:pool.library,
        proposed:pool.rows.length,semantic:Boolean(pool.proximity),semanticState:pool.proximityState||'not_needed',...result,
        timings:{poolMs,reviewMs:elapsed(ranking),totalMs:elapsed(start)},
      }
    }finally{connection?.close()}
  }
}

// A client must explicitly present the last handle. A new conversation
// cannot inherit constraints or previous results from another MCP call.
export function reviewConversation(search,{ttl=900000}={}){
  const turns=new Map()
  return async function run(args,signal){
    const prior=args.continuation&&turns.get(args.continuation)
    if(args.continuation&&(!prior||prior.until<=Date.now()||args.scope&&args.scope!==prior.state.scope)){
      throw Error('STALE_CONTINUATION')
    }
    const step=reviewTurn({...args,scope:args.scope||prior?.state.scope||'all'},prior?.state)
    const result=step.enough?{...prior.result,source:'retained',usage:undefined,inspected:undefined,reviewed:0,rows:[],
      timings:{poolMs:0,reviewMs:0,totalMs:0}}:
      await search(step.request,{signal,alternatives:args.queries||[]})
    const state=step.combine({library:result.library,inspected:result.inspected,items:result.rows.map(hit=>({id:hit.unit.id,hit}))})
    const continuation=randomUUID()
    for(const [key,value]of turns)if(value.until<=Date.now())turns.delete(key)
    if(turns.size>=24)turns.delete(turns.keys().next().value)
    turns.set(continuation,{state,result,until:Date.now()+ttl})
    return {...result,rows:state.items.map(item=>item.hit),continuation,subject:state.subject,
      desired:state.desired,retained:state.retained,change:state.change,exhausted:state.exhausted}
  }
}
