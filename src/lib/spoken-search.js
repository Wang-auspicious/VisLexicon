import {resourceTarget} from './resource-query.js'
import {createCatalog} from './catalog-search.js'
import {conversation,searchSubject} from './search-conversation.js'
import {libraryRequest, libraryHits, libraryFollowup} from './site-library-search.js'
import { wordLocations } from './word-directory.js'
import { records, preparedTitleMatches, titleBucket } from './search-titles.js'
import { language, asResult, orderMatches, planSearch } from './search-relevance-spoken.js'

const loadManifest=import.meta.env?.VITE_SEARCH_SNAPSHOT==='1'
  ? import.meta.glob('../search-snapshot/subjects.json',{import:'default'})['../search-snapshot/subjects.json'] : null

const catalogInfo=import.meta.env?.VITE_SEARCH_SNAPSHOT==='1'
  ? import.meta.glob('../search-snapshot/catalog.json',{eager:true,import:'default'})['../search-snapshot/catalog.json'] : null

const actionPages = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1'
  ? import.meta.glob('../search-snapshot/actions/*.json',{import:'default'}) : {}

const siteModules=import.meta.env?.VITE_SEARCH_SNAPSHOT==='1'
  ? import.meta.glob('../search-snapshot/libraries/*.json',{import:'default'}) : {}
const sitePages={
  agents:siteModules['../search-snapshot/libraries/agents.json'],
  libraries:siteModules['../search-snapshot/libraries/libraries.json'],
}

export function createSpokenIndex(index, read=records, actions=actionPages, sites=sitePages, manifest=catalogInfo) {
  if(manifest && (manifest.version!==index.version || manifest.size!==index.size))throw Error('Invalid catalog release')
  const catalog=manifest?createCatalog(manifest,read):null
  const recent=new Map()
  const locate = wordLocations(index, get)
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
    // Select the same three rarest terms. Coalesce collisions while
    // retaining their original order and separate ID lists.
    const selected=(await locate(plan.terms,signal)).slice(0,3)
    const requests=new Map()
    const found=await Promise.all(selected.map(async ({word:term,slot,count})=>{
      if (!requests.has(slot)) requests.set(slot,get(index.words[slot],signal))
      const {words,rows}=await requests.get(slot)
      const ids=words[term]
      if(!Array.isArray(ids) || ids.length!==count) throw Error('Incomplete posting list')
      return ids.map(i=>rows[i])
    }))
    return found.flat()
  }
  function preview(plan) {
    if (plan.library) return []
    const scope = plan.channel
    const key = scope==='curation'||scope==='atlas' ? plan.subject+'/'+scope : plan.subject
    const list=index.preview[key]
    if(!list) return []
    return orderMatches(list,plan).slice(0,6).map(asResult)
  }
  function previewCards(plan) {
    if(plan.library)return []
    if(plan.names)return plan.names.slice(0,6).map(unit=>({...unit,tags:[],kind:'website-component',provisional:true}))
    if(!index.cardPreviews) return []
    return preview(plan).flatMap(unit=>{
      const fields=index.cardPreviews[unit.id]
      if(!Array.isArray(fields)) return []
      const [componentType,url,previewKind,tags,resourceType]=fields
      return [{...unit,componentType,previewKind,tags,resourceType,
        previewUrl:url?.replaceAll('{id}',unit.id),provisional:true}]
    })
  }

  async function namedCards(plan,signal,filters) {
    if(!index.prepared?.length)return null
    const urls=new Set(plan.names.map(unit=>index.prepared[titleBucket(unit.id)%index.prepared.length]))
    const parts=await Promise.all([...urls].map(url=>get(url,signal)))
    if(parts.some(part=>part.topic!=='prepared'))throw Error('Wrong title group')
    const byId=new Map(parts.flatMap(part=>part.details))
    return plan.names.map(unit=>{
      const card=byId.get(unit.id)
      if(!card || card.id!==unit.id)throw Error('Missing named component')
      return {...card,scope:'components'}
    }).filter(card=>(!filters.source||card.codeResource?.sourceId===filters.source) &&
      (!filters.type||filters.type===card.componentType))
  }

  async function search(plan,signal,filters=null) {
    const hits=await searchBase(plan,signal,filters)
    if(!catalog||!hits?.length||plan.library||plan.catalog||plan.names||!plan.family)return hits
    const sorted=await catalog.refine(hits,plan,signal)
    const names=new Set(),front=[],tail=[]
    for(const item of sorted){
      const key=(item.nameEn || item.nameZh || item.id).trim().toLowerCase()
      if(names.has(key))tail.push(item)
      else {names.add(key);front.push(item)}
    }
    return front.concat(tail)
  }
  async function searchBase(plan,signal,filters=null,useFacets=true) {
    if(plan.catalog){
      const ids=await catalog.promote(await catalog.rank(plan,filters||{},signal),plan,signal)
      return catalog.cards(ids.slice(0,plan.limit||12),signal)
    }
    if (plan.library) {
      const page=await sites[plan.library.agents?'agents':'libraries']()
      signal?.throwIfAborted()
      if (page.version!==index.version || page.total!==(index.channels?.curation ?? index.size)) throw Error('Invalid site release')
      const hits=libraryHits(plan.library,page.items)
      return filters ? hits : hits.slice(0,42)
    }
    if(plan.names) return namedCards(plan,signal,filters||{})
    const action = useFacets && plan.variants?.some(([key])=>key===plan.subject)
      && actions['../search-snapshot/actions/'+plan.subject+'.json']
    if (action) {
      // Check both the release and the active user filters. A missing
      // deployment or an empty intersection must use the full subject.
      try {
        const part=await action()
        signal?.throwIfAborted()
        if (part.version!==index.version || part.topic!==plan.subject) throw Error('Wrong action index')
        const details=new Map(part.entries.map(([row,card])=>[row[0],card]))
        const rows=part.entries.filter(([row,card])=>
          (!plan.channel || row[1]===plan.channel) &&
          (!filters?.type || filters.type===card.componentType) &&
          (!filters?.source || filters.source===card.codeResource?.sourceId)).map(([row])=>row)
        const matches=orderMatches(rows,plan)
        if (matches.length) return filters
          ? matches.map(row=>({...asResult(row),...details.get(row[0]),scope:row[1]}))
          : matches.slice(0,42).map(asResult)
      } catch { signal?.throwIfAborted() }
    }
    const base=index.subjects[plan.subject]
    const detailed=Boolean(filters)
    const facets=base?.facets
    const cues=facets ? [
      ...plan.features.map(([key])=>key),
      ...language.flatMap(([re],i)=>re.test(plan.positive)?['cue'+i]:[])
    ] : []
    // Use the same evidence in both interfaces. A facet contains all
    // published items with the requested feature, not a top-k sample.
    const slice=useFacets && cues.filter(k=>['drink','logo','cover','cue0','cue1','cue2','cue5','cue8','cue9'].includes(k))
      .map(k=>facets[k]).filter(item=>item && (!detailed || item.joined)).sort((a,b)=>a.count-b.count)[0]
    const group=slice || base
    const components=plan.channel==='components'
    if(detailed && (!base || (components ? !base.details : !base.related && !base.details))) return null
    let rows,details
    if(group) {
      const joined=detailed && group.joined
      const primary=joined ? get(group.related,signal) : group.inline ? {topic:plan.subject,rows:group.inline} : get(group.url,signal)
      const bundles=detailed && !joined ? [
        (!plan.channel || components) && group.details,
        !components && group.related,
      ].filter(Boolean) : []
      const [page,...cards]=await Promise.all([primary,...bundles.map(url=>get(url,signal))])
      rows=joined ? page.entries.map(([row])=>row) : page.rows
      if(page.topic!==plan.subject || rows?.length!==group.count) throw Error('Incomplete subject')
      if(detailed) {
        details=new Map()
        if(joined)for(const [row,card] of page.entries)details.set(row[0],card)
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
    const matches=orderMatches(rows,plan)
    if (!matches.length && slice) return searchBase(plan,signal,filters,false)
    if(!matches.length && !group) return null
    if(detailed) return matches.map(row=>({ ...asResult(row), ...details.get(row[0]),scope:row[1] }))
    return matches.slice(0,42).map(asResult)
  }
  return {search,preview,previewCards,catalog,size:index.size,libraries:Boolean(sites.agents&&sites.libraries),
    topicSize:key=>key==='siteLibraries'?(index.channels?.curation??index.size):index.subjects[key]?.count}
}

// Start reading the snapshot in parallel with the route. An immediate input
// waits for the same promise, not a second copy or the legacy full search.
export function deferSpokenIndex(load) {
  let engine, pending
  const prepare=()=>{
    if (!pending) pending=load().then(value=>{engine=value;return value}).catch(error=>{
      pending=undefined
      throw error
    })
    return pending
  }
  return {
    prepare,
    ready:()=>Boolean(engine),
    get catalog(){return engine?.catalog ?? catalogInfo},
    get libraries(){return engine?.libraries ?? Boolean(sitePages.agents&&sitePages.libraries)},
    topicSize:key=>engine?.topicSize(key),
    preview:plan=>engine?.preview(plan)??[],
    previewCards:plan=>engine?.previewCards(plan)??[],
    async search(plan,signal,filters){
      const current=await prepare()
      signal?.throwIfAborted()
      return current.search(plan,signal,filters)
    },
  }
}
export const spokenIndex=loadManifest && typeof DecompressionStream==='function'
  ? deferSpokenIndex(async()=>createSpokenIndex(await loadManifest())):null
if (spokenIndex && typeof document!=='undefined') void spokenIndex.prepare().catch(()=>{})

export function spokenPlan(query,scope,index=spokenIndex) {
  if(!index || query.trim().length<2 || query.length>320 || /^https?:/i.test(query.trim()))return null
  if(index.catalog)query=searchSubject(query.normalize('NFKC'))
  const library=index.libraries && libraryRequest(query,scope)
  if(library) return {library,channel:'curation',subject:'siteLibraries',needs:library.needs,negative:[],terms:[]}
  const medium=index.catalog?resourceTarget(scope,query):{scope}
  if(index.catalog && scope==='all'){
    const noun=query.replace(/(?:不要|不想要|排除|不看|别给我|without)\s*[^，,;。]+/gi,'')
    if(/组件(?!库|集|站|网站|设计规范|规范|套件)|控件|\b(?:component|widget)s?\b/i.test(noun) &&
      !/组件库|网站库|官网|图鉴|叫什么|术语|设计规范|提示词|\b(?:libraries|library|kits?|skill)\b/i.test(noun))
      Object.assign(medium,{scope:'components',theme:''})
  }
  const plan=planSearch(query,medium.scope)
  if(medium.theme){plan.theme=medium.theme;plan.subject=medium.theme}
  if(index.catalog && (!plan.subject || /\b(?:mit|apache|bsd|gpl|isc)\b/i.test(query))) {
    return {...plan,catalog:true}
  }
  if(!plan.positive || (!plan.subject && !plan.terms.length))return null
  return plan
}

export function cardPlan(query,scope,theme,index=spokenIndex) {
  const plan=spokenPlan(query,scope,index)
  if(!plan)return null
  if(plan.library)return theme ? null : plan
  if(!plan.subject && !theme && !plan.negative.length && !Object.values(plan.needs).some(Boolean)) {
    const names=preparedTitleMatches(query,scope,Number.MAX_SAFE_INTEGER)
    if(names.length)return {...plan,names,catalog:false}
  }
  if(plan.catalog || !index.topicSize(plan.subject) || (theme && theme!==plan.theme)){
    return index.catalog?{...plan,theme:theme||plan.theme,catalog:true}:null
  }
  // A bare channel with no object would rank a whole library on incidental
  // words. Leave those requests with the channel's own text search.
  if(!plan.family && !plan.terms.length)return index.catalog?{...plan,catalog:true}:null
  return plan
}

// The result cursor retains ranked IDs and hydrates only visible cards.
// Conversation state belongs to one input, session, scope and theme.
export function componentRequests(request,index=spokenIndex) {
  let serial=0, session=null
  async function page(cursor,offset,limit,signal){
    const stop=Math.min(cursor.order.length,offset+limit)
    const items=cursor.order.slice(offset,stop)
    const units=cursor.catalog ? await cursor.catalog.cards(items,signal) : items
    signal.throwIfAborted()
    cursor.shown=Math.max(cursor.shown,stop)
    return {...cursor.meta,offset,units}
  }
  return async (path,payload,signal)=>{
    if (path.startsWith('/api/discovery/page?')) {
      const params=new URLSearchParams(path.split('?')[1])
      if (session && params.get('token')===session.meta.refineToken &&
          params.get('scope')===session.meta.scope && (params.get('theme')||'')===session.meta.theme) {
        return page(session,Number(params.get('offset')),Number(params.get('limit')),signal)
      }
    }
    if(path==='/api/discovery/prepare' && !payload.allowedIds &&
       Object.keys(payload.filters||{}).every(k=>['kind','type','source'].includes(k)) &&
       (!payload.filters?.kind || (payload.scope==='components' && payload.filters.kind==='website-component'))) {
      const start=performance.now()
      const engine=index?.prepare ? await index.prepare().catch(()=>null) : index
      signal.throwIfAborted()
      const previous=session && payload.refineToken===session.meta.refineToken &&
        payload.scope===session.meta.scope && payload.sessionId===session.id &&
        (payload.theme||'')===session.meta.theme ? session:null
      const turn=conversation(payload.query,previous)
      const follow=previous?.meta.retrievalMode==='library' && !turn.expand && turn.action!=='limit' &&
        libraryFollowup(previous.contextQuery,payload.query)
      const query=follow || turn.subject
      const plan=cardPlan(query,payload.scope,payload.theme,engine)
      if(plan && !(plan.library && Object.values(payload.filters||{}).some(Boolean))) {
        try {
          const filters=payload.filters||{}
          let catalog=plan.catalog ? engine.catalog:null
          let rows
          // Keep precise interaction matches and reviewed permission evidence.
          // Other natural language uses the same scoped, sparse index.
          if(!catalog)rows=await engine.search({...plan,expand:turn.expand},signal,filters)
          if(!plan.library && engine.catalog && (!rows || !rows.length))catalog=engine.catalog
          if(catalog){
            rows=await catalog.rank({...plan,expand:turn.expand},filters,signal)
            rows=await catalog.promote(rows,plan,signal)
          }
          if(rows && (rows.length || plan.library || catalog || payload.scope==='components')) {
            signal.throwIfAborted()
            const key=item=>catalog?item:item.id
            const prior=turn.same && previous && Boolean(previous.catalog)===Boolean(catalog) ? previous:null
            const seen=new Set(prior?[...prior.skipped,...prior.order.slice(0,prior.shown).map(key)]:[])
            if(prior && turn.expand){
              if(turn.action==='add'){
                const retained=prior.order.slice(0,prior.shown)
                rows=retained.concat(rows.filter(item=>!seen.has(key(item))))
              }else rows=rows.filter(item=>!seen.has(key(item)))
            }
            const desired=turn.desired || null
            const order=desired ? rows.slice(0,desired):rows
            const cursor={contextQuery:query,id:payload.sessionId,catalog,order,shown:0,
              skipped:seen,
              meta:{scope:payload.scope,mode:'local',theme:payload.theme||'',query:payload.query,refineToken:'subject-'+(++serial),
                autoReview:false,remainingCount:0,matchCount:order.length,lexicalMatchCount:order.length,
                totalIndexed:catalog?catalog.size:plan.names?.length ?? engine.topicSize(plan.subject),
                retrievalMode:plan.library?'library':catalog?'catalog':'subject',contextQuery:query,desiredCount:desired,
                availableCount:rows.length,change:turn.action,
                exhausted:turn.expand && rows.length<=(turn.action==='add'?turn.shown:0),
                missingVisual:plan.library && !rows.length && plan.library.details.find(detail=>!detail.exclude)?.noun}}
            const result=await page(cursor,0,payload.limit||18,signal)
            cursor.meta.searchElapsedMs=result.searchElapsedMs=Math.round(performance.now()-start)
            session=cursor
            return result
          }
        }catch(error) { if(signal.aborted || plan.library || engine.catalog) throw error }
      }
      if(payload.refineToken?.startsWith('subject-'))payload={...payload,refineToken:undefined}
    }
    return request(path,payload,signal)
  }
}
