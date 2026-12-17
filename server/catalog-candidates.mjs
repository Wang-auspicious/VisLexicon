// Local MCP reads exactly the browser release. Optional alternate phrasings
// are separate retrievals, never a union of terms that cancels constraints.
import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {createCatalog} from '../src/lib/catalog-search.js'
import {searchSubject} from '../src/lib/search-conversation.js'
import {planSearch} from '../src/lib/search-relevance-spoken.js'
import {libraryRequest,libraryHits} from '../src/lib/site-library-search.js'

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
  return async (query,alternatives,scope,limit)=>{
    query=searchSubject(query.normalize('NFKC'))
    const base=planSearch(query,scope)
    const library=libraryRequest(query,scope)
    if(library){
      const name=library.agents?'agents':'libraries'
      if(!siteIndex.has(name))siteIndex.set(name,read(name+'.json'))
      const data=siteIndex.get(name)
      if(data.version!==manifest.version||data.total!==manifest.channels.curation)throw Error('Catalog version mismatch')
      return libraryHits(library,data.items).slice(0,limit).map((unit,i)=>({unit,score:1/(1+i)}))
    }
    const variants=[...new Set([query,...alternatives.map(q=>searchSubject(q.normalize('NFKC')))])].slice(0,5)
    const lists=await Promise.all(variants.map(async (text,i)=>{
      const plan=i ? {...base,positive:text+' '+(base.positive.match(/\b(?:mit|apache[- ]?2(?:\.0)?|isc|bsd[- ][23]|gpl[- ]?3)\b/i)?.[0]||'')} : base
      const ids=await catalog.rank(plan)
      return catalog.promote(ids.slice(0,limit*2),plan)
    }))
    const scores=new Map()
    for(const [j,list]of lists.entries())list.forEach((id,i)=>{
      const sum=(scores.get(id)||0)+(j===0?1.35:1)/(4+i)
      scores.set(id,sum)
    })
    const ids=[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,limit)
    return (await catalog.cards(ids)).map((unit,i)=>({unit,score:scores.get(ids[i])}))
  }
}
