import {words,terms,slot,termId} from './catalog-terms.js'

// Common conversational words should not earn a result a hit on their own.
const filler=/^(?:from|into|without|with|show|these|like|this|that|want|get|can|need|would|could|only|for|the|our|and|one|an|of|is|to|me|it|my|some|has|find|using|use|any|example|design|components?|website|references?|ui|gui|style|site|free|commercial|open|source|library|libraries|个|好看|很有|需要|需要的|风格|感觉|设计|组件|组件库|链接到|控件|内容|界面|元素|网页|页面|网站|站点|官网|效果|体验|用户|显示|功能|一个|有关|相关|有没有|一套|一些|一下|已经|帮助|怎么|什么|推荐|希望|那些|几个|想找|一个人|类似|使用|适合|如果|给你|自己|想要|看起来|能够|可以|支持|这样|那样|这种|那种|直接|比如|你能|我们|你的|我的|高级|东西|就是|做成|帮我|看看|部分|出来|里面|时候|最好|针对|对于|参考|免费|开源|源码|源代码|商用|\d+)$/i
const clean=t=>String(t||'').replace(/(?:帮我|给我|我想|我需要|麻烦|请|可以|能不能|有没有|有哪些|找|再|推荐|搜|来|列|选|挑|给|要)(?:一下|出|个|点)?\s*(?:[一二两三四五六七八九十\d]{1,3}(?:个|条|款|项|套|家|种))?(?:针对|面向|适合|用来|关于)?(?:于|给)?/gu,' ')
  .replace(/(?:设计的|设计用的|适用于|适合|这种|类似|那种|做的|想要|做一个|用于|关于|围绕|针对|只是|网站上|好看的|效果的|开源的|全开源|能商用|可商用|带有|看起来|几个|出来|一下|有点|支持的|最好是|感觉|比较|的|来点|之类|为主|为我|不想|别给我)/gu,' ')
const licence=/\b(mit|apache[ -]?2(?:\.0)?|isc|bsd[- ][23](?:-clause)?|gpl[- ]?3(?:\.0)?)\b/i
const canonicalLicense=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(apache2|gpl3)0$/,'$1').replace(/clause$/,'')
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
function permission(meta,plan){
  const req=plan.needs||{}
  const mask=(req.free?1:0)|(req.source?2:0)|(req.openSource?4:0)|(req.commercial?8:0)|(req.allowPaidSource?16:0)
  const license=plan.positive.match(licence)?.[0]
  const exclude=plan.excluded?.match(licence)?.[0]
  if(!license&&!exclude&&!(mask&15))return null
  return meta.rights.map(list=>list.some(([proof,name,subject])=>
    Boolean(proof&(1<<mask))&&(!req.offerSubject||subject===req.offerSubject) &&
    (!license||canonicalLicense(name)===canonicalLicense(license)) &&
    (!exclude||Boolean(name)&&canonicalLicense(name)!==canonicalLicense(exclude))))
}

// Keep all candidates attached to their original concept. Matching several
// translations of one word can never count as matching several requirements.
function concepts(value,dictionary,expand) {
  const {aliases,bloom}=dictionary
  const keys=new Set()
  const exact=clean(value)
  const contains=key=>{
    const id=termId(key)
    return [0,11].every(shift=>{
      const pos=(id>>>shift)%(bloom.length*8)
      return bloom[pos>>>3]&(1<<(pos&7))
    })
  }
  const insert=k=>{
    if(!filler.test(k)&&!licence.test(k)&&(Object.hasOwn(aliases,k)||contains(k)))keys.add(k)
  }
  for(const token of words(exact)){
    if(/^[a-z0-9]/.test(token)){if(token.length>1)insert(token);continue}
    for(let i=0;i<token.length-1;i++){
      let length=2
      for(let j=Math.min(9,token.length-i);j>2;j--){
        if(Object.hasOwn(aliases,token.slice(i,i+j))){length=j;break}
      }
      insert(token.slice(i,i+length))
      if(length>2)insert(token.slice(i,i+2))
    }
  }
  const result=[]
  for(const key of keys){
    const options=[]
    if(contains(key))options.push([key,1])
    if(Object.hasOwn(aliases,key))for(const [other,weight]of aliases[key]){
      if((weight>=55||expand) && !keys.has(other))options.push([other,weight/100])
    }
    if(options.length)result.push({key,options:options.slice(0,expand?5:3)})
  }
  return result
}
function rangeFor(index,channel){
  return index.ranges[channel] || [0,index.size]
}

export function createCatalog(index,read) {
  const cache=new Map()
  async function page(link,signal) {
    signal?.throwIfAborted()
    // Share in-flight downloads even when the user continues typing. Discard
    // an obsolete result at its consumer; never retain rejected requests.
    if(!cache.has(link)){
      if(cache.size>=100)cache.delete(cache.keys().next().value)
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
  const core=async signal=>{
    const [dict,{meta}]=await Promise.all([page(index.lexicon,signal),page(index.features,signal)])
    if(meta.type.length!==index.size)throw Error('Incomplete attributes')
    if(typeof dict.bloom==='string')dict.bloom=decode(dict.bloom)
    return {dict,meta}
  }
  async function rank(plan,filters={},signal){
    const {dict,meta}=await core(signal)
    const [lo,hi]=rangeFor(index,plan.channel)
    const expand=Boolean(plan.expand)
    const filter=permission(meta,plan)
    const positive=concepts(plan.positive,dict,expand).slice(0,24)
    const negative=concepts(plan.excluded,dict,false).slice(0,8)
    const byTerm=new Map()
    for(const group of positive.concat(negative))for(const [term]of group.options){
      const bucket=slot(term,index.buckets.length)
      if(!byTerm.has(term))byTerm.set(term,page(index.buckets[bucket],signal).then(part=>{
        if(part.bucket!==bucket)throw Error('Invalid term bucket')
        return Object.hasOwn(part.postings,term)?unpack(part.postings[term]):[]
      }))
    }
    const lists=new Map(await Promise.all([...byTerm].map(async([term,job])=>[term,await job])))
    signal?.throwIfAborted()
    const eliminated=new Set()
    for(const group of negative){
      for(const [term,w]of group.options){
        if(w<.75)continue
        for(const packed of lists.get(term))if((packed&7)>=3)eliminated.add(packed>>>3)
      }
    }
    const icon=/\b(?:icons?|pictogram|glyph|emoji)\b|图标|图符|符号|小图案|字形|矢量标志/i.test(plan.positive)
    const eligible=i=>i>=lo&&i<hi&&!eliminated.has(i) &&
      (!filter||filter[meta.access[i]]) &&
      (!filters.type||filters.type===meta.type[i])&&(!filters.source||filters.source===meta.source[i]) &&
      (!filters.kind||filters.kind===meta.kind[i]) &&
      (!plan.theme || (plan.theme==='image'?meta.kind[i]==='image-prompt':meta.kind[i]==='design-document')) &&
      (icon||filters.type||meta.type[i]!=='vector-symbol')
    const accum=new Map()
    let active=0
    for(const group of positive){
      const best=new Map()
      for(const [term,w]of group.options) {
        const list=lists.get(term)
        const idf=Math.max(1.6,Math.min(6,Math.log(1+index.size/(list.length+3))))
        for(const packed of list){
          const i=packed>>>3
          if(!eligible(i))continue
          const field=packed&7
          const score=idf*w*([0,.1,.31,.47,.65,.78,.9,1][field])
          if(score>(best.get(i)?.score||0))best.set(i,{score,head:field===7,precise:w>=.75,evidence:field>=4})
        }
      }
      if(!best.size)continue
      active++
      for(const [i,hit]of best){
        const item=accum.get(i)||{i,score:0,hits:0,heads:0,strong:0,exact:0}
        item.score+=hit.score*(/^[a-z]/.test(group.key)?1.25:1)
        item.hits++
        if(hit.head)item.heads++
        if(hit.evidence)item.strong++
        if(hit.precise)item.exact++
        accum.set(i,item)
      }
    }
    const ranked=[]
    let top=0
    for(const item of accum.values()){
      const {i,hits,heads,strong,exact}=item
      if(!strong && hits<2 && !expand && accum.size>24)continue
      if(active>=2&&!expand&&!heads&&hits<2)continue
      if(!expand&&!exact&&hits<2&&accum.size>30)continue
      const nameShare=Math.min(1,heads/Math.max(1,meta.width[i]))
      const coverage=hits/active
      item.score*= (.45+coverage*.55)*(1+nameShare*.21+Math.min(2,heads)*.13)
      item.score+=Math.min(1.2,meta.rank[i]/10)
      if(icon&&meta.type[i]==='vector-symbol')item.score*=1.28
      top=Math.max(top,item.score)
      ranked.push(item)
    }
    ranked.sort((a,b)=>b.score-a.score || a.i-b.i)
    // Require corroboration when several independently matching concepts
    // do co-occur. A common word standing alone cannot crowd out the pair.
    const bestCoverage=ranked.slice(0,10).reduce((n,item)=>Math.max(n,item.strong),0)
    const required=expand?1:Math.min(4,Math.ceil(bestCoverage*.56))
    const min=top*(expand ? .25 : active>=3 ? .54 : active===2 ? .5 : .43)
    const distinct=[],tail=[],names=new Set(),sources=new Map()
    for(const {i,score,hits}of ranked){
      if(score<min)break
      if(hits<required)continue
      const name=i-meta.title[i],vendor=meta.vendor[i],count=sources.get(vendor)||0
      if(names.has(name)||count>=3&&distinct.length<12){tail.push(i);continue}
      names.add(name)
      sources.set(vendor,count+1)
      distinct.push(i)
    }
    return distinct.concat(tail)
  }
  async function cards(ids,signal){
    const buckets=[...new Set(ids.map(i=>Math.floor(i/index.block)))]
    const chunks=new Map(await Promise.all(buckets.map(async b=>{
      const part=await page(index.cards[b],signal)
      if(part.offset!==b*index.block)throw Error('Invalid card range')
      return [b,part.items]
    })))
    return ids.map(i=>{
      const card=chunks.get(Math.floor(i/index.block))[i%index.block]
      if(!card?.id)throw Error('Missing released card')
      return card
    })
  }
  // Compare continuous phrases after hydration. A run of adjacent tokens
  // is stronger evidence than the same fragments scattered through a card.
  async function promote(order,plan,signal) {
    if(order.length<2||plan.positive.length<4)return order
    const head=order.slice(0,12)
    const sample=await cards(head,signal)
    const key=words(plan.positive).join(' ')
    const segments=key.split(' ').filter(t=>t.length>=3)
    const grams=new Set()
    for(const part of segments){
      for(let width=3;width<=Math.min(7,part.length);width++){
        for(let i=0;i<=part.length-width;i++)grams.add(part.slice(i,i+width))
      }
    }
    const votes=sample.map((unit,i)=>{
      const labels=[unit.nameZh,unit.nameEn].filter(Boolean).map(t=>words(t).join(' '))
      const exact=labels.some(s=>s.length>2&&key.includes(s))
      let longest=0
      for(const token of grams)if(token.length>longest && labels.some(s=>s.includes(token)))longest=token.length
      const latin=words(key).filter(t=>/^[a-z]{3,}$/.test(t)&&!filler.test(t))
      const matched=latin.filter(t=>labels.some(s=>s.split(' ').includes(t))).length
      const extra=exact?1.1:0
      return {id:head[i],score:extra+Math.max(0,longest-3)*.25+matched*.35+2.5/(1+i*.3)}
    })
    votes.sort((a,b)=>b.score-a.score)
    return votes.map(r=>r.id).concat(order.slice(head.length))
  }
  // Refine a known interaction or medium using evidence inside that set.
  // Score each facet once; boilerplate common to most cards is not useful.
  async function refine(rows,plan,signal) {
    if(rows.length<2 || plan.positive.length<4 || plan.variants?.length || plan.names)return rows
    const info=await page(index.lexicon,signal)
    if(typeof info.bloom==='string')info.bloom=decode(info.bloom)
    const groups=concepts(plan.positive,info,false).slice(0,16)
    if(groups.length<2)return rows
    const targetKeys=new Set(groups.flatMap(g=>g.options.map(x=>x[0])))
    const hits=groups.map(()=>[])
    const bonus=new Float32Array(rows.length)
    const support=new Uint8Array(rows.length)
    for(const [i,u] of rows.entries()){
      const evidence=new Map()
      for(const [field,value]of [[1,u.nameZh],[1,u.nameEn],[.78,u.source?.name],[.66,u.tags?.join(' ')],[.48,u.descriptionZh?.slice(0,220)],[.5,u.descriptionEn?.slice(0,170)]]){
        for(const term of terms(value))if(targetKeys.has(term)&&!evidence.has(term))evidence.set(term,field)
      }
      if(!evidence.size)continue
      for(const [j,g] of groups.entries()){
        let vote=0
        for(const [key,w]of g.options)vote=Math.max(vote,(evidence.get(key)||0)*w)
        if(vote)hits[j].push([i,vote])
      }
    }
    let refined=false
    for(const matches of hits){
      if(!matches.length || matches.length>rows.length*.67)continue
      refined=true
      const idf=Math.min(3,Math.log(1+rows.length/matches.length))
      for(const [i,weight]of matches){
        bonus[i]+=idf*weight
        if(weight>=.38)support[i]++
      }
    }
    if(!refined)return rows
    const strict=plan.channel==='components' || plan.channel==='curation'
    const ordered=rows.map((unit,i)=>({unit,score:bonus[i]+(strict?2.1:4.3)/(1+i/5)+support[i]*.35,i}))
    ordered.sort((a,b)=>b.score-a.score)
    // Retain weak ties when evidence comes only from generic body copy.
    const strong=ordered[0].score>=3.3 && support[ordered[0].i]>=1 && ordered.some(r=>support[r.i]>1)
    return ordered.filter(r=>!strong || !strict || plan.expand || support[r.i]>0).map(t=>t.unit)
  }
  return {rank,cards,core,promote,refine,size:index.size}
}
