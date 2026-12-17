import {operations} from '../src/lib/catalog-operations.js'
// Compile sparse postings separately from cards. Inputs are the approved
// release, a bilingual glossary, corpus vocabulary and optional term neighbours.
// No unlisted document can enter through an alias or a semantic neighbour.
import fs from 'node:fs'
import {createInterface} from 'node:readline'
import {families} from '../src/lib/search-intent.js'
import {actionVariants} from '../src/lib/search-interactions.js'
import {signals} from '../src/lib/search-relevance-spoken.js'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {terms,slot,canonical,termId,phrases,frameworks,traits,identityKey,identity,spellingKey} from '../src/lib/catalog-terms.js'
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
// Shelf-only terms and lesson families are non-enumerable. JSON snapshots
// intentionally omit them. Recover only these fields from the matching build,
// never the prompt bodies, live lessons, private notes or preview payloads.
const shelves=process.argv[7]
if(shelves){
  const moduleUrl=file=>pathToFileURL(path.resolve(shelves,'src/lib',file+'.js')).href
  const {loadResourceEntries}=await import(moduleUrl('resource-data'))
  const {describeResource}=await import(moduleUrl('resource-search'))
  for(const category of ['design','ppt','graphics','science']){
    const section=rows.filter(row=>row.profile?.category===category)
    if(!section.length)continue
    const entries=await loadResourceEntries(category)
    const byId=new Map(entries.map(item=>[item.id,describeResource(item)]))
    assert.equal(byId.size,entries.length,'Ambiguous resource identity: '+category)
    for(const {profile} of section){
      const source=byId.get(profile.id)
      assert(source&&source.category===category&&source.zh===profile.zh&&source.en===profile.en,
        'Mismatched resource: '+category+' '+profile.id)
      if(source.family)profile.family=source.family
      if(source.lookupTerms){
        const {terms,subject,action}=source.lookupTerms
        profile.lookupTerms={terms,subject,action}
      }
    }
    console.log('resource vocabulary',category,section.filter(row=>row.profile.lookupTerms).length,section.length)
  }
}
const glossary=optional('terms'),spoken=optional('colloquial'),near=optional('near')
fs.mkdirSync(output,{recursive:true})
function bundle(kind,fields){
  const json=JSON.stringify({version,...fields},(_,v)=>typeof v==='string'&&/^file:\/\/\/[a-z]:\/assets\/[\w.-]+$/i.test(v)?new URL(v).pathname.slice(3):v)
  assert(!/file:\/\/\/|[a-z]:[\\/]+users[\\/]|-----BEGIN PRIVATE KEY/i.test(json),'private path in '+kind)
  const gz=gzipSync(json,{level:kind==='vocabulary'||kind==='attributes'||fields.entries?9:5})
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
const catalog={version,revision:4,size,channels,ranges:{},cards:[],block:208,buckets:[]}
const meta={flags:[],sites:[],twin:[],type:[],source:[],rank:[],title:[],width:[],access:[],kind:[],vendor:[],rights:[]}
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
const evidenceFile=process.argv[6]
const feed=evidenceFile?createInterface({input:fs.createReadStream(evidenceFile,{encoding:'utf8'}),crlfDelay:Infinity})[Symbol.asyncIterator]():null
// Recognize parameter requests from declared keys and their actual labels.
// The label table contains no ids. Repeated controls are encoded once.
const labels=optional('control-labels')
const props=new Map()
function observe(key,i){
  if(!/^[-_\p{L}][-\p{L}0-9_]{0,47}$/u.test(key))return
  if(!props.has(key))props.set(key,[])
  props.get(key).push(i)
}
function controlIndex(){
  const keys=[],lists=[],aliases=new Map()
  function insert(name,at){
    const normalized=identity(name)
    if(normalized.length<2||normalized.length>42)return
    if(!aliases.has(normalized))aliases.set(normalized,[])
    aliases.get(normalized).push(at)
  }
  for(const [key,indices]of props){
    const k=keys.push(key)-1
    lists.push(indices)
    insert(key,k)
    insert(labels[key],k)
    const token=canonical(key).replace(/\s+(?:value|amount|px|ms|sec|degrees|prop|ratio)$/,'')
    insert(token,k)
    if(!token.includes(' ')){
      for(const word of (glossary[token]||[]).slice(0,2))insert(word,k)
    }
  }
  return {keys,lists,aliases:Object.fromEntries([...aliases].map(([key,list])=>[key,[...new Set(list)]]))}
}
const names=optional('concept-map')
const actions=optional('actions-map')
const list=optional('phrases')
const common=new Set(Array.isArray(list)?list.map(([key])=>key):[])
for(const key of Object.keys(names))common.add(key)
const topicNames=Object.fromEntries(families.map(([key],i)=>[key,'@'+i]))
const ignored=new Set('of in to the is with for that on as or at a and by not it you from this example demo default api props component components interactive interface usage basic variant item prop class name implementation custom sample license 点击 组件 界面 交互 支持 操作 示例 包含 实时 属性 默认 显示 调节 样式 组合 构成 触发 状态'.split(' '))
const frequency=new Map()
const remember=k=>frequency.set(k,(frequency.get(k)||0)+1)
const phraseCount=new Map()
const topicBit=(value,key)=>Boolean(traits[key]&&value.includes(key))?traits[key]:0
const used=new Map(),vendors=new Map(),exactKeys=new Map(),spellings=new Map()
function flags(unit,doc,label){
  let value=Math.max(0,frameworks.indexOf(doc.framework))
  const profile=unit.profile||{}
  const cap=doc.ops||[]
  const tone=doc.tones||[]
  if(doc.keys?.length)value|=traits.adjustable
  if(unit.componentType==='vector-symbol'||unit.channel==='components'&&
     /(?:^icon [a-z]| icon$|^icons? )/.test(label)&&!/\bwith\b|\b(?:button|field|label|badge|checkbox|input|menu|picker)\b/.test(label))value|=traits.icon
  if(profile.motion===true||unit.componentType==='css-motion'||cap.includes('animated'))value|=traits.animated
  if(profile.motion===false)value|=traits.static
  if(profile.paired)value|=traits.paired
  for(const key of tone)value|=traits[key]||0
  for(const key of ['glass','gradient','responsive'])value|=topicBit(cap,key)
  if(/^https?:\/\/(?:www\.)?(?:github\.com|gitlab\.com)\//i.test(unit.sourceUrl))value|=traits.repository
  if(/\bheadless\b/.test(label+' '+(unit.tags||[]).join(' ')))value|=traits.headless
  return value
}
for (const [i,u] of rows.entries()){
  const {channel,nameZh,nameEn,source,componentType,kind}=u
  assert(Object.hasOwn(channels,channel))
  const range=catalog.ranges[channel]||=[i,i]
  range[1]=i+1
  const doc=feed?JSON.parse((await feed.next()).value):{}
  if(feed)assert(doc.i===i&&doc.id===u.id,'Observation not bound to release at '+i)
  // Some published stages carry their own control definitions. Bind them
  // to this exact card, even when it has no separate compiler observation.
  const code=u.codeResource
  const definitions=code?.controlsReady&&code.id===u.id&&Array.isArray(code.controls)?code.controls:[]
  if(definitions.length){
    const controls=definitions.filter(item=>typeof item?.key==='string'&&item.key)
    doc.keys=controls.map(item=>item.key)
    doc.controls=controls.flatMap(item=>[item.key,item.labelZh,item.labelEn]).filter(Boolean).join(' ')
    for(const item of controls)if(item.labelZh&&!labels[item.key])labels[item.key]=item.labelZh
  }
  if(channel==='curation')meta.sites.push(u.id)
  const tokens=new Map()
  function emit(word,strength){
    if(!word||ignored.has(word)||word.length>44||/^\d+$/.test(word))return false
    if((tokens.get(word)||0)>=strength)return false
    tokens.set(word,strength)
    return true
  }
  function add(value,strength,max=20,compound=false) {
    let remain=max
    for(const word of terms(value))if(emit(word,strength)&&!--remain)break
    if(compound)for(const pair of phrases(value)){
      if(common.has(pair)||pair.length<=25&&strength===7&&channel==='components'){
        if(emit(pair,strength))phraseCount.set(pair,(phraseCount.get(pair)||0)+1)
      }
    }
  }
  const component=channel==='components'
  const label=nameEn||nameZh||u.id
  const title=canonical(label),head=canonical(nameZh)
  add(label,7,24,true)
  if(head!==title)add(nameZh,7,24,true)
  const headSize=[...tokens.keys()].filter(word=>!word.includes(' ')).length
  const tags=(u.tags||[]).join(' ')
  const zh=u.descriptionZh||''
  for(const text of new Set([nameZh,nameEn])){
    const fingerprint=identityKey(text)
    if(!fingerprint)continue
    const token=identity(text)
    const existing=exactKeys.get(fingerprint)
    assert(!existing||existing===token,'Ambiguous title key')
    exactKeys.set(fingerprint,token)
    let spell=spellings.get(fingerprint)
    if(!spell)spellings.set(fingerprint,spell=new Map())
    const variant=spellingKey(text)
    const series=spell.get(variant)||[]
    if(series.at(-1)!==i*8+7)series.push(i*8+7)
    spell.set(variant,series)
    tokens.set(fingerprint,7)
  }
  if(component&&u.codeResource?.sourceId){
    const code=u.codeResource.sourceId
    const keys=[source?.name,code]
    for(const key of keys){
      const display=canonical(key).trim()
      const unique=identity(display)
      if(unique.length<4 || unique.length>54 || /^(?:component|example|default|site|demo|react|svelte|angular|vue|web|design|icons|components|css|html|javascript)$/i.test(unique))continue
      if(!vendors.has(display))vendors.set(display,new Set())
      vendors.get(display).add(code)
    }
  }
  if(channel==='curation'){
    const genres=(u.tags||[]).filter(t=>typeof t==='string'&&t.includes('-')&&t.length>6)
    for(const label of genres.slice(0,3))if(/^[a-z0-9-]+$/.test(label))tokens.set(':'+label,6)
  }
  if(component){
    for(const [topic,tests]of Object.entries(signals)){
      const family=families.find(([name])=>name===topic)
      if(!family?.[1].test(title+' '+head))continue
      for(const [j,[,test]] of tests.entries()){
        if(test.test(title+' '+head))tokens.set('!'+topic+j,7)
        else if(test.test(doc.role+' '+doc.controls+' '+doc.visible))tokens.set('!'+topic+j,5)
      }
    }
  }
  const identified=flags(u,doc,title)
  meta.flags.push(identified)
  const duplicate=doc.look&&doc.look!=='8000000000000000'?doc.look:null
  if(duplicate&&!used.has(duplicate))used.set(duplicate,i)
  meta.twin.push(duplicate?i-used.get(duplicate):0)
  if(component||channel==='atlas'){
    const names=title===head?title:title+' '+head
    for(const [key,rule]of families){
      if(rule.test(names))emit(topicNames[key],7)
    }
    actionVariants.forEach(([,rule],k)=>{if(rule.test(names))emit('~'+k,7)})
  }
  if(component){
    const observations=new Set(doc.ops||[])
    if(observations.has('animated'))observations.add('motion')
    if(observations.has('sortable'))observations.add('drag')
    const roles=doc.role?.split(' ; ')||[]
    const named=title+' '+head
    const attributes=canonical((doc.keys||[]).join(' '))
    // Distinguish an advertised capability from an incidental nested icon
    // or a control elsewhere in a large application example.
    for(const [code,,evidence] of operations){
      const field=evidence.test(named)?7:observations.has(code)||evidence.test(attributes)?6:
        roles.some(key=>evidence.test(key)&&!/\b(?:icon|outlined|glyph|symbol|svg)\b/.test(key))?5:0
      if(field)emit('#'+code,field)
    }
    if(roles.length){
      for(const [key,rule]of families)if(roles.some(t=>rule.test(t)))emit(topicNames[key],5)
      for(const [k,role] of roles.entries())add(role,k<3?6:5,6,true)
    }
    // Author descriptions and actual labels are much more specific than
    // recurring capture templates. Keep attribute names out of the title.
    add(source?.name,5,7)
    add(doc.visible,5,17)
    add((zh.match(/“[^”]{2,58}”/gu)||[]).join(' '),5,8)
    add(doc.controls,5,15)
    for(const key of doc.keys||[])observe(key,i)
    add(doc.overview,4,9)
    add(doc.folder,4,5)
    add(doc.extra,4,8)
    add(doc.attributes,4,10)
    for(const key of doc.ops||[])add(key,5,3)
    add(tags,/^(?:css-motion|html-control)$/.test(componentType)?6:2,9)
    const plain=zh.split(/(?:来自 .+?源码实编译|支持实时调节|内置 “)/)[0]
    add(plain,/^(?:由|交互界面组件|表单输入控件|多节点时间轴)|组合构成/.test(plain)?2:4,15)
    add((u.searchEn||u.descriptionEn||'').split(/; live |shared animation constants/i)[0],2,12)
    if(doc.framework)emit(doc.framework,4)
    else if(doc.hint)emit(doc.hint,2)
  }else{
    add(source?.name,6,6)
    add(tags,channel==='curation'?3:5,30,true)
    add(zh,4,64)
    const vocabulary=u.profile?.lookupTerms
    if(vocabulary)add([vocabulary.terms,vocabulary.subject,vocabulary.action].filter(Boolean).join(' '),6,25,true)
    add(u.profile?.keywords,4,28)
    add(u.descriptionEn,3,22)
    add((u.exampleQueries||[]).join(' '),3,12)
    if(channel==='curation')add(u.sourceUrl?.replace(/^https?:\/\/(?:www\.)?/i,'').split(/[?#]/)[0],4,6)
  }
  for(const [t,boost]of tokens){
    if(boost>=5)remember(t)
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
if(feed)assert((await feed.next()).done,'Extra records in observations')
// Retain exact punctuation and spacing when several names collapse to one key.
for(const [key,forms] of spellings){
  if(forms.size<2)continue
  for(const [code,items] of forms){
    fields.set(key+'.'+code,items)
    remember(key+'.'+code)
  }
}
const aliases = new Map()
function alias(k,to,weight){
  if(k===to||!k||k.length<2||k.length>36||ignored.has(k)||!fields.has(to)||(!frequency.has(to)&&fields.get(to).length<4))return
  if(!aliases.has(k))aliases.set(k,new Map())
  const bag=aliases.get(k)
  bag.set(to,Math.max(bag.get(to)||0,weight))
}
for(const [en,list] of Object.entries(glossary)) for(const zh of list){
  alias(zh,en,86)
  if(zh.length===2)alias(en,zh,80)
}
for(const [key,list] of Object.entries(spoken))for(const v of list)for(const t of terms(key))alias(v,t,73)
const usage=[]
const situations=optional('behaviors')
for(const [target,items]of Object.entries(names)){
  if(!fields.has(target)||!items?.length)continue
  const examples=[...new Set(items.filter(x=>typeof x==='string'&&x.length>=2&&x.length<=19))]
  examples.forEach((key,j)=>alias(key,target,j<2?96:88))
  const samples=[...new Set([...examples.slice(2),...(actions[target]||[])])]
  if(samples.length)usage.push([target,...samples])
}
for(const [key,target]of Object.entries(topicNames)){
  const label=key.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase()
  const phrases=new Set([...(actions[label]||[]),...(situations[label]||[])])
  if(phrases.size)usage.push([target,...phrases])
}
for(const [key,labels]of Object.entries(actions)){
  const tag=':'+key.replaceAll(' ','-')
  if(fields.has(tag)&&labels?.length)usage.push([tag,...labels])
}
for(const [word,list]of Object.entries(near))for(const [other,sim]of list){
  // Low-confidence neighbours are available only for broadening.
  if(sim>=78 && /^[a-z]/.test(word)!==/^[a-z]/.test(other))alias(word,other,Math.min(74,sim-8))
}
for(const [en]of frequency){
  if(!/^[a-z]{4,}$/.test(en))continue
  const stem=en.replace(/ies$/,'y').replace(/(?<![sui])s$/,'')
  if(stem!==en){alias(en,stem,97);alias(stem,en,97)}
}
const dict=Object.fromEntries(Array.from(aliases,([k,v])=>[k,[...v].sort((a,b)=>b[1]-a[1]).slice(0,4)]))
const n=512
const buckets=Array.from({length:n},()=>Object.create(null))
const ids=new Set()
for(const [key,items]of fields){
  if(key.includes(' ')&&items.length<3&&!common.has(key))continue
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
  buckets[slot(key[0]==='='?key.split('.')[0]:key,n)][key]=Buffer.from(list).toString('base64')
  if(!/^[a-z]/.test(key)&&key[0]!=='=')ids.add(termId(key))
}
for(const [bucket,postings]of buckets.entries())catalog.buckets.push(bundle('lex',{bucket,postings}))
const bloom=new Uint8Array(98304)
for (const id of ids)for(const shift of [0,11]) {
  const p=(id>>>shift)%(bloom.length*8)
  bloom[p>>>3]|=1<<(p&7)
}
const latin={},han={}
for(const [term,list]of Object.entries(dict)){
  const group=/^[a-z0-9]/.test(term)?latin:han
  group[term]=list
}
catalog.facts={
  english:bundle('vocabulary',{aliases:latin}),
  routing:bundle('vocabulary',{routing:optional('routing')}),
}
catalog.lexicon=bundle('vocabulary',{aliases:han,usage,latin:true,vendors:[...vendors].map(([name,codes])=>[name,...codes]),topics:topicNames,compounds:[...phraseCount].filter(([,n])=>n>=6).map(([t])=>t),bloom:Buffer.from(bloom).toString('base64')})
const unique=new Map()
meta.title=meta.title.map((s,i)=>{
  if(!unique.has(s))unique.set(s,i)
  return i-unique.get(s)
})
// Intern repeated source paths. Most documents share both the path and the
// brand, so the two columns need only one integer per record on the wire.
const publishers=new Map()
meta.publishers=[]
meta.source=meta.source.map((id,i)=>{
  const group=meta.vendor[i],key=id+'\n'+group
  if(!publishers.has(key)){
    publishers.set(key,meta.publishers.length)
    meta.publishers.push([id,group])
  }
  return publishers.get(key)
})
delete meta.vendor
const types=[...new Set(meta.type)]
meta.type=meta.type.map(t=>types.indexOf(t))
meta.types=types
const kinds=[...new Set(meta.kind)]
meta.kind=meta.kind.map(t=>kinds.indexOf(t))
meta.kinds=kinds
// Columns are encoded independently so loading the ranking table never
// requires visual measurements or the site dictionary. Preserve every value.
function packed(values) {
  const bytes=[]
  for(let value of values){
    assert(Number.isInteger(value)&&value>=0&&value<=0x7fffffff)
    while(value>=128){bytes.push(128+(value&127));value>>>=7}
    bytes.push(value)
  }
  return Buffer.from(bytes).toString('base64')
}
// Compact sections use the release's absolute row ids for all postings.
// Keep their metadata independent of the much larger component collection.
for(const name of ['curation','atlas']){
  if(!catalog.ranges[name])continue
  const [start,stop]=catalog.ranges[name]
  const columns={}
  for(const key of ['flags','type','kind','rank','title','access','twin','width','source']){
    columns[key]=meta[key].slice(start,stop)
  }
  const {rights,kinds,types,publishers}=meta
  catalog.facts[name]=bundle('attributes',{segment:name,start,stop,columns,rights,kinds,types,publishers})
}
const {sites,flags:visualFlags,...rank}=meta
const slim=15|traits.icon|traits.adjustable
rank.flags=visualFlags.map(v=>v&slim)
for(const key of ['flags','source','type','kind','access','title','width','rank','twin']){
  rank[key]=packed(rank[key])
}
catalog.facts.appearance=bundle('attributes',{flags:packed(visualFlags)})
catalog.facts.sites=bundle('attributes',{sites})
catalog.features=bundle('attributes',{meta:rank,packed:true})
const shelfCards=new Map()
for(let i=0;i<size;i+=catalog.block){
  const items=rows.slice(i,i+catalog.block).map(u=>{
    const {id,kind,nameZh,nameEn,descriptionZh,descriptionEn,componentType,tags,offers,source,sourceUrl,sourceSiteId,entryId,
      codeResource,previewUrl,previewKind,resourceType,channel,theme,verification,relatedSites,sectionsZh,sectionsEn,license}=u
    return {id,kind,nameZh,nameEn:nameEn||nameZh,descriptionZh,descriptionEn,componentType,tags:tags||[],offers,source,sourceUrl,sourceSiteId,entryId,
      codeResource,previewUrl,previewKind,resourceType,channel,theme,scope:channel,verification,relatedSites,sectionsZh,sectionsEn,license,detailUrl:discoveryDetailHref(u)}
  })
  for(const [j,item] of items.entries()){
    const medium=rows[i+j].profile?.category
    // Small shelves and their cards share most text. Packing both avoids
    // a second wave of requests. The large image collection stays paged.
    if(medium&&medium!=='image')shelfCards.set(i+j,item)
  }
  catalog.cards.push(bundle('cards',{offset:i,items}))
}
// A profile contains the same purpose, example, format and operation vocabulary
// used by the resource shelf. Split by medium to avoid fetching unrelated cards.
if(props.size)catalog.properties=bundle('lex',controlIndex())
catalog.profiles={}
for(const type of ['design','image','graphics','science','ppt']){
  const entries=[]
  for(const [i,unit]of rows.entries()){
    if(unit.profile?.category!==type)continue
    entries.push({i,profile:unit.profile,access:meta.access[i],card:shelfCards.get(i)})
  }
  if(entries.length)catalog.profiles[type]=bundle('lex',{type,entries})
}
for(const key of ['cards','buckets','features','lexicon']){
 const sizes=[].concat(catalog[key]).map(url=>fs.statSync(path.join(output,path.basename(url))).size)
 console.log(key,sizes.length,Math.max(...sizes),sizes.reduce((a,b)=>a+b,0))
}
fs.writeFileSync(path.join(output,'catalog.json'),JSON.stringify(catalog))
