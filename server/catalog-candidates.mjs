// On-disk searches use the same plan, proof checks and exact release as the UI.
// Alternate phrasings supply terms. They cannot override the original filters.
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import path from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {createCatalog} from '../src/lib/catalog-search.js'
import {catalogPlan} from '../src/lib/catalog-intent.js'
import {licence} from '../src/lib/catalog-filter.js'
import {libraryHits} from '../src/lib/site-library-search.js'

import {actionGroups} from '../src/lib/catalog-operations.js'
import {conditions} from '../src/lib/search-clauses.js'
import {searchSubject} from '../src/lib/search-conversation.js'

// Ranks from the two searches have different scales. Preserve strong hits
// from each, reward agreement and postpone identical previews and titles.
export function mergeCatalogRanks(text,semantic,meta,limit) {
  const votes=new Map()
  const add=(id,points)=>votes.set(id,(votes.get(id)||0)+points)
  text.slice(0,limit*4).forEach((id,i)=>add(id,1/(7+i)))
  semantic.slice(0,limit*4).forEach((id,i)=>add(id,1/(8+i)))
  const ordered=[...votes].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
  const first=[],deferred=[],titles=new Set(),twins=new Set(),sources=new Map()
  for(const [id]of ordered){
    const title=id-(meta.title[id]||0),preview=id-(meta.twin?.[id]||0)
    const publisher=meta.vendor[id]
    const count=sources.get(publisher)||0
    if(titles.has(title)||twins.has(preview)||count>=4){
      deferred.push(id)
      continue
    }
    first.push(id)
    titles.add(title);twins.add(preview)
    sources.set(publisher,count+1)
    if(first.length>=limit)break
  }
  return first.concat(deferred).slice(0,limit)
}

// Relative separation within a channel compensates for very different
// score distributions. Keep both the raw semantic rank and the evidence
// rank: a query with few literal matches must still reach the reviewer.
export function semanticRanks(proximity,qualified,ranges){
  const allowed=new Set(qualified.positions)
  const channels=Object.entries(ranges)
  const groups=new Map(),votes=new Map(),balanced=[],specialized=[]
  let rank=0
  for(const [i,similarity,distance=0,across,peak]of proximity){
    if(!allowed.has(i))continue
    const channel=channels.find(([, [lo,hi]])=>i>=lo&&i<hi)?.[0]
    if(!channel)continue
    const group=groups.get(channel)||[]
    const support=qualified.support.get(i)||0
    const value=similarity+Math.min(distance,7)*.005+Math.sqrt(support)*.038
    group.push({i,value})
    groups.set(channel,group)
    votes.set(i,.55/(5+rank++))
    if(across!=null&&peak!=null){
      balanced.push({i,value:across+Math.sqrt(support)})
      specialized.push({i,value:.6*distance+.4*peak+support})
    }
  }
  const ordered=[]
  for(const group of groups.values()){
    group.sort((a,b)=>b.value-a.value)
    group.forEach((hit,i)=>ordered.push({...hit,value:hit.value-Math.log1p(i)*.004}))
  }
  function vote(list,power){
    list.sort((a,b)=>b.value-a.value||a.i-b.i)
    list.forEach(({i},n)=>votes.set(i,votes.get(i)+power/(n+5)))
  }
  vote(ordered,1)
  vote(balanced,.7)
  vote(specialized,.44)
  return [...votes].sort((a,b)=>b[1]-a[1]).map(([i])=>i)
}

// Use the whole sentence as the primary retrieval view. Independent positive
// clauses can offer extra nominees. They never become standalone requests.
export function retrievalViews(plan,alternatives=[]){
  const subject=searchSubject(plan.raw)
  let pieces=conditions(plan.positive).filter(c=>!c.optional)
    .map(c=>searchSubject(c.text))
    .filter(s=>s!==subject&&s.length>=4&&!/^(?:别|不|禁止|排除|避免|without\b|except\b|no\b)/i.test(s))
  if(pieces.length>2)pieces=[pieces[0],pieces.slice(1).sort((a,b)=>b.length-a.length)[0]]
  // Short, one-purpose requests and clauses that merely repeat the
  // full topic do not benefit from an extra encoding. Keep the option for
  // complementary alternatives supplied by an MCP host.
  const intents=pieces.filter(s=>s.length>=5)
  const split=intents.length>=2&&subject.length>=24&&(!plan.explicit||plan.interactive||plan.channel==='curation')
  if(!split)pieces=[]
  const all=[...pieces,...alternatives.filter(s=>typeof s==='string'&&s.trim()&&s.length<=160)]
  return [...new Set(all)].filter(s=>s!==subject).slice(0,3)
}

// An explicit selection in the interface always wins. The caller may
// also name a specific deliverable or an implementation with strict gates.
export function reviewPolicy(plan,scope,theme){
  if(scope!=='all'||theme||plan.theme||plan.library||plan.controls?.strict||
     plan.resource.quote||plan.resource.documentOnly||plan.resource.style||
     plan.resource.beforeAfter||plan.resource.studioOnly||plan.resource.medium||
     plan.resource.motion!=null||plan.resource.depicted?.length||
     actionGroups(plan).some(g=>g.required)||actionGroups(plan,true).length)return plan
  // Ambiguous prose can describe the destination, not the medium of
  // the requested asset. Explicit medium filters keep their own scope.
  if(plan.explicit&&plan.directMedium)return plan
  return plan.channel?{...plan,channel:''}:plan
}

function openPackedCards(root,manifest){
  const folder=path.join(root,'data/discovery')
  const stamp=createHash('sha256').update(fs.readFileSync(path.join(folder,'catalog/catalog.json'))).digest('hex')
  const file=path.join(folder,'review','cards-'+stamp+'.sqlite')
  if(!fs.existsSync(file))return null
  const db=new DatabaseSync(file,{readOnly:true})
  try{
    const meta=db.prepare('SELECT manifest,size FROM release').get()
    if(meta?.manifest!==stamp||meta?.size!==manifest.size)throw Error('Mismatched card projection')
    const lookup=db.prepare('SELECT id,content FROM card WHERE position=?')
    return {
      read(ids){
        return ids.map(i=>{
          const row=lookup.get(i)
          if(!row)throw Error('Missing projected card')
          const unit=JSON.parse(row.content)
          if(unit.id!==row.id)throw Error('Projected card identity mismatch')
          return unit
        })
      },
      close(){db.close()},
    }
  }catch(error){db.close();throw error}
}

function openEvidence(root,manifest) {
  const folder=path.join(root,'data/discovery/review')
  const catalog=fs.readFileSync(path.join(root,'data/discovery/catalog/catalog.json'))
  const stamp=createHash('sha256').update(catalog).digest('hex')
  const file=path.join(folder,'facts-'+stamp+'.sqlite')
  if(!fs.existsSync(file))return null
  const db=new DatabaseSync(file,{readOnly:true})
  try{
    const release=db.prepare('SELECT manifest,catalog,size FROM release').get()
    if(release?.catalog!==manifest.version||release?.size!==manifest.size||
        release.manifest!==stamp){
      db.close()
      return null
    }
    const select=db.prepare('SELECT id,atoms FROM evidence WHERE i=?')
    return {
      lookup(i,id){
        const row=select.get(i)
        if(!row||row.id!==id)return null
        return JSON.parse(row.atoms)
      },
      close(){db.close()},
    }
  }catch(error){db.close();throw error}
}

export function openCatalog(root,{cacheSize=100}={}) {
  const directory=path.join(root,'data/discovery/catalog')
  const file=path.join(directory,'catalog.json')
  if(!fs.existsSync(file))return null
  const read=name=>JSON.parse(fs.readFileSync(path.join(directory,name),'utf8'))
  const manifest=read('catalog.json')
  const catalog=createCatalog(manifest,async url=>{
    if(!/^\/assets\/(?:cards|lex|attributes|vocabulary)-[0-9a-f]{16}\.js$/.test(url))throw Error('Unexpected catalog part')
    const encoded=fs.readFileSync(path.join(directory,path.basename(url)),'utf8')
    const bytes=Buffer.from(JSON.parse(encoded.slice('export default '.length)),'base64')
    if(!url.endsWith(createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.js'))throw Error('Catalog checksum mismatch')
    return JSON.parse(gunzipSync(bytes))
  },{cacheSize})
  const siteIndex=new Map()
  let bindings,packed
  const search=async(query,alternatives=[],scope='all',limit=28)=>{
    const base=catalogPlan(query,scope)
    if(base.library){
      const name=base.library.agents?'agents':'libraries'
      if(!siteIndex.has(name))siteIndex.set(name,read(name+'.json'))
      const data=siteIndex.get(name)
      if(data.version!==manifest.version||data.total!==manifest.channels.curation)throw Error('Catalog version mismatch')
      return libraryHits(base.library,data.items,await catalog.librarySignals(base.library)).slice(0,limit).map((unit,i)=>({unit,score:1/(1+i)}))
    }
    if(base.resource.transactions)return []
    const ids=await ranked(base,alternatives,scope,limit)
    return hydrate([...ids.keys()],ids)
  }
  async function ranked(base,alternatives,scope,limit,signal){
    const variants=new Map()
    variants.set(base.positive,base)
    for(const alt of alternatives){
      if(typeof alt!=='string'||!alt.trim()||alt.length>200||variants.size>=4)continue
      const extra=catalogPlan(alt,base.channel||scope,base.theme,false)
      if(!extra.positive||variants.has(extra.positive)||extra.resource.transactions)continue
      variants.set(extra.positive,{...extra,channel:base.channel||extra.channel,theme:base.theme,
        excluded:base.excluded,avoid:base.avoid,negative:base.negative,needs:base.needs,
        resource:{...extra.resource,requirements:base.needs,restricted:base.resource.restricted,
          depicted:base.resource.depicted,negatives:base.resource.negatives,rejected:base.resource.rejected,motion:base.resource.motion,
          studioOnly:base.resource.studioOnly,medium:base.resource.medium,beforeAfter:base.resource.beforeAfter},
        constraints:base})
    }
    const lists=await Promise.all([...variants.values()].map(plan=>catalog.rank(plan,{},signal)))
    // A reformulation may propose vocabulary, but never replaces an
    // explicit requirement, a named media type or an original exclusion.
    const policy=base.resource
    const guarded=base.excluded||base.controls?.strict||policy.restricted||policy.quote||
      policy.depicted?.length||policy.studioOnly||policy.beforeAfter||policy.motion!=null||
      policy.medium||policy.style||policy.negatives?.length||licence.test(base.raw)||
      /必须|限定|只要|只看|仅限|只接受|\b(?:must|only|except|without)\b/iu.test(base.raw)
    const original=new Set(lists[0])
    const bound=guarded?original:null
    const scores=new Map()
    for(const [j,list]of lists.entries())list.slice(0,Math.max(20,limit*2)).forEach((id,i)=>{
      if(bound&&!bound.has(id))return
      const influence=original.has(id)||!original.size?1:.52
      const add=(j===0?1.5:influence)/(5+i)
      scores.set(id,(scores.get(id)||0)+add)
    })
    const ids=[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,limit)
    return new Map(ids.map(i=>[i,scores.get(i)]))
  }
  async function hydrate(ids,scores,signal){
    signal?.throwIfAborted()
    if(packed===undefined)packed=openPackedCards(root,manifest)
    const units=packed?packed.read(ids):await catalog.cards(ids,signal)
    return units.map((row,i)=>{
      let unit=row
      if(row.channel==='components'&&!row.codeResource?.controlsReady){
        if(bindings===undefined)bindings=openCatalogControls(root)
        const released=bindings?.(row.id)
        if(bindings)unit={...row,codeResource:{...row.codeResource,id:row.id,controlsReady:true,controls:released?.controls||[]}}
      }
      return {unit,score:scores.get(ids[i])||0}
    })
  }
  // Full-text ranks and proximity ranks only nominate a pool. The external
  // review is a separate, explicit action. Private evidence never enters a card.
  let notes
  search.reviewPool=async({query,alternatives=[],scope='all',theme='',expand=false,exclude=[],signal,semantic,limit=22})=>{
    const plan={...catalogPlan(query,scope,theme),expand}
    const hidden=new Set(exclude)
    const depth=Math.min(240,Math.max(38,limit*2+hidden.size))
    const result=(rows,extra={})=>({rows,total:manifest.channels[scope]??manifest.size,
      revision:manifest.version,library:Boolean(plan.library),...extra})
    if(plan.library){
      const hits=await search(query,alternatives,scope,depth)
      return result(hits.filter(v=>!hidden.has(v.unit.id)).slice(0,limit))
    }
    if(plan.resource.transactions)return result([])
    const policy=reviewPolicy(plan,scope,theme)
    const [byText,proximity,{meta}]=await Promise.all([
      ranked(plan,alternatives,scope,depth,signal),
      semantic?.recall({query:searchSubject(query),scope:policy.channel||scope,theme,
        views:retrievalViews(plan,alternatives),signal}),
      catalog.core(signal),
    ])
    signal?.throwIfAborted()
    const proposed=(proximity||[]).map(([i])=>i)
    const neighbours=proposed.length?semanticRanks(proximity,
      await catalog.qualify(policy,proposed,signal),manifest.ranges):[]
    const lexical=[...byText.keys()]
    const positions=mergeCatalogRanks(lexical,neighbours,meta,Math.min(depth,limit+hidden.size+8))
    if(notes===undefined)notes=openEvidence(root,manifest)
    const rows=await hydrate(positions,byText,signal)
    const offered=[]
    for(const [j,row]of rows.entries()){
      if(hidden.has(row.unit.id))continue
      const i=positions[j]
      const facts=notes?.lookup(i,row.unit.id)
      offered.push({...row,features:meta.flags[i],facts})
      if(offered.length>=limit)break
    }
    const proximityState=neighbours.length?'used':proposed.length?'filtered':
      !semantic?'unconfigured':semantic.ready?'unavailable':'loading'
    return result(offered,{proximity:neighbours.length,lexical:lexical.length,proximityState})
  }
  search.warm=async({postings=false}={})=>{
    if(packed===undefined)packed=openPackedCards(root,manifest)
    if(notes===undefined)notes=openEvidence(root,manifest)
    await catalog.core()
    if(postings)await catalog.primeReview()
  }
  search.close=()=>{
    notes?.close()
    bindings?.close?.()
    packed?.close()
  }
  search.version=manifest.version
  return search
}

// An optional, content-bound projection of actual parameter definitions.
// This stays on the MCP host; browser lookups only need the posting lists.
export function openCatalogControls(root){
  const directory=path.join(root,'data/discovery/catalog')
  const file=path.join(directory,'catalog.json')
  if(!fs.existsSync(file))return null
  const manifest=JSON.parse(fs.readFileSync(file,'utf8'))
  if(!/^\/assets\/lex-[0-9a-f]{16}\.js$/.test(manifest.properties||''))return null
  const store=path.join(directory,'controls-'+path.basename(manifest.properties,'.js')+'.sqlite')
  if(!fs.existsSync(store))return null
  const db=new DatabaseSync(store,{readOnly:true})
  const release=db.prepare('SELECT catalog,properties FROM release').get()
  if(release?.catalog!==manifest.version||release?.properties!==manifest.properties){
    db.close()
    throw Error('Control definitions belong to another release')
  }
  const fetch=db.prepare('SELECT document FROM controls WHERE id=?')
  const lookup=id=>{
    const row=fetch.get(id)
    if(!row)return null
    const record=JSON.parse(row.document)
    if(record.id!==id||!Array.isArray(record.controls))throw Error('Incorrect control record')
    return record
  }
  lookup.close=()=>db.close()
  return lookup
}
