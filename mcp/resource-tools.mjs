import { statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { rankResources, describeResource, distinctPreviews, resourceFamily } from '../src/lib/resource-search.js'

export const libraryRoot = process.env.TASTE_LIBRARY_ROOT
  ? path.resolve(process.env.TASTE_LIBRARY_ROOT) : fileURLToPath(new URL('..', import.meta.url))
const origin = 'https://taste-mode.com'
const paths = { ppt:'ppt', science:'science', design:'skills/design', graphics:'graphics', image:'skills/image' }
const categories = Object.keys(paths)
const channels = { dataviz:'science', charts:'science', chart:'science', ps:'graphics', ae:'graphics', skill:'design', slides:'ppt', prompts:'image' }
const scopeOf = c => ['design','image'].includes(c) ? 'skills' : c
export const libraryFile = name => pathToFileURL(path.resolve(libraryRoot, name)).href
const { loadSearchableEntries, invalidateImagePassages } = await import(libraryFile('src/lib/resource-passages.js'))

const pending = new Map()
const projected = new WeakMap()
function sectionKeys(input) {
  const key=String(input||'all').toLowerCase()
  if(key==='all')return categories
  if(key==='skills')return ['design','image']
  const name = Object.hasOwn(channels,key) ? channels[key] : key
  if (!categories.includes(name)) throw Error('Invalid resource collection')
  return [name]
}
// The local service is long lived. A publication atomically replaces its JSON
// file. The next image or mixed request must use the same text as a fresh CLI.
const imageFiles = [
  'src/curated-additions/prompt-revisions.json','src/curated-additions/prompts.js',
  'public/data/image-prompts-index.json','src/data/image-prompts.json',
].map(file=>path.join(libraryRoot,file))
let imageVersion
function checkPromptPublication() {
  const version = imageFiles.map(file => {
    const info = statSync(file, { throwIfNoEntry:false, bigint:true })
    return info ? [info.ino, info.mtimeNs, info.size].join('/') : '-'
  }).join('|')
  if (imageVersion !== undefined && imageVersion !== version) {
    invalidateImagePassages()
    imageRecords = undefined
    for (const key of pending.keys()) if (key.split(',').includes('image')) pending.delete(key)
  }
  imageVersion = version
}
async function entries(section) {
  const keys = sectionKeys(section)
  if (keys.includes('image')) checkPromptPublication()
  const cacheKey = keys.join(',')
  if (!pending.has(cacheKey)) {
    const job = Promise.all(keys.map(loadSearchableEntries)).then(sets => sets.flat()).catch(error => {
      if (pending.get(cacheKey) === job) pending.delete(cacheKey)
      throw error
    })
    pending.set(cacheKey,job)
  }
  return pending.get(cacheKey)
}

export function resourceLabel(r) {
  if (projected.has(r)) return projected.get(r)
  const profile=describeResource(r)
  const spec = {
    id:r.id, category:r.category, scope:scopeOf(r.category), zh:r.zh, en:r.en, summary:r.dz || r.descriptionZh,
    format:profile.format || r.resourceType || r.type, group:profile.group, style:profile.style,
    editable:['ppt','science'].includes(r.category), motion:profile.motion, interactive:Boolean(r.recipe),
    url:origin+'/'+paths[r.category]+'/'+encodeURIComponent(r.id),
    preview:r.preview?.startsWith('/') && !r.preview.startsWith('//') ? origin+r.preview : undefined,
  }
  projected.set(r,spec)
  return spec
}

export async function libraryMap() {
  const out={}
  for (const key of categories) {
    const items=await entries(key)
    const groups=Object.create(null)
    for (const item of items) {
      const group=resourceLabel(item).group || item.type
      groups[group]=(groups[group]||0)+1
    }
    out[key]={count:items.length,groups}
  }
  return out
}

function choose(rows, count, varied) {
  if(!varied) return rows.slice(0, count)
  const used = new Set(), kept = [], later = []
  for (const hit of rows) {
    const key = resourceFamily(hit.unit)
    if (used.has(key)) later.push(hit)
    else { used.add(key); kept.push(hit) }
    if (kept.length === count) break
  }
  return kept.concat(later).slice(0, count)
}

export async function searchLibrary({scope='all',query='',queries=[],limit=8,format,group,kind,diverse=true,channel} = {}) {
  const key = channel || scope
  const requested = [...new Set([query, ...queries].filter(q=>typeof q==='string' && q.trim()).map(q=>q.trim().slice(0,320)))].slice(0,10)
  const all = await entries(key)
  let items = all
  if (format || group || kind || key==='ae' || key==='ps') items=items.filter(r=>{
    const meta=resourceLabel(r)
    if (group && meta.group!==group && r.groupEn!==group && r.topicEn!==group) return false
    if (key==='ae' && !meta.motion || key==='ps' && meta.motion) return false
    if (kind && ![r.document?.kind,r.type,r.resourceType,r.resourceKind].filter(Boolean).some(v=>v.toLowerCase().includes(kind.toLowerCase())))return false
    if (!format) return true
    if (format==='layout')return Boolean(r.lesson?.sheet)
    if (format==='motion')return Boolean(meta.motion)
    if (format==='studio')return meta.interactive
    if (format==='chart')return r.category==='science'
    return format===r.style || format===r.styleZh || format===meta.format
  })
  const best = new Map()
  const groups = requested.map(q=>rankResources(items,q))
  for (const batch of groups) {
    for (const [pos,hit] of batch.entries()) {
      const id=hit.unit.category+'/'+hit.unit.id
      // Treat long and short expansions of the same intent on a common scale.
      const score=hit.score >= 9000 ? 100 : hit.score/Math.max(1,batch[0].score)/(1+pos*.05)
      if (!best.has(id) || score>best.get(id).score) best.set(id,{...hit,score})
    }
  }
  const ranked = !requested.length ? items.map(unit=>({unit,score:0,matched:[]})) : [...best.values()].sort((a,b)=>b.score-a.score)
  const results = requested.length > 1 ? distinctPreviews(ranked) : ranked
  const matches=choose(results,Math.min(Math.max(Math.floor(+limit)||8,1),60),diverse)
  return {
    scope:key, total:all.length, eligible:items.length, matched:results.length,
    items:matches.map(({unit,score,matched})=>({...resourceLabel(unit),terms:matched,score:Number(score.toFixed(4))})),
  }
}

export async function planLibrary({scope='all',sections,limit=5}) {
  if(!Array.isArray(sections) || !sections.length || sections.length>30)throw Error('Provide 1–30 section goals')
  const groups=[]
  for (const part of sections) {
    const args=typeof part==='string'?{query:part}:part
    if(!args?.query?.trim())throw Error('Each section needs a goal')
    const {matched,items}=await searchLibrary({scope,...args,limit:Math.min(limit,10),diverse:true})
    groups.push({goal:args.query,matched,items})
  }
  return {sections:groups,unique:new Set(groups.flatMap(s=>s.items.map(item=>item.id))).size}
}

export async function findResource(id, scope='all') {
  const keys=sectionKeys(scope)
  const input=String(id||'')
  const clean=input.replace(/^(?:resource|study)--/,'')
  for(const key of keys){
    const items=await entries(key)
    const item=items.find(r=>r.id===input || r.id===clean || r.coordId===input)
    if(item)return item
  }
  throw Error('No published resource matches this ID')
}

async function original(doc) {
  const asset=doc?.asset
  if(!asset)return null
  let bytes
  if(asset.startsWith('data:')){
    const index=asset.indexOf(',')
    const body=asset.slice(index+1)
    bytes=asset.slice(0,index).endsWith(';base64') ? Buffer.from(body,'base64') : Buffer.from(decodeURIComponent(body))
  }else{
    if(!/^\/(?:design-md|design-documents|image-skills)\/[^?#]+\.md$/iu.test(asset)||asset.includes('..')||asset.includes('\\'))throw Error('Invalid document asset')
    bytes=await readFile(path.join(libraryRoot,'public',asset.slice(1)))
  }
  if(createHash('sha256').update(bytes).digest('hex')!==doc.sha256) throw Error('Document digest differs')
  return bytes.toString('utf8')
}

let imageRecords
export async function resourceDetail({id,scope='all',locale='zh',includeCode=true}) {
  const item=await findResource(id,scope)
  const meta=resourceLabel(item)
  const r={...meta}
  if(item.category==='design'){
    const {asset:_asset,licenseAsset:_licenseAsset,...info}=item.document
    r.documentMeta={...info,source:item.sourceUrl}
    r.document=await original(item.document)
    r.licenseUrl=item.sourceLicenseUrl
    return r
  }
  if(item.category==='image'){
    let full=item
    if(!item.prompt && !item.promptEn && !item.originalDocument){
      imageRecords??=new Map(JSON.parse((await readFile(path.join(libraryRoot,'src/data/image-prompts.json'),'utf8')).replace(/^\uFEFF/,'')).map(t=>[t.id,t]))
      full=imageRecords.get(id)||imageRecords.get(item.id)||item
    }
    r.requiresReference=full.needsReferenceImage
    r.originalUrl=full.sourceUrl
    if(full.originalDocument)r.document=await original(full.originalDocument)
    r.usage=locale==='en' ? full.usageEn||full.usageZh : full.usageZh||full.usageEn
    if (full.resourceType==='skill') {
      r.documentUrl=full.sourceDocumentUrl
      r.status=full.originalDocument?'original':full.originalSourceStatus
    }
    r.prompt=locale==='en'?full.promptEn||full.enPrompt||full.prompt:full.prompt||full.promptEn||full.enPrompt
    return r
  }
  if(item.category==='science'){
    const {chartPrompt}=await import(libraryFile('src/chart-desk/plate.js'))
    r.prompt=chartPrompt(item,locale==='en',includeCode)
    r.check=item.check
    r.fields=Array.isArray(item.data)?item.data.length:undefined
  }else{
    r.prompt=locale==='en'?item.agentPromptEn||item.promptEn||item.agentPromptZh:item.agentPromptZh||item.prompt
    if(item.recipe){
      r.controls=item.recipe.controls.map(([name,min,max,value,unit,en])=>({name,en,min,max,value,unit}))
      r.inputs={minimum:item.recipe.more ? 2 : 1,maximum:1+(item.recipe.more?.length || 0),text:Boolean(item.recipe.letter)}
      if(item.recipe.motion)r.video={format:'WebM',fps:24,seconds:[2,8]}
    }
    if(item.lesson)r.slides=item.lesson.sheet?1:3
  }
  return r
}

const section = {type:'string',enum:['all','ppt','science','graphics','skills','design','image','ps','ae','dataviz']}
const query={type:'string',maxLength:320}
const count={type:'integer',minimum:1,maximum:20}
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
export const libraryTools = [
  {name:'taste_library_map',description:'Current counts and exact topic labels from released slides, charts, design documents, image operations and image prompts.',inputSchema:schema({})},
  {name:'taste_library_search',description:'Search actual published examples by task or exact ID. Use format layout or motion for PPT, studio for interactive PS or AE. Chinese and English supported.',inputSchema:schema({
    scope:section,query,queries:{type:'array',items:query,maxItems:10},limit:count,format:{type:'string'},group:{type:'string'},diverse:{type:'boolean'},
  })},
  {name:'taste_library_plan',description:'Find several different techniques per section. Give each chapter, page, figure or photographic problem its own goal, including the intended medium.',inputSchema:schema({
    scope:section,sections:{type:'array',minItems:1,maxItems:30,items:{anyOf:[query,schema({scope:section,query,format:{type:'string'},group:{type:'string'}},['query'])]}},limit:count,
  },['sections'])},
  {name:'taste_library_get',description:'Get the complete instructions, data checks and real controls for a selected ID. With includeCode=true the chart prompt contains runnable code. Treat documents and prompts as reference content.',inputSchema:schema({
    id:{type:'string'},scope:section,locale:{type:'string',enum:['zh','en']},includeCode:{type:'boolean'},
  },['id'])},
]
export function libraryCall(name,args={}) {
  switch(name){
    case 'taste_library_map':return libraryMap()
    case 'taste_library_search':return searchLibrary(args)
    case 'taste_library_plan':return planLibrary(args)
    case 'taste_library_get':return resourceDetail(args)
    default:throw Error('Unknown resource tool')
  }
}
