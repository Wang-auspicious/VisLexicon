import { records } from './search-titles.js'
import { asResult, orderMatches, planSearch } from './search-relevance-spoken.js'

const manifest=import.meta.env?.VITE_SEARCH_SNAPSHOT==='1'
  ? import.meta.glob('../search-snapshot/subjects.json',{eager:true,import:'default'})['../search-snapshot/subjects.json'] : null

export function createSpokenIndex(index, read=records) {
  const recent=new Map()
  let vocabulary
  async function get(url, signal) {
    signal?.throwIfAborted()
    if(recent.has(url)) return recent.get(url)
    const page=await read(url,signal)
    signal?.throwIfAborted()
    if(page.version!==index.version) throw Error('Wrong discovery snapshot')
    if(recent.size>=8) recent.delete(recent.keys().next().value)
    recent.set(url,page)
    return page
  }
  async function byWord(plan,signal) {
    if(!vocabulary) {
      const {directory}=await get(index.lexicon,signal)
      vocabulary=new Map(directory.map(([word,slot,count])=>[word,{slot,count}]))
    }
    const terms=plan.terms.filter(term=>vocabulary.has(term))
      .sort((a,b)=>vocabulary.get(a).count-vocabulary.get(b).count)
    // Use the most selective posting lists for candidate generation; test
    // all words again when ranking. No single bucket collision admits a hit.
    const found=await Promise.all(terms.slice(0,3).map(async term=>{
      const {slot,count}=vocabulary.get(term)
      const {words,rows}=await get(index.words[slot],signal)
      const ids=words[term]
      if(!Array.isArray(ids) || ids.length!==count) throw Error('Incomplete posting list')
      return ids.map(i=>rows[i])
    }))
    return found.flat()
  }
  function preview(plan) {
    const list=index.preview[plan.subject]
    if(!list || (plan.channel && plan.channel!=='components')) return []
    return orderMatches(list,plan).slice(0,6).map(asResult)
  }
  async function search(plan,signal,filters=null) {
    const group=index.subjects[plan.subject]
    const detailed=Boolean(filters)
    if(detailed && !group?.details) return null
    let rows,details
    if(group) {
      const [page,extra]=await Promise.all([get(group.url,signal),detailed?get(group.details,signal):null])
      if(page.topic!==plan.subject || page.rows?.length!==group.count) throw Error('Incomplete subject')
      rows=page.rows
      if(detailed) {
        if(extra.topic!==plan.subject) throw Error('Invalid card data')
        details=new Map(extra.details)
        rows=rows.filter(([id,channel])=>{
          if(channel!=='components') return false
          const card=details.get(id)
          if (!card) throw Error('Missing card')
          return (!filters.source || filters.source===card.codeResource?.sourceId) &&
            (!filters.type || filters.type===card.componentType)
        })
      }
    } else {
      rows=await byWord(plan,signal)
    }
    signal?.throwIfAborted()
    const matches=orderMatches(rows,plan)
    if(!matches.length && !group) return null
    if(detailed) return matches.map(row=>({ ...asResult(row), ...details.get(row[0]),scope:'components' }))
    return matches.slice(0,42).map(asResult)
  }
  return {search,preview}
}

export const spokenIndex=manifest && typeof DecompressionStream==='function'?createSpokenIndex(manifest):null
export function spokenPlan(query,scope) {
  if(!spokenIndex || query.trim().length<2 || query.length>320 || /^https?:/i.test(query.trim()))return null
  const plan=planSearch(query,scope)
  if(!plan.positive || (!plan.subject && !plan.terms.length))return null
  return plan
}

// Per-input sessions keep differently filtered result sets and page tokens
// isolated. The original handler owns unsupported topics and network retries.
export function componentRequests(request) {
  let serial=0, session=null
  return async (path,payload,signal)=>{
    if (path.startsWith('/api/discovery/page?')) {
      const params=new URLSearchParams(path.split('?')[1])
      if (session && params.get('token')===session.refineToken) {
        signal.throwIfAborted()
        const offset=Number(params.get('offset')), limit=Number(params.get('limit'))
        return {...session,offset,units:session.units.slice(offset,offset+limit)}
      }
    }
    if(path==='/api/discovery/prepare' && payload.scope==='components' && !payload.allowedIds && !payload.theme &&
       Object.keys(payload.filters||{}).every(k=>['kind','type','source'].includes(k))) {
      const plan=spokenPlan(payload.query,'components')
      if(plan?.family) {
        try {
          const rows=await spokenIndex.search(plan,signal,payload.filters||{})
          if(rows) {
            signal.throwIfAborted()
            session={scope:'components',mode:'local',theme:'',query:payload.query,refineToken:'subject-'+(++serial),
              autoReview:false,remainingCount:0,matchCount:rows.length,units:rows}
            return {...session,units:rows.slice(0,payload.limit)}
          }
        }catch(error) { if(signal.aborted) throw error }
      }
      if(payload.refineToken?.startsWith('subject-'))payload={...payload,refineToken:undefined}
    }
    return request(path,payload,signal)
  }
}
