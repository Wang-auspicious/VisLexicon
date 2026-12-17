import { records } from './search-titles.js'
import { language, asResult, orderMatches, planSearch } from './search-relevance-spoken.js'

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
    const scope = plan.channel
    const key = scope==='curation'||scope==='atlas' ? plan.subject+'/'+scope : plan.subject
    const list=index.preview[key]
    if(!list) return []
    return orderMatches(list,plan).slice(0,6).map(asResult)
  }
  function previewCards(plan) {
    if(!index.cardPreviews) return []
    return preview(plan).flatMap(unit=>{
      const fields=index.cardPreviews[unit.id]
      if(!Array.isArray(fields)) return []
      const [componentType,url,previewKind,tags,resourceType]=fields
      return [{...unit,componentType,previewKind,tags,resourceType,
        previewUrl:url?.replaceAll('{id}',unit.id),provisional:true}]
    })
  }

  async function search(plan,signal,filters=null) {
    const base=index.subjects[plan.subject]
    const detailed=Boolean(filters)
    const facets=base?.facets
    const cues=facets ? [
      ...plan.features.map(([key])=>key),
      ...language.flatMap(([re],i)=>re.test(plan.positive)?['cue'+i]:[])
    ] : []
    // Full cards use the entire matching topic, including later pages.
    const slice=!detailed && cues.filter(k=>['drink','logo','cover','cue0','cue1','cue2','cue5','cue8','cue9'].includes(k))
      .map(k=>facets[k]).filter(Boolean).sort((a,b)=>a.count-b.count)[0]
    const group=slice || base
    const components=plan.channel==='components'
    if(detailed && (!base || (components ? !base.details : !base.related && !base.details))) return null
    let rows,details
    if(group) {
      const primary=group.inline ? {topic:plan.subject,rows:group.inline} : get(group.url,signal)
      const bundles=detailed ? [
        (!plan.channel || components) && group.details,
        !components && group.related,
      ].filter(Boolean) : []
      const [page,...cards]=await Promise.all([primary,...bundles.map(url=>get(url,signal))])
      if(page.topic!==plan.subject || page.rows?.length!==group.count) throw Error('Incomplete subject')
      rows=page.rows
      if(detailed) {
        details=new Map()
        for(const part of cards) {
          if(part.topic!==plan.subject) throw Error('Invalid card data')
          for(const [id,card] of part.details) details.set(id,card)
        }
        rows=rows.filter(([id,channel])=>{
          if(plan.channel && plan.channel!==channel) return false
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
    let matches=orderMatches(rows,plan)
    if (!matches.length && slice) matches=orderMatches((await get(base.url,signal)).rows,plan)
    if(!matches.length && !group) return null
    if(detailed) return matches.map(row=>({ ...asResult(row), ...details.get(row[0]),scope:row[1] }))
    return matches.slice(0,42).map(asResult)
  }
  return {search,preview,previewCards,size:index.size,topicSize:key=>index.subjects[key]?.count}
}

export const spokenIndex=manifest && typeof DecompressionStream==='function'?createSpokenIndex(manifest):null
export function spokenPlan(query,scope,index=spokenIndex) {
  if(!index || query.trim().length<2 || query.length>320 || /^https?:/i.test(query.trim()))return null
  const plan=planSearch(query,scope)
  if(!plan.positive || (!plan.subject && !plan.terms.length))return null
  return plan
}

export function cardPlan(query,scope,theme,index=spokenIndex) {
  const plan=spokenPlan(query,scope,index)
  if(!plan || !index.topicSize(plan.subject))return null
  if(theme && theme!==plan.theme)return null
  // A bare channel with no object would rank a whole library on incidental
  // words. Leave those requests with the channel's own text search.
  if(!plan.family && !plan.terms.length)return null
  return plan
}

// Each text input owns its current result set and page token. Preserve the
// existing request for unsupported queries, restrictions and recovery.
export function componentRequests(request,index=spokenIndex) {
  let serial=0, session=null
  return async (path,payload,signal)=>{
    if (path.startsWith('/api/discovery/page?')) {
      const params=new URLSearchParams(path.split('?')[1])
      if (session && params.get('token')===session.refineToken &&
          params.get('scope')===session.scope && (params.get('theme')||'')===session.theme) {
        signal.throwIfAborted()
        const offset=Number(params.get('offset')), limit=Number(params.get('limit'))
        return {...session,offset,units:session.units.slice(offset,offset+limit)}
      }
    }
    if(path==='/api/discovery/prepare' && !payload.allowedIds &&
       Object.keys(payload.filters||{}).every(k=>['kind','type','source'].includes(k)) &&
       (!payload.filters?.kind || (payload.scope==='components' && payload.filters.kind==='website-component'))) {
      const plan=cardPlan(payload.query,payload.scope,payload.theme,index)
      if(plan) {
        try {
          const start=performance.now()
          const rows=await index.search(plan,signal,payload.filters||{})
          if(rows && (rows.length || payload.scope==='components')) {
            signal.throwIfAborted()
            session={scope:payload.scope,mode:'local',theme:payload.theme||'',query:payload.query,refineToken:'subject-'+(++serial),
              autoReview:false,remainingCount:0,matchCount:rows.length,lexicalMatchCount:rows.length,
              totalIndexed:index.topicSize(plan.subject),searchElapsedMs:Math.round(performance.now()-start),
              retrievalMode:'subject',units:rows}
            return {...session,units:rows.slice(0,payload.limit)}
          }
        }catch(error) { if(signal.aborted) throw error }
      }
      if(payload.refineToken?.startsWith('subject-'))payload={...payload,refineToken:undefined}
    }
    return request(path,payload,signal)
  }
}
