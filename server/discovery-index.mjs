import { extendSiteSearch } from '../src/lib/site-search-publication.js'
import {currentScopes} from '../src/lib/discovery-resource-ids.js'
import { guardLegacyScreenshot } from '../src/lib/component-preview-state.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { atlasSearchFiles, atlasSearchUnits } from './atlas-search.mjs'
import { DISCOVERY_SCOPES, inTheme } from '../src/lib/discovery-scopes.js'
import { verifyPublicRelations } from './published-relations.mjs'
import { componentCodeIndexFile, componentCodeUnits } from './component-code-index.mjs'
export async function discoveryDataFile(root, name) {
  const local = path.join(root, 'data/discovery/local-public', name)
  try { await fs.access(local); return local }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  return path.join(root, 'public/data/discovery', name)
}
export async function discoveryIndexFiles(root, scope) {
  if (!Object.hasOwn(DISCOVERY_SCOPES, scope)) throw Error('INVALID_SCOPE')
  return [path.join(root, `public/data/discovery/scopes/${scope}.json`), await discoveryDataFile(root, 'index.json'), await discoveryDataFile(root, 'relations.json'), ...(scope === 'atlas' ? await atlasSearchFiles(root) : []), ...(scope === 'curation' ? [await componentCodeIndexFile(root),path.join(root, 'src/site-supplement/discovery.json')] : [])]
}
export async function loadDiscoveryIndex(root,scope,theme='') {
  if(currentScopes.includes(scope)||scope==='all'){
    const app = new URL('../src/lib/edition-index.js', import.meta.url)
    const {currentIndex}=await import(app.href)
    if(scope!=='all')return currentIndex(scope,theme)
    const inputs=await Promise.all(['curation','atlas'].map(k=>loadDiscoveryIndex(root,k)))
    const units=inputs.flatMap(i=>i.units.map(u=>({...u,scope:'all',channel:u.kind==='website-component'?'components':i.scope})))
    return currentIndex(scope,theme,{units,themes:['components','atlas','curation']})
  }
  if(!Object.hasOwn(DISCOVERY_SCOPES,scope))throw new Error('INVALID_SCOPE')
  const read=p=>fs.readFile(path.join(root,p),'utf8').then(JSON.parse)
  const readPrivate=async name=>JSON.parse(await fs.readFile(await discoveryDataFile(root,name),'utf8'))
  const [initial,captures,relations]=await Promise.all([read(`public/data/discovery/scopes/${scope}.json`),readPrivate('index.json'),readPrivate('relations.json').catch(error=>{if(error.code==='ENOENT')return {relations:[]};throw error})])
  const sitePublication = scope === 'curation'
    ? await read('src/site-supplement/discovery.json').catch(error => {
        if (error.code === 'ENOENT') return null
        throw error
      })
    : null
  const base = extendSiteSearch(initial, sitePublication)
  if(relations.revision || relations.relations?.length)verifyPublicRelations(root)
  const relatedSites=new Map()
  for(const relation of relations.relations||[]){
    if(!relatedSites.has(relation.unitId))relatedSites.set(relation.unitId,[])
    relatedSites.get(relation.unitId).push(relation.site)
  }
  const additions=captures.units.filter(x=>scope==='atlas'?x.kind==='atlas-effect':scope==='curation'&&x.kind==='website-component').map(unit=>({...unit,scope,theme:unit.familyId?.split('/')[1]||unit.componentType,relatedSites:relatedSites.get(unit.id)||[]}))
  const terms=scope==='atlas'?await atlasSearchUnits(root):[]
  const code=scope==='curation'?await componentCodeUnits(root):[]
  const codeById=new Map(code.map(u=>[u.id,u]))
  const seen=new Set([...additions,...base.units,...terms].map(u=>u.id))
  const units=[...additions,...base.units,...terms].map(unit=>codeById.has(unit.id)?{...unit,codeResource:codeById.get(unit.id).codeResource}:unit).concat(code.filter(u=>!seen.has(u.id))).filter(unit=>unit.scope===scope).map(guardLegacyScreenshot)
  const themes=[...new Set(units.flatMap(x=>[x.theme,...(x.themes||[])]).filter(Boolean))].sort()
  if(theme&&!themes.includes(theme))throw new Error('INVALID_THEME')
  const selected=units.filter(unit=>inTheme(unit,theme))
  const generatedAt=crypto.createHash('sha256').update(JSON.stringify({base,captures: additions,relations,terms,code})).digest('hex')
  return {schemaVersion:'scoped-discovery/1.0',generatedAt,scope,theme,themes,units:selected,counts:{indexedInstances:selected.length,reviewedCaptures:selected.filter(x=>x.verification==='capture-v2-reviewed').length},examples:scope==='curation'?['有源码的免费组件库','适合做网站动效的工具','开源的按钮组件']:selected.flatMap(x=>x.exampleQueries||[]).slice(0,4)}
}
