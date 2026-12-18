import {reviewTurn} from './review-turn.js'

const url='/api/discovery/review'
const validSource=new Set(['model','cache','shared','none','retained'])
const localReason=new Set(['REVIEW_BUSY','REVIEW_QUOTA','PROVIDER_LIMIT','SEARCH_TIMEOUT',
  'PRIVATE_OR_LONG_QUERY','INVALID_REVIEW','REVIEW_DISABLED'])

async function submit(input,signal,send){
  const response=await send(url,{
    method:'POST',credentials:'same-origin',redirect:'error',priority:'high',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(input),
  })
  const data=await response.json()
  if(!response.ok)throw Error(localReason.has(data?.error)?data.error:'REVIEW_UNAVAILABLE')
  const seen=new Set(input.exclude)
  if(data.scope!==input.scope||data.theme!==input.theme||!validSource.has(data.source)||
    !Number.isSafeInteger(data.reviewed)||data.reviewed<0||data.reviewed>20||
    !Array.isArray(data.items)||data.items.length>Math.min(input.maximum,data.reviewed))throw Error('INVALID_REVIEW')
  if(data.inspected!==undefined&&(!Array.isArray(data.inspected)||data.inspected.length>data.reviewed||
    data.inspected.some(id=>typeof id!=='string'||!id||id.length>260||/\p{Cc}/u.test(id))))throw Error('INVALID_REVIEW')
  for(const item of data.items){
    if(!item?.id||seen.has(item.id)||input.scope!=='all'&&item.channel!==input.scope)throw Error('INVALID_REVIEW')
    seen.add(item.id)
  }
  return data
}

// The server-rendered search entry is usable before the rest of the page.
// Start one ordinary submission, then hand the same validated promise to
// the mounted controller. Dropping or changing the draft revokes its lease.
export function openingReview(query,scope,send=fetch){
  const step=reviewTurn({query,scope})
  const key=JSON.stringify(step.request)
  const controller=new AbortController()
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(4640)])
  const answer=submit(step.request,signal,send)
  // The request can settle before the application is interactive.
  answer.catch(()=>{})
  let used=false
  const cancel=()=>controller.abort()
  return {
    cancel,
    async take(request,owner){
      if(used||JSON.stringify(request)!==key){cancel();throw Error('INVALID_REVIEW')}
      used=true
      if(owner.aborted)cancel()
      owner.throwIfAborted()
      owner.addEventListener('abort',cancel,{once:true})
      try{return await answer}
      catch(error){if(signal.reason?.name==='TimeoutError')throw Error('SEARCH_TIMEOUT');throw error}
      finally{owner.removeEventListener('abort',cancel)}
    },
  }
}

// Only an explicit submission invokes review. Auto-complete, history,
// switching columns and pagination never start a paid request.
export function withReview(local,{send=fetch,timeoutMs=4640,shouldReview=()=>true,opening=()=>null}={}){
  let last,preview,serial=0
  return async (path,payload,signal)=>{
    if(path!=='/api/discovery/prepare'||payload.allowedIds||payload.filters)return local(path,payload,signal)
    const {query,scope,theme='',sessionId}=payload
    const prior=last?.sessionId===sessionId&&last.state.scope===scope&&last.state.theme===theme?last:null
    if(!payload.forceSubmit||!shouldReview()){
      if(prior?.response.query===query)return prior.response
      const data=await local(path,payload,signal)
      signal.throwIfAborted()
      if(data?.mode==='local')preview={sessionId,query,scope,theme,data}
      return data
    }
    const start=performance.now()
    const step=reviewTurn({query,scope,theme},prior?.state)
    const bounded=AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)])
    try{
      const pending=opening()
      const answer=pending?await pending.take(step.request,bounded):step.enough?{...prior.response,items:[],reviewed:0,source:'retained',total:prior.response.totalIndexed}:
        await submit(step.request,bounded,send)
      bounded.throwIfAborted()
      const state=step.combine(answer)
      const count=state.items.length
      const response={mode:'review',retrievalMode:'fast',query,scope,theme,
        refineToken:'review-'+(++serial),totalIndexed:answer.total,model:answer.model,
        reviewSource:answer.source,reviewed:answer.reviewed,semantic:answer.semantic,
        autoReview:false,remainingCount:0,matchCount:count,lexicalMatchCount:count,units:state.items,
        contextQuery:state.subject,desiredCount:state.desired,retainedCount:state.retained,
        change:state.change,exhausted:state.exhausted,searchElapsedMs:Math.round(performance.now()-start)}
      last={state,sessionId,response}
      return response
    }catch(error){
      signal.throwIfAborted()
      // Never resubmit to a different provider. Mark the local results.
      const reviewError=bounded.aborted?'SEARCH_TIMEOUT':
        localReason.has(error.message)?error.message:'REVIEW_UNAVAILABLE'
      const shown=preview?.sessionId===sessionId&&preview.query===query&&preview.scope===scope&&
        preview.theme===theme&&!step.request.expand?preview.data:null
      // Starting a cold local scan after the network deadline can add many
      // seconds. Reuse a completed preview only for this exact input.
      const result=shown||{scope,theme,query,mode:'unavailable',retrievalMode:'incomplete',
        units:[],autoReview:false,remainingCount:0,matchCount:0,lexicalMatchCount:0}
      return {...result,query,reviewError,searchElapsedMs:Math.round(performance.now()-start)}
    }
  }
}
