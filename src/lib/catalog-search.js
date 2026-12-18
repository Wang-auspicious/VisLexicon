import {actionGroups} from './catalog-operations.js'
import {parameterRequest,matchParameters} from './catalog-parameters.js'
import {slot,traits,identity,identityKey,spellingKey,canonical} from './catalog-terms.js'
import {rankResources,acceptsResource} from './resource-search.js'
import {catalogFilter,permission,licence,needsAppearance} from './catalog-filter.js'
import {routingWeights} from './catalog-intent.js'
import {conceptGroups} from './catalog-concepts.js'

function bitCount(bits){
  let n=0
  while(bits){bits&=bits-1;n++}
  return n
}
function decode(encoded){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(encoded)
  return Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
}
function unpack(text) {
  if(!text)return []
  const list=[],bytes=decode(text)
  let prev=0,n=0,shift=0
  for(const b of bytes){
    n|=(b&127)<<shift
    if(b&128){shift+=7;continue}
    prev+=n>>>3
    list.push(prev*8+(n&7))
    n=shift=0
  }
  return list
}
export function createCatalog(index,read,{cacheSize=100}={}) {
  const cache=new Map()
  async function page(link,signal) {
    signal?.throwIfAborted()
    // Share in-flight downloads even when the user continues typing. Discard
    // an obsolete result at its consumer; never retain rejected requests.
    if(!cache.has(link)){
      if(cache.size>=cacheSize){
        for(const key of cache.keys())if(key!==index.lexicon&&key!==index.features){cache.delete(key);break}
      }
      const job=read(link).then(entry=>{
        if(entry.version!==index.version)throw Error('Search release changed')
        return entry
      }).catch(e=>{cache.delete(link);throw e})
      cache.set(link,job)
    }
    const value=await cache.get(link)
    signal?.throwIfAborted()
    return value
  }
  function column(encoded){
    const values=new Uint32Array(index.size)
    let cursor=0,shift=0,next=0
    for(const byte of decode(encoded)){
      next|=(byte&127)<<shift
      if(byte&128){shift+=7;continue}
      values[cursor++]=next
      shift=next=0
    }
    if(cursor!==index.size||shift)throw Error('Incomplete search column')
    return values
  }
  const getMeta=async(signal,visual=true,sites=true,channel='')=>{
    if((channel==='curation'||channel==='atlas')&&index.facts?.[channel]){
      const [section,labels]=await Promise.all([
        page(index.facts[channel],signal),
        sites&&channel==='curation'?page(index.facts.sites,signal):null,
      ])
      if(!section.meta){
        const [start,stop]=index.ranges[channel]
        if(section.segment!==channel||section.start!==start||section.stop!==stop)throw Error('Invalid search section')
        const meta={rights:section.rights}
        for(const [key,data]of Object.entries(section.columns)){
          if(data.length!==stop-start)throw Error('Incomplete search section')
          if(key==='source'||key==='type'||key==='kind')continue
          meta[key]=new Uint32Array(index.size)
          meta[key].set(data,start)
        }
        const {source,type,kind}=section.columns
        const expand=list=>new Array(start).concat(list)
        meta.source=expand(source.map(n=>section.publishers[n][0]))
        meta.vendor=expand(source.map(n=>section.publishers[n][1]))
        meta.type=expand(type.map(n=>section.types[n]))
        meta.kind=expand(kind.map(n=>section.kinds[n]))
        section.meta=meta
      }
      return labels?{...section.meta,sites:labels.sites}:section.meta
    }
    const [data,measurements,labels]=await Promise.all([
      page(index.features,signal),
      visual&&index.facts?.appearance?page(index.facts.appearance,signal):null,
      sites&&index.facts?.sites?page(index.facts.sites,signal):null,
    ])
    const {meta}=data
    if(data.packed){
      for(const key of ['flags','source','type','kind','access','title','width','rank','twin']){
        meta[key]=column(meta[key])
      }
      data.packed=false
    }
    if(meta.type.length!==index.size)throw Error('Incomplete attributes')
    if(meta.publishers){
      const table=meta.publishers
      meta.vendor=Array.from(meta.source,i=>table[i][1])
      meta.source=Array.from(meta.source,i=>table[i][0])
      meta.kind=Array.from(meta.kind,i=>meta.kinds[i])
      meta.type=Array.from(meta.type,i=>meta.types[i])
      delete meta.publishers
    }
    if(measurements&&typeof measurements.flags==='string')measurements.flags=column(measurements.flags)
    return !measurements&&!labels?meta:{...meta,flags:measurements?.flags||meta.flags,sites:labels?.sites||meta.sites}
  }
  const vocabulary=async(signal,english=true,route=true)=>{
    const [dict,terms,model]=await Promise.all([
      page(index.lexicon,signal),
      english&&index.facts?.english?page(index.facts.english,signal):null,
      route&&index.facts?.routing?page(index.facts.routing,signal):null,
    ])
    if(typeof dict.bloom==='string')dict.bloom=decode(dict.bloom)
    if(terms&&!dict.loadedLatin){
      for(const [key,list]of Object.entries(terms.aliases))dict.aliases[key]=list
      dict.loadedLatin=true
    }
    if(model)dict.routing=model.routing
    return dict
  }
  const core=async signal=>{
    const [dict,meta]=await Promise.all([vocabulary(signal),getMeta(signal)])
    return {dict,meta}
  }
  const prime=(signal,channel)=>Promise.all([vocabulary(signal,false,false),getMeta(signal,false,false,channel)])
  // Only a long-lived server with a sufficiently large cache opts in.
  // Warm partitions, never queries, answers, or candidate lists.
  async function primeReview(){
    const links=[...index.buckets,...Object.values(index.profiles||{}),
      ...Object.values(index.facts||{}),index.properties].filter(Boolean)
    if(links.length+2>cacheSize)return
    for(let i=0;i<links.length;i+=24){
      await Promise.all(links.slice(i,i+24).map(link=>page(link)))
      await new Promise(resolve=>setTimeout(resolve,0))
    }
  }
  // Names and their source, if given, must refer to the same entry.
  async function named(plan,filters,signal){
    if(!index.revision||!plan.raw||plan.constraints||plan.excluded||
      Object.values(plan.needs||{}).some(Boolean)||licence.test(plan.raw))return
    let label=plan.raw.trim()
    if(label.length>140||/[？?，,]/.test(label))return
    label=label.replace(/^(?:(?:请|麻烦|帮我|能不能|给我|我想要?|想要|需要|我要|我想|用|来自|查一下|搜一下|推荐|找|搜索|搜|看一下|看看|一个|一款|这个|给个)\s*)+/u,'').trim()
    const suffix=label.match(/\s*(?:这(?:一)?[个款套组]|的)?(图标|组件|控件|网站|术语|图鉴|案例|文档)$/u)
    let channel=plan.scope
    if(suffix&&label.length>suffix[0].length){
      label=label.slice(0,-suffix[0].length).trim()
      if(channel==='all')channel=({图标:'components',组件:'components',控件:'components',网站:'curation',图鉴:'atlas',术语:'atlas'})[suffix[1]]||channel
    }
    let source
    const vendor=label.match(/^([a-zA-Z0-9/ @._-]{2,46}?)\s*(?:的|出品的|里的|中的|\s*[/｜|]\s+)\s*([a-zA-Z0-9/ ._()·-]+)$/u)
    if(vendor&&(!channel||channel==='all'||channel==='components')){
      const dict=await page(index.lexicon,signal)
      const same=identity(vendor[1])
      const roots=(dict.vendors||[]).filter(([k])=>identity(k)===same)
      if(!roots.length)return
      source=new Set(roots.flatMap(row=>row.slice(1)))
      channel='components'
      label=vendor[2].trim()
    }
    label=label.replace(/^["“「]|["”」]$/gu,'')
    if(!label||/[\p{Script=Han}]/u.test(label)&&!plan.resource?.quote&&
       (plan.raw.length>22||plan.raw!==label&&/有|带|需要|像|一个|帮|组件|站点|可以|想|希望|能|最好|怎样|怎么|功能|的/.test(label)))return
    const exact=identityKey(label)
    if(!exact)return
    const bucket=slot(exact,index.buckets.length)
    const part=await page(index.buckets[bucket],signal)
    if(part.bucket!==bucket)throw Error('Invalid title bucket')
    if(!Object.hasOwn(part.postings,exact))return
    const key=exact+'.'+spellingKey(label)
    const [a,b]=index.ranges[channel]||[0,index.size]
    let hits=unpack(part.postings[key]||part.postings[exact]).map(p=>p>>>3).filter(i=>i>=a&&i<b)
    if(hits.length&&(source||Object.values(filters).some(Boolean)||plan.theme||suffix?.[1]==='图标')){
      const meta=await getMeta(signal,false,Boolean(filters.allowedIds),channel)
      const gate=catalogFilter(index,meta,{channel,theme:plan.theme,positive:suffix?.[1]==='图标'?'图标':label},filters)
      hits=hits.filter(i=>gate.allow(i)&&(!source||source.has(meta.source[i])))
      if(source){
        const name=slot(identity(vendor[1]),1021)
        hits.sort((a,b)=>Number(meta.vendor[b]===name)-Number(meta.vendor[a]===name))
      }
      if(suffix?.[1]==='图标')hits.sort((a,b)=>Number(meta.type[b]==='vector-symbol')-Number(meta.type[a]==='vector-symbol'))
    }
    if(hits.length)return hits
  }
  async function rank(plan,filters={},signal){
    if(index.facts&&['components','atlas'].includes(plan.channel)&&plan.raw?.length>8){
      void Promise.all([vocabulary(signal,/[a-z0-9]/i.test(plan.text||plan.positive),false),
        getMeta(signal,needsAppearance(plan),Boolean(filters.allowedIds),plan.channel)]).catch(()=>{})
    }
    const exact=await named(plan,filters,signal)
    if(!exact)return related(plan,filters,signal)
    if(!plan.expand)return exact
    const others=await related(plan,filters,signal)
    return [...new Set([...exact,...others])]
  }
  const shelfCards=new Map()
  async function resourceRows(plan,categories,signal){
    const list=[...new Set(categories)].filter(key=>index.profiles?.[key])
    if(!list.length)return {units:[],intent:plan.resource}
    const pages=await Promise.all(list.map(k=>page(index.profiles[k],signal)))
    const units=pages.length===1?pages[0].entries:pages.flatMap(s=>s.entries)
    if(pages.some((p,i)=>p.type!==list[i]||!p.entries?.length))throw Error('Incomplete resource profiles')
    for(const {i,card}of units)if(card){
      const [a,b]=index.ranges[card.channel]||[]
      if(!card.id||!(i>=a&&i<b))throw Error('Invalid resource position')
      shelfCards.set(i,card)
    }
    const gate=plan.resource.restricted||licence.test((plan.constraints||plan).text||'')
    const mask=gate?permission(await getMeta(signal,false,false),plan.constraints||plan):null
    // Permission is already verified from the release's single-offer
    // mask, so the profile never needs its own duplicate copy of each offer.
    const wanted=mask?units.filter(item=>mask[item.access]):units
    const intent={...plan.resource,restricted:false,expand:plan.expand}
    if(intent.depicted?.length&&list.includes('image')&&index.lexicon){
      const {aliases}=await vocabulary(signal,/[a-z0-9]/i.test(plan.text),false)
      intent.depicted=intent.depicted.map(group=>{
        const options=Object.hasOwn(aliases,group[0])?aliases[group[0]]:[]
        return [...new Set([...group,...options.filter(([,n])=>n>=80).map(([term])=>term)])]
      })
    }
    return {units:wanted,intent}
  }
  async function resources(plan,categories,signal){
    const {units,intent}=await resourceRows(plan,categories,signal)
    return rankResources(units,plan.text,units.length,intent).map(hit=>hit.unit.i)
  }
  const resourceTypes=ch=>ch==='skills'?['design','image']:index.profiles?.[ch]?[ch]:[]
  async function related(plan,filters={},signal){
    if(!index.profiles||!plan.resource||Object.values(filters).some(Boolean))return lexical(plan,filters,signal)
    const types=plan.theme?[plan.theme]:resourceTypes(plan.channel)
    if(types.length){
      return (await resources(plan,types,signal))||[]
    }
    if(plan.channel||plan.resource.transactions)return lexical(plan,filters,signal)
    const hint=plan.resource.preferred
    if(hint.length===1&&index.profiles[hint[0]]&&(!plan.family||!plan.interactive)){
      const selected=await resources(plan,hint,signal)
      if(selected?.length)return selected
    }
    const order=await lexical(plan,filters,signal)
    if(!order.length)return order
    const media=Object.keys(index.ranges).find(key=>{
      const [a,b]=index.ranges[key]
      return a<=order[0]&&order[0]<b
    })
    if(!resourceTypes(media).length)return order
    const refined=await resources(plan,resourceTypes(media),signal)
    return refined?.length?[...new Set([...refined,...order])]:order
  }
  async function eligible(plan,filters,signal,review=false){
    // The vocabulary is enough to start the term requests. Only eligibility
    // and scoring wait for metadata, in parallel with those requests.
    const lists=new Map()
    const jobs=new Map()
    const termsReady=vocabulary(signal,/[a-z0-9]/i.test(plan.text||plan.positive),!plan.channel).then(async dict=>{
      const {include,exclude}=conceptGroups(plan,dict)
      if(index.revision>=3){
        include.push(...actionGroups(plan.constraints||plan))
        exclude.push(...actionGroups(plan.constraints||plan,true))
      }
      for(const group of include.concat(exclude))for(const [key]of group.options){
        if(jobs.has(key))continue
        const bucket=slot(key,index.buckets.length)
        jobs.set(key,page(index.buckets[bucket],signal).then(part=>{
          if(part.bucket!==bucket)throw Error('Invalid term bucket')
          lists.set(key,Object.hasOwn(part.postings,key)?unpack(part.postings[key]):[])
        }))
      }
      await Promise.all(jobs.values())
      return {dict,include,exclude}
    })
    const request=plan.constraints?.controls||plan.controls||parameterRequest(plan.constraints||plan)
    const parameters=request?.items.length&&index.properties?page(index.properties,signal):null
    const [meta,{dict,include,exclude},table]=await Promise.all([getMeta(signal,needsAppearance(plan),Boolean(filters.allowedIds),plan.channel),termsReady,parameters])
    const control=matchParameters(request,table)
    signal?.throwIfAborted()
    const check=catalogFilter(index,meta,plan,filters)
    const phrase=' '+canonical(plan.positive)+' '
    const vendors=(dict.vendors||[]).filter(([name])=>phrase.includes(' '+name+' '))
    vendors.sort((a,b)=>b[0].length-a[0].length)
    const target=vendors[0]
    const wantedSource=target?new Set(target.slice(1)):null
    const enforceVendor=Boolean(wantedSource&&plan.channel==='components'&&
      /来自|出自|只要|仅限|指定|只用|我想用|自带的|\b(?:from|using|only|built with)\b/.test(plan.positive))
    const allowed=new Uint8Array(index.size)
    const common=new Set(include.flatMap(g=>g.options.map(([t])=>t)))
    for(const group of exclude)for(const [key,strength]of group.options){
      // A descriptive clause can forbid an operation that the candidate
      // explicitly prevents. A fragment alone cannot establish its polarity.
      // Leave these multi-part descriptions for full-text adjudication.
      if(review&&exclude.length>1&&group.kind!=='capability'&&!group.required)continue
      if(strength<.78||common.has(key)&&exclude.length>1)continue
      for(const packed of lists.get(key))if((packed&7)>=4)allowed[packed>>>3]=2
    }
    const required=include.filter(g=>g.required)
    const facts=required.map(g=>{
      const proof=new Map()
      for(const [key] of g.options)for(const n of lists.get(key)){
        const id=n>>>3
        proof.set(id,Math.max(proof.get(id)||0,n&7))
      }
      return proof
    })
    const [lo,hi]=index.ranges[plan.channel]||[0,index.size]
    for(let i=lo;i<hi;i++)if(!allowed[i]&&check.allow(i)&&
        (!enforceVendor||wantedSource.has(meta.source[i]))&&
        (!control?.required||control.meets(i))&&facts.every(ids=>ids.has(i)))allowed[i]=1
    return {meta,dict,include,lists,check,allowed,wantedSource,control,facts,lo,hi}
  }

  // A semantic neighbour is a suggestion, never proof of a licence, property
  // or exclusion. Reuse the exact same gates as the inverted index.
  async function qualify(plan,positions,signal){
    if(!positions.length||plan.resource?.transactions||plan.resource?.quote)return {positions:[],support:new Map()}
    const {meta,allowed,include,lists}=await eligible(plan,{},signal,true)
    const ids=positions.filter(i=>Number.isSafeInteger(i)&&allowed[i]===1)
    // Use the same postings to distinguish near neighbours which share a
    // label but differ on one or several specific parts of the request.
    const support=new Map(ids.map(i=>[i,0]))
    let norm=0
    for(const group of include){
      const best=new Map()
      for(const [key,weight]of group.options){
        for(const packed of lists.get(key)){
          const i=packed>>>3
          if(!support.has(i))continue
          const strength=(packed&7)>=4?1:.35
          best.set(i,Math.max(best.get(i)||0,strength*weight))
        }
      }
      if(best.size){
        norm+=group.weight
        for(const [i,score]of best)support.set(i,support.get(i)+group.weight*Math.min(1,score))
      }
    }
    if(norm)for(const [i,n]of support)support.set(i,n/norm)
    const passed=values=>({positions:values,support})
    const types=new Set()
    const kind=i=>meta.kind[i]==='image-prompt'?'image':meta.kind[i]==='design-document'?'design':
      Object.keys(index.profiles||{}).find(key=>{
        const range=index.ranges[key]
        return range&&i>=range[0]&&i<range[1]
      })
    for(const i of ids)if(kind(i))types.add(kind(i))
    if(!types.size)return passed(ids)
    const {units,intent}=await resourceRows(plan,[...types],signal)
    const wanted=new Set(ids)
    const ok=new Set(units.filter(row=>wanted.has(row.i)&&acceptsResource(row,intent)).map(row=>row.i))
    return passed(ids.filter(i=>!kind(i)||ok.has(i)))
  }

  async function lexical(plan,filters={},signal){
    const {meta,dict,include,lists,check,allowed,wantedSource,control,facts,lo,hi}=await eligible(plan,filters,signal)
    const route=plan.channel?{}:routingWeights(plan.positive,dict.routing)
    const accum=new Float32Array(index.size)
    const best=new Float32Array(index.size)
    const precision=new Uint8Array(index.size)
    const field=new Uint8Array(index.size)
    const hits=new Uint8Array(index.size)
    const strong=new Uint8Array(index.size)
    const heads=new Uint8Array(index.size)
    const focus=new Uint8Array(index.size)
    let main=0
    const topical=new Uint8Array(index.size)
    const witnesses=new Uint8Array(index.size)
    const primary=new Uint8Array(index.size)
    const candidates=[]
    const touched=[]
    let active=0
    const strengths=[0,.09,.2,.38,.57,.78,.95,1.17]
    for(const group of include){
      const inferred=group.kind==='family'||group.kind==='action'
      touched.length=0
      for(const [key,weight]of group.options){
        const list=lists.get(key)
        if(!list?.length)continue
        const incidence=Math.max(2,Math.min(6.3,Math.log(1+index.size/(list.length+8))))
        const value=incidence*weight*group.weight
        for(const packed of list){
          const i=packed>>>3
          if(allowed[i]!==1)continue
          const f=packed&7
          const points=value*strengths[f]
          if(points<=best[i])continue
          if(!best[i])touched.push(i)
          best[i]=points;field[i]=f;precision[i]=weight>=.79
        }
      }
      if(!touched.length)continue
      active++
      for(const i of touched){
        if(!hits[i])candidates.push(i)
        hits[i]++
        accum[i]+=best[i]
        if(group.kind==='target'){
          focus[i]=field[i]
          main=Math.max(main,field[i])
        }
        if(field[i]===7&&!inferred)heads[i]++
        if(field[i]>=4&&precision[i])strong[i]++
        if(field[i]>=5&&inferred)topical[i]++
        if(inferred&&group.weight>1&&group.key===dict.topics?.[plan.family] || group.kind==='action')primary[i]=field[i]
        if(field[i]>=5&&!inferred&&group.kind!=='capability')witnesses[i]++
        best[i]=0
      }
    }
    // A matching knob alone cannot stand in for the requested control.
    const focused=include.some(g=>g.kind==='target'||g.kind==='family'||g.kind==='action'||g.kind==='phrase'||
      g.kind==='word'&&g.weight>=.65&&!/^(?:react|vue|preact|svelte|js|angular|solid|html|可调|只要|必须|只看|需要|开源|有源|设置|手动|需要|在线|允许|要求|调节|实时|颜色|尺寸|标题|方向|控件|标签|可以|需要|速度|高度|宽度|组件|能调|icon|icons|图标|动效|动画|调参)$/.test(g.key))
    if(!focused&&control?.required){
      active=0;candidates.length=0;hits.fill(0);strong.fill(0)
    }
    if(!active&&!focused&&(control?.required||!include.length&&check.any)){
      for(let i=lo;i<hi;i++)if(allowed[i]===1)candidates.push(i)
    }
    if(!candidates.length)return []
    const expand=Boolean(plan.expand)
    const typeWeights=new Float32Array(index.size)
    const onComponent=plan.channel==='components'||plan.preference==='components'
    for(const [key,[left,right]]of Object.entries(index.ranges)){
      let multiplier=1
      if(!plan.channel){
        const preferred=key===plan.preference
        multiplier=(preferred?1.24:1)*(1+.25*(route[key]||0))
        if(key==='components'&&plan.family)multiplier*=plan.interactive?1.4:1.12
        if(key==='atlas'&&onComponent)multiplier*=.8
      }
      typeWeights.fill(multiplier,left,right)
    }
    const ranked=[]
    let high=0
    for(const i of candidates){
      const count=hits[i]
      if(main>=5&&focus[i]<(main>=6?5:4))continue
      if(facts.length&&facts.some(f=>f.get(i)<6)&&(focus[i]<7&&!primary[i]||!heads[i]))continue
      if(main>=6&&facts.length&&focus[i]<7&&!facts.some(f=>f.get(i)>=6))continue
      if(active&&focused&&(control?.required||facts.length)&&!topical[i]&&!heads[i]&&witnesses[i]<2)continue
      if(active&&!strong[i]&&count<2&&candidates.length>20&&!expand)continue
      if(active>1&&count===1&&!strong[i]&&!expand)continue
      const flags=meta.flags?.[i]||0
      const coverage=active?count/active:1
      const titleShare=Math.min(1,heads[i]/Math.max(1,meta.width[i]))
      const titleBoost=1+.2*titleShare+Math.min(heads[i],4)*.065
      const present=check.prefs&flags
      if(!active&&check.prefs&&!present)continue
      let score=active?accum[i]*(.65+.35*Math.sqrt(coverage)):1
      score*=titleBoost*typeWeights[i]
      score*=1+.04*Math.min(3,strong[i])+.05*Math.min(3,witnesses[i])
      if(focus[i]>=6)score*=focus[i]===7?1.4:1.16
      if(wantedSource?.has(meta.source[i]))score=score*1.65+3
      if(topical[i])score*=1.09
      if(primary[i]&&onComponent)score*=primary[i]===7?1.28:1.06
      if(present)score*=1+Math.min(.53,.27*bitCount(present))
      if(check.platform&(1<<(flags&15)))score*=1.18
      if(check.tunable&&flags&traits.adjustable)score*=1.22
      if(control?.prefers(i))score*=1.55
      if(check.icons&&flags&traits.icon)score*=check.iconOnly?1.32:.54
      if(flags&traits.icon&&!check.icons)score*=.5
      if(active&&count===1&&!topical[i]&&strong[i]===0)score*=.53
      if(active>2&&count===1&&!topical[i])score*=.68
      if(!plan.channel&&meta.kind[i]==='image-prompt')score*=1+.25*(route.image||0)
      if(!plan.channel&&meta.kind[i]==='design-document')score*=1+.25*(route.design||0)
      score+=Math.min(.95,meta.rank[i]/11)
      if(score>high)high=score
      ranked.push({i,score})
    }
    ranked.sort((a,b)=>b.score-a.score || a.i-b.i)
    const min=active?high*(expand?.3:active>3?.55:active>1?.48:.44):0
    const depth=ranked.slice(0,6).reduce((n,x)=>Math.max(n,strong[x.i]),0)
    const need=expand?1:Math.min(4,Math.ceil(depth*.45))
    const first=[],tail=[],names=new Set(),previews=new Set(),sources=new Map()
    for(const {i,score}of ranked){
      if(score<min)break
      if(hits[i]<need)continue
      const name=i-meta.title[i],vendor=meta.vendor[i],count=sources.get(vendor)||0
      const twin=i-(meta.twin?.[i]||0)
      if(first.length<18&&(names.has(name)||previews.has(twin)||count>=3)){
        tail.push(i)
        continue
      }
      if(first.length<18){
        names.add(name);previews.add(twin)
        sources.set(vendor,count+1)
      }
      first.push(i)
    }
    return first.concat(tail)
  }
  async function cards(ids,signal){
    signal?.throwIfAborted()
    const buckets=[...new Set(ids.filter(i=>!shelfCards.has(i)).map(i=>Math.floor(i/index.block)))]
    const chunks=new Map(await Promise.all(buckets.map(async b=>{
      const part=await page(index.cards[b],signal)
      if(part.offset!==b*index.block)throw Error('Invalid card range')
      return [b,part.items]
    })))
    return ids.map(i=>{
      const card=shelfCards.get(i)||chunks.get(Math.floor(i/index.block))[i%index.block]
      if(!card?.id)throw Error('Missing released card')
      return card
    })
  }
  async function sites(indices,signal){
    const meta=index.facts?.sites?await page(index.facts.sites,signal):await getMeta(signal)
    const first=index.ranges.curation[0]
    return indices.map(i=>{
      const id=meta.sites[i-first]
      if(!id)throw Error('Unknown site in filtered results')
      return {id,channel:'curation',scope:'curation',kind:'curated-site'}
    })
  }
  async function librarySignals(request,signal){
    const style=request.styles
    const color=style&&[...style.yes,...style.no,...style.prefer].some(s=>s==='light-canvas'||s==='dark-canvas')
    const [vocab,meta]=await Promise.all([
      request.subjects?.length&&index.lexicon?vocabulary(signal,/[a-z0-9]/i.test(request.text),false):null,
      color&&index.revision>=3?getMeta(signal,true,true,'curation'):null,
    ])
    const tones=new Map()
    if(meta?.sites&&meta.flags){
      const start=index.ranges.curation[0]
      for(const [n,key] of meta.sites.entries()){
        const flag=meta.flags[start+n]
        if(flag&traits.dark)tones.set(key,['dark-canvas'])
        if(flag&traits.light)tones.set(key,['light-canvas'])
      }
    }
    return {aliases:vocab?.aliases,tones}
  }
  return {rank,qualify,cards,core,prime,primeReview,sites,librarySignals,size:index.size,revision:index.revision}
}
