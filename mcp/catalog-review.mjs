import path from 'node:path'
import {mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {reviewRuntime} from '../server/review-runtime.mjs'
import {reviewFailure,reviewDepth} from '../server/search-review.mjs'
import {annotatedRows} from '../server/candidate-review.mjs'

// Reuse a prepared pool on model failure. This function never creates a
// network client. A caller-supplied model is responsible for the final choice.
export async function agentCandidates({catalogue, semantic, query, scope='all',
  alternatives=[], limit=20, rows, present, signal}) {
  const count=Math.min(60,Math.max(1,Math.trunc(limit)||20))
  const pool=rows ? {rows} : await catalogue.reviewPool({
    query, scope, alternatives:alternatives.filter(t=>t!==query).slice(0,4), semantic,
    signal, theme:'', exclude:[], expand:false, limit:Math.max(reviewDepth(query),count),
  })
  const annotated=annotatedRows(pool.rows,query,scope,count)
  const items=await present(annotated.map(row=>row.hit))
  return {
    items:items.map((item,index)=>({...item,...annotated[index].evidence})),
    semanticState:pool.proximityState,
  }
}

export function mcpReview({catalogue,openSemantic,key,env=process.env}){
  if(!catalogue||!key)return null
  const file=env.TASTE_REVIEW_DB||path.join(homedir(),'.cache','taste-mode','review.sqlite')
  mkdirSync(path.dirname(file),{recursive:true})
  const semantic=openSemantic?.()
  let runner
  try{
    runner=reviewRuntime({
      catalogue,semantic,apiKey:key,file,
      quota:{calls:Number(env.TASTE_REVIEW_DAILY_CALLS||60),tokens:Number(env.TASTE_REVIEW_DAILY_TOKENS||120000)},
    })
    if(!runner){semantic?.close();return null}
  }catch(error){semantic?.close();throw error}
  const ready=runner.ready.catch(()=>false)
  return {
    ready,
    close(){runner.close()},
    async run(args,present){
      const start=performance.now()
      const signal=AbortSignal.timeout(4350)
      // Retrieval and model readiness overlap in the catalog reader.
      const decision=await runner.conversation(args,signal)
      const presented=await present(decision.rows)
      const observations=new Map(annotatedRows(decision.rows,decision.subject,decision.scope,decision.rows.length)
        .map(({hit,evidence})=>[hit.unit.id,evidence]))
      const candidates=presented.map((item,i)=>({...item,...observations.get(decision.rows[i].unit.id)}))
      const count=decision.desired??6
      return {
        mode_used:decision.source==='none'&&!candidates.length?'no_candidates':'fast',
        requested_mode:'fast',scope:decision.scope,query:args.query,context_query:decision.subject,
        target_count:Math.min(count,args.limit||count),pool_size:decision.proposed,
        reviewed_count:decision.reviewed,qualified_count:candidates.length,
        model:decision.model,decision_source:decision.source,usage:decision.usage,
        semantic_recall:decision.semantic,semantic_state:decision.semanticState,continuation:decision.continuation,
        retained_count:decision.retained,change:decision.change,exhausted:decision.exhausted,
        timings:{...decision.timings,totalMs:Math.round(performance.now()-start)},
        candidates,
        next_step:candidates.length?
          'Return only the selected items in this order. Verify visual or licensing claims from the original evidence.':
          'No supported match in this pool. Do not fill the result from unreviewed candidates.',
      }
    },
  }
}

export function mcpFailure(error){
  return error?.message==='STALE_CONTINUATION'?'STALE_CONTINUATION':reviewFailure(error)
}
