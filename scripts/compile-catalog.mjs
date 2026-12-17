// Compile sparse postings separately from cards. Inputs are the approved
// release, a bilingual glossary, corpus vocabulary and optional term neighbours.
// No unlisted document can enter through an alias or a semantic neighbour.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {words,terms,slot,canonical,termId} from '../src/lib/catalog-terms.js'
import {discoveryDetailHref} from '../src/lib/discovery-links.js'
import {offerMatches} from '../src/lib/discovery-scopes.js'

const [input,vocab,snapshot,output]=process.argv.slice(2)
const sha = bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16)
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const optional=name=>fs.existsSync(path.join(vocab,name+'.json'))?read(path.join(vocab,name+'.json')):{}
const index=read(path.join(snapshot,'subjects.json'))
const {version,size,channels}=index
const bytes=fs.readFileSync(input)
assert.equal(sha(bytes),version)
const rows=JSON.parse(bytes).units
assert.equal(rows.length,size)
assert.equal(new Set(rows.map(x=>x.id)).size,size)
const glossary=optional('terms'),spoken=optional('colloquial'),near=optional('near')
fs.mkdirSync(output,{recursive:true})
function bundle(kind,fields){
  const json=JSON.stringify({version,...fields},(_,v)=>typeof v==='string'&&/^file:\/\/\/[a-z]:\/assets\/[\w.-]+$/i.test(v)?new URL(v).pathname.slice(3):v)
  assert(!/file:\/\/\/|[a-z]:[\\/]+users[\\/]|-----BEGIN PRIVATE KEY/i.test(json),'private path in '+kind)
  const gz=gzipSync(json,{level:5})
  const name=kind+'-'+sha(gz)+'.js'
  const data='export default '+JSON.stringify(gz.toString('base64'))
  assert(data.length<8000000)
  fs.writeFileSync(path.join(output,name),data)
  return '/assets/'+name
}
const sortKey=u=>[u.channel,canonical(u.nameEn||u.nameZh),u.id].join('|')
const keys=new Map(rows.map(u=>[u.id,sortKey(u)]))
rows.sort((a,b)=>keys.get(a.id)<keys.get(b.id)?-1:1)
const fields=new Map()
const catalog={version,size,channels,ranges:{},cards:[],block:208,buckets:[]}
const meta={type:[],source:[],rank:[],title:[],width:[],access:[],kind:[],vendor:[],rights:[]}
const codes=new Map()
const bitmaskCache=new Map()
function rights(u){
  const list=[]
  for(const offer of [...(u.offers||[]),...(u.relatedSites||[]).flatMap(t=>t.offers||[])]){
    if(!offerMatches({},offer))continue
    const license=String(offer.license||'').toLowerCase().replace(/\s+license$/,'')
    const key=JSON.stringify([offer.access,offer.sourceCost,offer.sourceAvailable,Boolean(offer.sourceUrl),offer.openSource,offer.commercialUse,offer.subject,license])
    if(!bitmaskCache.has(key)){
      let mask=0
      for(let n=0;n<32;n++)if(offerMatches({free:n&1,source:n&2,openSource:n&4,commercial:n&8,allowPaidSource:n&16},offer))mask|=1<<n
      bitmaskCache.set(key,[mask,license.length<30?license:'',offer.subject||''])
    }
    list.push(bitmaskCache.get(key))
  }
  const key=JSON.stringify(list)
  if(!codes.has(key)){codes.set(key,meta.rights.length);meta.rights.push(list)}
  return codes.get(key)
}
const ignored=new Set('of in to the is with for that on as or at a and by not it you from this example demo default api props component components interactive interface usage basic variant item prop html css class name implementation custom sample 点击 组件 界面 交互 数据 支持 操作 示例 包含 实时 属性 默认 显示 调节 样式 组合 构成 触发 状态'.split(' '))
const generic=/^(?:由|多节点时间轴|表单输入控件|多行文本域控件|折叠与轮播容器|操作按钮|输入框控件|交互界面组件)/
const frequency=new Map()
const remember=(k)=>frequency.set(k,(frequency.get(k)||0)+1)
for (const [i,u] of rows.entries()){
  const {channel,nameZh,nameEn,source,componentType,kind}=u
  assert(Object.hasOwn(channels,channel))
  const range=catalog.ranges[channel]||=[i,i]
  range[1]=i+1
  const tokens=new Map()
  function add(value,strength,max=20) {
    let remain=max
    for (const word of terms(value)){
      if(ignored.has(word)||word.length>36 || /^\d{6,}$/.test(word))continue
      if(!tokens.has(word)){tokens.set(word,strength);if(!--remain)break}
    }
  }
  const label=nameEn||nameZh||u.id
  add(label,7,18)
  if(nameEn!==nameZh)add(nameZh,7,18)
  const headSize=tokens.size
  for(const k of tokens.keys())remember(k)
  add(source?.name,channel==='curation'?6:4,5)
  const component=channel==='components'
  const tags=(u.tags||[]).join(' ')
  const zh=u.descriptionZh||''
  if(component){
    add((zh.match(/“[^”]{2,58}”/gu)||[]).join(' '),5,9)
    add(tags,3,7)
    if(!generic.test(zh))add(zh.split(/支持实时调节|内置 “|，包含|交互界面组件/)[0],3,8)
    add((u.searchEn||u.descriptionEn||'').split(/; live |shared animation constants/i)[0],2,10)
  }else{
    add(tags,5,22)
    add(zh,4,45)
    add(u.descriptionEn,3,14)
    add((u.exampleQueries||[]).join(' '),3,12)
  }
  for(const [t,boost]of tokens){
    if(!fields.has(t))fields.set(t,[])
    fields.get(t).push(i*8+boost)
  }
  meta.source.push(u.codeResource?.sourceId||'')
  meta.vendor.push(slot(canonical(source?.name||u.codeResource?.sourceId||'').replace(/\s/g,''),1021))
  meta.type.push(componentType||'')
  meta.kind.push(kind)
  meta.width.push(Math.min(25,headSize))
  meta.title.push(canonical(label).replace(/\b(?:demo|example|basic)\b/g,'').trim())
  meta.rank.push(Math.max(0,Math.min(12,Math.round((u.flagshipScore||0)/70))))
  meta.access.push(rights(u))
}
for(const [k,[a,b]]of Object.entries(catalog.ranges))assert.equal(b-a,channels[k])
console.log('indexed',size,fields.size,meta.rights.length)
const aliases = new Map()
function alias(k,to,weight){
  if(k===to||!k||k.length<2||k.length>32||ignored.has(k)||!fields.has(to)||!frequency.has(to))return
  if(!aliases.has(k))aliases.set(k,new Map())
  const bag=aliases.get(k)
  bag.set(to,Math.max(bag.get(to)||0,weight))
}
for(const [en,list] of Object.entries(glossary)) for(const zh of list){
  alias(zh,en,84)
  if(zh.length===2)alias(en,zh,79)
}
for(const [key,list] of Object.entries(spoken))for(const v of list)for(const t of terms(key))alias(v,t,76)
// Only strong neighbours can contribute. They cannot establish source rights.
for(const [word,list]of Object.entries(near))for(const [other,sim]of list){
  if(sim>=74 || (sim>=58&&/^[a-z]/.test(word)!==/^[a-z]/.test(other)))alias(word,other,Math.min(69,sim-14))
}
for(const [en,num]of frequency){
  if(!/^[a-z]{4,}$/.test(en))continue
  const stem=en.replace(/ies$/,'y').replace(/(?<![sui])s$/,'')
  if(stem!==en){alias(en,stem,95);alias(stem,en,95)}
}
const dict=Object.fromEntries(Array.from(aliases,([k,v])=>[k,[...v].sort((a,b)=>b[1]-a[1]).slice(0,4)]))
const n=192
const buckets=Array.from({length:n},()=>Object.create(null))
const ids=new Set()
for(const [key,items]of fields){
  if(items.length<2 && !frequency.has(key))continue
  const list=[]
  let prev=0
  for(const x of items){
    const id=Math.floor(x/8)
    let delta=(id-prev)*8+(x&7)
    prev=id
    while(delta>=128){list.push(128+(delta&127));delta>>>=7}
    list.push(delta)
  }
  buckets[slot(key,n)][key]=Buffer.from(list).toString('base64')
  ids.add(termId(key))
}
for(const [bucket,postings]of buckets.entries())catalog.buckets.push(bundle('lex',{bucket,postings}))
const bloom=new Uint8Array(131072)
for (const id of ids)for(const shift of [0,11]) {
  const p=(id>>>shift)%(bloom.length*8)
  bloom[p>>>3]|=1<<(p&7)
}
catalog.lexicon=bundle('vocabulary',{aliases:dict,bloom:Buffer.from(bloom).toString('base64')})
const unique=new Map()
meta.title=meta.title.map((s,i)=>{
  if(!unique.has(s))unique.set(s,i)
  return i-unique.get(s)
})
catalog.features=bundle('attributes',{meta})
for(let i=0;i<size;i+=catalog.block){
  const items=rows.slice(i,i+catalog.block).map(u=>{
    const {id,kind,nameZh,nameEn,descriptionZh,descriptionEn,componentType,tags,offers,source,sourceUrl,sourceSiteId,entryId,
      codeResource,previewUrl,previewKind,resourceType,channel,theme,verification,relatedSites,sectionsZh,sectionsEn,license}=u
    return {id,kind,nameZh,nameEn:nameEn||nameZh,descriptionZh,descriptionEn,componentType,tags:tags||[],offers,source,sourceUrl,sourceSiteId,entryId,
      codeResource,previewUrl,previewKind,resourceType,channel,theme,scope:channel,verification,relatedSites,sectionsZh,sectionsEn,license,detailUrl:discoveryDetailHref(u)}
  })
  catalog.cards.push(bundle('cards',{offset:i,items}))
}
for(const key of ['cards','buckets','features','lexicon']){
 const sizes=[].concat(catalog[key]).map(url=>fs.statSync(path.join(output,path.basename(url))).size)
 console.log(key,sizes.length,Math.max(...sizes),sizes.reduce((a,b)=>a+b,0))
}
fs.writeFileSync(path.join(output,'catalog.json'),JSON.stringify(catalog))
