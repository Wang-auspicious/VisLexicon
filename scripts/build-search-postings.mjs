import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { unitFileName } from '../src/lib/static-search-paths.js'
import { families, effects, matchesFamily, normalizeText, wordKeys } from '../src/lib/search-intent.js'
import { discoveryDetailHref } from '../src/lib/discovery-links.js'
import { offerMatches } from '../src/lib/discovery-scopes.js'

// Input: the complete released index, not the public sample or a subset of search hits.
// All generated assets and the manifest belong to the same private build.
const [input, output, dictionary, cardRoot] = process.argv.slice(2)
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'))
const units = read(input).units
const translations = dictionary ? read(dictionary) : {}
const seen = new Set()
const byFamily = new Map()
const postings = new Map()
const hash = data => createHash('sha256').update(data).digest('hex').slice(0,16)
const version = hash(fs.readFileSync(input))
const index = { version, size:units.length, channels:{}, subjects:{}, words:[], preview:{} }
fs.mkdirSync(output,{recursive:true})
function publish(prefix,body) {
  const payload = JSON.stringify({version,...body},(_,v) =>
    typeof v==='string' && /^file:\/\/\/[a-z]:\/assets\/[\w.-]+$/i.test(v) ? new URL(v).pathname.slice(3) : v)
  if (/file:\/\/\/|[a-z]:[\\/]+users[\\/]/i.test(payload)) throw Error('Local URL in search data '+prefix+' '+body.topic)
  const packed = gzipSync(payload,{level:6})
  const name = prefix+'-'+hash(packed)+'.js'
  fs.writeFileSync(path.join(output,name),'export default '+JSON.stringify(packed.toString('base64')))
  return '/assets/'+name
}
function append(map,key,i) {
  const list = map.get(key)
  if (!list) map.set(key,[i])
  else if (list.at(-1)!==i) list.push(i)
}
// Retain a separate truth table for each subject. Union the answers to
// complete questions, not individual rights from different offers.
const rightsCache = new Map()
function evidence(unit) {
  const offers = [...(unit.offers || []),...(unit.relatedSites || []).flatMap(site => site.offers || [])]
  const masks = [0,0,0]
  for (const offer of offers) {
    if (!offerMatches({},offer)) continue
    const key = JSON.stringify([offer.access,offer.sourceCost,offer.sourceAvailable,Boolean(offer.sourceUrl),offer.openSource,offer.commercialUse])
    let mask = rightsCache.get(key)
    if (mask == null) {
      mask=0
      for (let i=0;i<32;i++) {
        const filter = {free:i&1,source:i&2,openSource:i&4,commercial:i&8,allowPaidSource:i&16}
        if (offerMatches(filter,offer)) mask |= 1<<i
      }
      rightsCache.set(key,mask)
    }
    masks[0]|=mask
    if (offer.subject==='model-service') masks[1]|=mask
    if (offer.subject==='generated-output') masks[2]|=mask
  }
  return masks[1]||masks[2] ? masks : masks[0]
}
const docs = [], cards = []
let hydrated=0
const boilerplate = /^(?:界面|组件|交互|控件|设计|通用|标签|ui|interface|interactive|control|example|component|demo|design|simple|basic|default|react|the|and|with|for|from|use|using|button group)$/i
const add = (set,text) => { for (const word of wordKeys(text)) if (!boilerplate.test(word) && word.length<=50) set.add(word) }
for (const [i,u] of units.entries()) {
  const {id,channel,kind,nameZh,nameEn,componentType}=u
  const descriptionZh=String(u.descriptionZh||''), descriptionEn=String(u.descriptionEn||'')
  if (!id || seen.has(id)) throw Error('Invalid index identity')
  seen.add(id)
  index.channels[channel]=(index.channels[channel]||0)+1
  const isComponent = channel==='components'
  const isSite = channel==='curation'
  const name = normalizeText([nameZh, nameEn].join(' '))
  const body = normalizeText(descriptionZh+' '+descriptionEn)
  const source=String(u.source?.name || '')
  const destination=discoveryDetailHref(u)
  const href=(isComponent && (!u.codeResource?.id || u.codeResource.id===id)) || (isSite && id==='site--'+u.entryId) ? '' : destination
  const keys=new Set()
  add(keys,name)
  const aliases = new Set()
  for (const word of keys) if (Object.hasOwn(translations,word))
    for (const alias of translations[word]) if (alias.length>=2 && alias.length<=12 && !boilerplate.test(alias)) aliases.add(alias)
  const strong = normalizeText(Array.from(aliases).join(' '))
  const tags = (u.tags||[]).filter(t=>typeof t==='string' && t.length<=24 && !boilerplate.test(t)).slice(0,10)
  const row=[id,channel,nameZh,nameEn===nameZh?'':nameEn,descriptionZh.slice(0,115),descriptionEn.slice(0,64),source,href,kind,
    Math.round(u.flagshipScore||0),evidence(u),strong,tags.join(' '),isComponent ? String(u.searchEn||'').slice(0,125) : '']
  docs.push(row)
  if (isComponent) {
    let published=u
    if (cardRoot && !u.codeResource?.detailUrl && u.codeResource?.previewStatus==='verified') {
      const filename=path.join(cardRoot,unitFileName(id))
      if (fs.existsSync(filename)) {
        const stored=read(filename)
        if (stored.id!==id) throw Error('Mismatched source card')
        published={...u,codeResource:stored.codeResource||u.codeResource}
        hydrated++
      }
    }
    const {tags,sourceUrl,previewUrl,previewKind,codeResource,source:origin,offers,verification}=published
    cards.push({componentType,sourceUrl,previewUrl,previewKind,codeResource,source:origin,tags,offers,verification,kind})
  } else cards.push(null)
  for (const rule of families) {
    const strength=matchesFamily(rule,name,body,channel)
    if (strength && (isComponent || isSite || channel==='atlas')) append(byFamily,rule[0],i)
  }
  if (!isComponent && !isSite && channel!=='atlas') append(byFamily,kind==='design-document'?'design':kind==='image-prompt'?'image':channel,i)
  if (channel==='atlas' && !keys.size) add(keys,id)
  add(keys,strong)
  // Keep lookups of exact English library/site names available.
  if (isSite) add(keys,source)
  if (!keys.size) add(keys,id)
  if (!keys.size) keys.add(id)
  for (const term of keys) append(postings,term,i)
}
console.log('indexed',seen.size,index.channels,'terms',postings.size)
let total=0
for (const [topic,ids] of byFamily) {
  const rows=ids.map(i=>docs[i])
  const url=publish('subject',{topic,rows})
  const componentRows=ids.filter(i=>cards[i])
  const details=componentRows.length ? publish('witness',{topic,details:componentRows.map(i=>[docs[i][0],cards[i]])}):null
  index.subjects[topic]={url,details,count:ids.length}
  // Retain diverse examples per behaviour in the instant preview.
  const best=componentRows.slice(0,ids.length<=12?12:4)
  for (const [,pattern] of effects) {
    const i=componentRows.find(i=>pattern.test(normalizeText(docs[i][2]+' '+docs[i][3])))
    if (i!=null && !best.includes(i)) best.push(i)
  }
  if (best.length) index.preview[topic]=best.map(i=>{
    const row=docs[i].slice()
    row[4]=row[4].slice(0,70)
    row[5]=''
    row[11]=row[12]=row[13]=''
    return row
  })
  total+=ids.length
}
console.log('subjects',byFamily.size,total,'hydrated',hydrated)
const buckets=Array.from({length:384},()=>({terms:[],size:0}))
// Pack large posting lists alone. Balance remaining lists by projected
// size rather than by key count to bound bytes for rare names.
const directory=[]
for(const [term,ids] of [...postings].sort((a,b)=>b[1].length-a[1].length)) {
  let slot=0
  for(let k=1;k<buckets.length;k++) if(buckets[k].size<buckets[slot].size)slot=k
  buckets[slot].terms.push([term,ids])
  buckets[slot].size+=ids.length
  directory.push([term,slot,ids.length])
}
for(const {terms} of buckets) {
  const refs=new Map(), rows=[], words=Object.create(null)
  for(const [term,ids] of terms) words[term]=ids.map(i=>{
    if(!refs.has(i)) {
      const r=docs[i].slice()
      r[4]=r[4].slice(0,64)
      r[5]=''
      r[12]=r[13]=''
      refs.set(i,rows.push(r)-1)
    }
    return refs.get(i)
  })
  index.words.push(publish('posting',{rows,words}))
}
index.lexicon=publish('lexicon',{directory})
fs.writeFileSync(path.join(output,'subjects.json'),JSON.stringify(index))
console.log('built',index.words.length,'shards,',directory.length,'words')
