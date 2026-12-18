import {conversation,searchSubject} from './search-conversation.js'
import {libraryFollowup} from './site-library-search.js'

const cap=value=>Math.min(12,Math.max(1,value))

// Keep explicit submissions separate from transient keystrokes. Both the
// web client and an MCP conversation use the same edit and carry semantics.
export function reviewTurn(input,previous){
  const {query,scope='all',theme=''}=input
  const prior=previous?.scope===scope&&previous.theme===theme?previous:null
  const turn=conversation(query,prior&&{
    contextQuery:prior.subject,shown:prior.items.length,meta:{desiredCount:prior.desired},
  })
  const follow=prior?.library&&!turn.action&&!turn.independent&&libraryFollowup(prior.subject,query)
  const subject=follow||turn.subject
  const same=prior&&turn.same
  const retain=same&&(turn.action==='add'||turn.action==='limit')
  const continued=same&&(retain||turn.action==='replace')
  const shown=continued?[...new Set([...(prior.shown||[]),...prior.items.map(item=>item.id)])].slice(-120):[]
  const omitted=continued?prior.omitted||[]:[]
  const exclude=[...new Set([...omitted,...shown])].slice(-120)
  const requested=turn.desired||null
  const limit=Number.isSafeInteger(input.limit)&&input.limit>0?Math.min(120,input.limit):120
  const goal=Math.min(limit,requested??6)
  const retained=retain?prior.items.slice(0,goal):[]
  // A smaller maximum is a local projection, also for empty selections.
  const shrinking=turn.action==='limit'&&(goal<=(prior?.desired??6)||
    /只留|只保留|留下|精简|缩减|最多|\b(?:trim|keep|at most|shortlist)\b/iu.test(query))
  const enough=retain&&(shrinking||retained.length>=goal)
  const maximum=cap(goal-retained.length)
  const request={
    query:turn.expand||retain?searchSubject(subject):subject,scope,theme,exclude,maximum,
    expand:turn.expand||!!retained.length,
  }
  return {
    request,enough,
    combine(result){
      const seen=new Set(exclude)
      const extra=[]
      for(const row of result.items||[]){
        if(!row?.id||seen.has(row.id))continue
        seen.add(row.id)
        extra.push(row)
        if(extra.length>=maximum)break
      }
      const items=retained.concat(extra).slice(0,goal)
      return {
        scope,theme,subject,items,shown,desired:requested,library:result.library??(same?prior.library:false),
        // When the result cap was reached, other valid cards may be waiting.
        // Otherwise avoid paying to reconsider an exhausted shortlist.
        omitted:[...new Set([...omitted,...(extra.length<maximum?result.inspected||[]:[])])].slice(-120),
        change:turn.action,retained:retained.length,exhausted:turn.expand&&!extra.length,
      }
    },
  }
}
