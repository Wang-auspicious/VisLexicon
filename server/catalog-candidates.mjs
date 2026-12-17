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

export function openCatalog(root) {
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
  })
  const siteIndex=new Map()
  let bindings
  return async (query,alternatives=[],scope='all',limit=28)=>{
    const base=catalogPlan(query,scope)
    if(base.library){
      const name=base.library.agents?'agents':'libraries'
      if(!siteIndex.has(name))siteIndex.set(name,read(name+'.json'))
      const data=siteIndex.get(name)
      if(data.version!==manifest.version||data.total!==manifest.channels.curation)throw Error('Catalog version mismatch')
      return libraryHits(base.library,data.items,await catalog.librarySignals(base.library)).slice(0,limit).map((unit,i)=>({unit,score:1/(1+i)}))
    }
    if(base.resource.transactions)return []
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
    const lists=await Promise.all([...variants.values()].map(plan=>catalog.rank(plan)))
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
    const units=await catalog.cards(ids)
    return units.map((row,i)=>{
      let unit=row
      if(row.channel==='components'&&!row.codeResource?.controlsReady){
        if(bindings===undefined)bindings=openCatalogControls(root)
        const released=bindings?.(row.id)
        if(bindings)unit={...row,codeResource:{...row.codeResource,id:row.id,controlsReady:true,controls:released?.controls||[]}}
      }
      return {unit,score:scores.get(ids[i])}
    })
  }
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
  return id=>{
    const row=fetch.get(id)
    if(!row)return null
    const record=JSON.parse(row.document)
    if(record.id!==id||!Array.isArray(record.controls))throw Error('Incorrect control record')
    return record
  }
}
