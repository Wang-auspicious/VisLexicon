import {words,terms,phrases,termId} from './catalog-terms.js'
import {licence} from './catalog-filter.js'
import {signals} from './search-relevance-spoken.js'
import {actionVariants} from './search-interactions.js'

// Common conversational words should not earn a result a hit on their own.
const filler=/^(?:from|into|without|with|show|these|like|this|that|want|get|can|need|would|could|only|for|the|our|and|one|an|of|is|to|me|it|my|some|has|find|using|use|any|example|design|components?|website|references?|ui|gui|style|site|free|commercial|open|source|library|libraries|个|好看|很有|需要|需要的|风格|感觉|设计|组件|组件库|链接到|控件|内容|界面|元素|网页|页面|网站|站点|官网|效果|体验|用户|显示|功能|一个|有关|相关|有没有|一套|一些|一下|已经|帮助|怎么|什么|推荐|希望|那些|几个|想找|一个人|类似|使用|适合|如果|给你|自己|想要|看起来|能够|可以|支持|这样|那样|这种|那种|直接|比如|你能|我们|你的|我的|高级|东西|就是|做成|帮我|看看|部分|出来|里面|时候|最好|针对|对于|参考|免费|开源|源码|源代码|商用|\d+)$/i
const wrappers=/^(?:只要|必须|限定|只能|不可|不能|能用|优先|只看|一定|只想|能改|只用|最好|强制|需要|希望|must|require|support|want|help|please|need|have|make|just|used|that|this|there|more|my|your|like|with|using|examples?|websites?|use|result|framework|libraries|图鉴|文档|术语|叫什么|叫啥|好像|需要|的|还是|什么|有没有|给我|相关|可用|界面|那种|这种|能不能|到底|可以|显示|生成|一个|能用|更加|那些|提示词|生图|图表|设计|原始|帮助|实编|编译|源码|内置|调节|至少|只有|实时|示例|组合|输入后|还要|然后|能够|希望|看着|按照|最好|方便|用来|能让|看看|出来|单个|给个|当前|怎么|就能|一些|还能|属性|内容|操作|状态|实现|触发|特点|要有|点击|点击后|直接|想做|自带|即时|预览|网站|交互|效果|支持)$/i
const weaken=/^(?:show|button|button group|design|data|inputs?|example|basic|simple|user|item|panel|icon|icons|code|title|pages?|images?|图片|标题|图像|符号|矢量|数据|文字|文本|图标|图形|用户|反馈|页面|切换|按钮|操作|选择|卡片|说明|输入|链接|示例|源码|动效|动画|效果|点击|鼠标|点击后|可调|调参|代码|复制|网站|可以|切换|设置)$/i
const glue=/(?:针对于?|适用于?|最好是|我想|帮我|给我|推荐|有没有|请问|能不能|可不可以|类似于?|面向|有点像|用这个|做一个|做成|一[份个套组条张]|那种|这种|看起来|想要|我需要|需要一个|我要|例如|比如|的话|的|里面|用来|要有|不用|还要|能够|一个|请帮忙|展示效果|源代码|源?码实编译|网站|网页|组件库|控件|组件|界面|可商用|能商用|开源|免费|交互|直接|(?<!名)设计(?!师|者)|想找|参考|图鉴|一个|适合|举例|看看|希望|支持|有个|就是|总体)/gu

function contains(key,dict){
  if(dict.latin&&/^[a-z]/.test(key))return true
  const id=termId(key),bloom=dict.bloom
  for(const shift of [0,11]){
    const p=(id>>>shift)%(bloom.length*8)
    if(!(bloom[p>>>3]&(1<<(p&7))))return false
  }
  return true
}

// These are semantic families of released entries. A qualifier can favor a
// family, but cannot supply a missing licence, platform or visual detail.
const categories=[
  [/图标|符号库|icons?|glyphs?|pictograms?/i,['icons-symbols']],
  [/字体|字库|试排|字形|typefaces?|fonts?/i,['fonts-typefaces']],
  [/图表|数据可视化|可视化库|\b(?:charts?|data viz)\b/i,['data-visualization-code']],
  [/线框|原型|白板|协同绘图|流程图|whiteboard|wirefram|prototype|mind ?map/i,['ui-prototyping-whiteboard']],
  [/插图|插画|矢量素材|illustration|vector (?:asset|art)/i,['illustrations-vectors']],
  [/摄影师|个人主页|个人(?:作品|简历)|个人站|作品集|\bportfolios?\b/i,['individual-portfolios','multi-author-portfolios-curations']],
  [/设计工作室|设计公司|创意机构|agency|studio portfolio/i,['agency-studio-sites']],
  [/三维|\b3d\b|建模|立体场景/i,['three-d-spatial-creation','three-d-spatial-code']],
  [/动效|动画|微交互|转场|\b(?:transitions?|animations?|motion)\b/i,['motion-interaction-code','motion-three-d-spatial-cases']],
  [/收集|收录|参考站|案例库|灵感|优秀案例|gallery|inspiration|collections?/i,['product-ui-screen-flow-cases','website-landing-page-cases','motion-three-d-spatial-cases']],
  [/建站|搭网站|搭网页|低代码|无代码|website builder|no code/i,['site-app-builders']],
  [/修图|图片处理|抠图|去背|图像编辑|画图|绘图|photo edit/i,['image-vector-layout-creation']],
  [/无障碍|可访问性|a11y|accessibility/i,['accessibility-audit-remediation','headless-accessible-primitives']],
  [/组件库|组件集|控件库|套件|设计系统|\bui kit\b|component (?:library|kit)|design system/i,['general-ui-components','design-system-suites','headless-accessible-primitives','page-blocks-embeddable-controls']],
  [/页面模板|网页模板|整站模板|网站模板|模板库|starter|template/i,['site-app-starters','ui-kits-design-files','page-blocks-embeddable-controls']],
  [/入门|教程|课程|tutorials?|courses?/i,['tutorials-courses-workshops']],
  [/标准|规范|guidelines?|specifications?/i,['standards-guidelines-checklists','design-system-governance-methods']],
  [/文章|书籍|书单|电子书|articles?|books?/i,['articles-books-publications']],
]

// Neighbouring tokens at the boundary of two clauses are not a phrase.
// Gluing a noun to a preposition can outscore the verb in a short request.
const connective=/^(?:by|in|with|into|like|from|to|for|the|that|where|who|of|and|or|without|a|an|on|is|using|can|it|as|not|this|my|each|at|has|its|when|then|are|an?|all|while|between|beforehand|our|your|but)$/i
const usageIndex=new WeakMap()
function lookup(dict) {
  if(usageIndex.has(dict))return usageIndex.get(dict)
  const postings=new Map(),rows=[]
  for(const [target,...texts] of dict.usage||[]){
    for(const text of texts){
      const keys=[...new Set(terms(text))]
      if(keys.length<2)continue
      const i=rows.push({target,text,keys})-1
      for(const key of keys){
        if(!postings.has(key))postings.set(key,[])
        postings.get(key).push(i)
      }
    }
  }
  const compounds=new Set(dict.compounds||[]),joined=new Map()
  for(const key of compounds){
    if(key.length<8||key.length>28)continue
    const label=key.replaceAll(' ','')
    if(joined.has(label))joined.set(label,null)
    else joined.set(label,key)
  }
  const result={postings,rows,compounds,joined}
  usageIndex.set(dict,result)
  return result
}

// A single example can paraphrase one action. Match several discriminating
// fragments in that same example before introducing its technical name.
function paraphrases(text,dict){
  if(!dict.usage?.length)return []
  const {postings,rows}=lookup(dict)
  const matches=new Map(),scores=new Map()
  for(const key of new Set(terms(text))){
    const list=postings.get(key)
    if(!list||list.length>30)continue
    for(const i of list){
      const hit=matches.get(i)||{n:0,w:0}
      hit.n++;hit.w+=1/Math.log2(list.length+1)
      matches.set(i,hit)
    }
  }
  for(const [i,{n,w}]of matches){
    const {keys,target}=rows[i],coverage=n/keys.length
    if(n<2||w<1.25||coverage<.37&&n<3)continue
    const weight=Math.min(.93,.23+.42*coverage+.12*w)
    scores.set(target,Math.max(weight,scores.get(target)||0))
  }
  return [...scores].sort((a,b)=>b[1]-a[1]).slice(0,3)
}

// Pick the head of the noun phrase next to the requested deliverable. Match
// the longest compound in the published vocabulary, not a list of examples.
function objectHead(plan,dict){
  if(plan.channel!=='components')return null
  const source=plan.positive||''
  const phrase=source.match(/(?:^|[,，;。的\s])([^,，;。的]{2,44}?)\s*(?:组件(?!库)|控件|\b(?:components?|widgets?)\b)/i)?.[1]
  if(!phrase)return null
  const label=phrase.replace(/(?:交互界面|交互式|设计|可交互|界面|交互|类型|一款|一种|的)$/u,'').trim()
  if(!label)return null
  const skip=/^(?:网站|网页|界面|交互|图形|动画|动效|矢量|数据|原始|可调|操作|状态|示例|支持|登录|展示|设计|开发|元素|显示|需要|可用|表单|功能|开源|颜色|文案|效果|交互式|切换|英文|内容|不要|不是|一个|输入|文档|react|vue|svelte|angular|ui|gui|using|common|some|any|an?|web|interactive|custom|html|css|the|design|form|svg)$/i
  if(/[a-z0-9]$/.test(label)){
    const list=words(label)
    for(let i=Math.min(4,list.length);i>=1;i--){
      const key=list.slice(-i).join(' ')
      if(!skip.test(key)&&(i>1?lookup(dict).compounds.has(key):key.length>2&&!filler.test(key)))return key
    }
  }else{
    for(let i=Math.min(9,label.length);i>=2;i--){
      const key=label.slice(-i)
      if(skip.test(key)||!Object.hasOwn(dict.aliases,key))continue
      if(dict.aliases[key].some(([candidate,score])=>score>=79&&/^[a-z]/.test(candidate)))return key
    }
  }
  return null
}

function lexical(value,dict,plan,negative=false){
  const {aliases}=dict
  const head=negative?null:objectHead(plan,dict)
  const active=new Map()
  const broad=plan.expand&&!negative
  const targeted=plan.channel==='components'||plan.preference==='components'
  const input=String(value||'').replace(new RegExp(licence,'gi'),' ')
  const main=plan.resource?.main
  const text=input.replace(glue,' ')
  const groups=new Map()
  function insert(key,confidence=1,kind='word'){
    if(key.length<2||key!==head&&(filler.test(key)||wrappers.test(key)))return
    if(key===head){kind='target';confidence=1.74}
    const original=contains(key,dict)
    const choices=Object.hasOwn(aliases,key)?aliases[key]:[]
    if(!original&&!choices.length)return
    const weight=confidence*(kind!=='target'&&weaken.test(key)?.67:1)
    if(weight<=(groups.get(key)?.weight||0))return
    const options=[]
    if(original)options.push([key,1])
    for(const [other,score]of choices){
      if(score<(negative?80:broad?50:67))continue
      options.push([other,score/100])
    }
    if(options.length)groups.set(key,{key,options:options.slice(0,broad?5:3),weight,kind})
  }
  if(head)insert(head)
  const {compounds,joined}=lookup(dict)
  if(plan.channel==='curation'){
    for(const [pattern,topics] of categories){
      if(!pattern.test(input))continue
      const options=topics.map(t=>[':'+t,1])
      groups.set(options[0][0],{key:options[0][0],weight:1.48,options,kind:'sector'})
    }
  }
  for(const chunk of words(text)){
    if(/^[a-z0-9]/.test(chunk)){
      if(connective.test(chunk))continue
      insert(chunk,1.1)
      const pair=joined.get(chunk)
      if(pair)insert(pair,1.26,'phrase')
      continue
    }
    for(let i=0;i<chunk.length-1;i++){
      const part=chunk.slice(i,i+2)
      let matched=false
      for(let width=Math.min(12,chunk.length-i);width>=3;width--){
        const phrase=chunk.slice(i,i+width)
        if(!Object.hasOwn(aliases,phrase))continue
        insert(phrase,1.32,'phrase')
        matched=true
        break
      }
      const strength=main?.has(part)?1:matched?.38:chunk.length===2||Object.hasOwn(aliases,part)?.92:.39
      insert(part,strength)
    }
  }
  for(const phrase of phrases(text)){
    if(!compounds.has(phrase))continue
    const tokens=phrase.split(' ')
    if(connective.test(tokens[0])||connective.test(tokens.at(-1)))continue
    const complete=!tokens.some(t=>connective.test(t))
    insert(phrase,complete?1.82:1.12,'phrase')
  }
  if(!negative){
    for(const [target,weight] of paraphrases(input,dict)){
      const matches=target.startsWith(':')?plan.channel==='curation':targeted||!plan.channel
      if(matches)insert(target,1.35*weight,'usage')
    }
    // Media-specific vocabulary and synonyms already used in the resource shelf.
    if(!targeted&&plan.resource){
      for(const choices of plan.resource.expanded||[]){
        const trigger=choices.find(k=>input.includes(k))
        if(!trigger)continue
        const group=groups.get(trigger)||{key:trigger,options:[],weight:.86,kind:'equivalent'}
        const keys=new Set(group.options.map(a=>a[0]))
        for(const word of choices){
          if(keys.size>=4)break
          if(!keys.has(word)&&contains(word,dict)&&!filler.test(word)){group.options.push([word,.8]);keys.add(word)}
        }
        if(group.options.length)groups.set(trigger,group)
      }
    }
  }
  // Bind descriptions of the same action to one contribution, preserving
  // secondary nouns so multi-part requests can overrule the first control.
  if(dict.topics&&(!plan.channel||targeted||plan.channel==='atlas')){
    if(!negative){
      for(const [topic]of (plan.wanted||[]).slice(0,3)){
        for(const [j,[when]] of (signals[topic]||[]).entries()){
          if(!when.test(input))continue
          const clue='!'+topic+j
          groups.set(clue,{key:clue,options:[[clue,1]],weight:1.7,kind:'action'})
        }
      }
    }
    if(!negative)for(const variant of plan.variants||[]){
      const n=actionVariants.indexOf(variant)
      if(n>=0)groups.set('~'+n,{key:'~'+n,options:[['~'+n,1]],weight:2.65,kind:'action'})
    }
    const subjects=(negative?plan.avoid:plan.wanted)||[]
    // A modifier can name another control or product domain. Treat the
    // requested noun as the head when it names exactly one known family.
    const noun=!negative&&!head&&plan.channel==='components'&&
      input.match(/的\s*([\p{Script=Han}]{2,10}?)(?:控件|组件)?\s*(?:$|[，,。;；？！!?])/u)?.[1]
    const roles=noun?subjects.filter(([,pattern])=>pattern.test(noun)):[]
    const role=roles.length===1?roles[0][0]:null
    for(const [i,[topic,pattern]] of subjects.slice(0,6).entries()){
      const key=dict.topics[topic]
      if(!key||negative&&!pattern.test(input))continue
      const first=input.split(/[,，;；。]/u)[0]
      const accessory=first.length>=6&&pattern.test(input)&&!pattern.test(first)
      const score=negative?1:accessory?.61:i===0?(pattern.test(input)?1.34:2.58):Math.max(.57,.94-i*.09)
      groups.set(key,{key,options:[[key,1]],weight:role===topic?1.8:score,kind:role===topic?'target':'family'})
    }
  }
  for(const group of [...groups.values()].sort((a,b)=>b.weight-a.weight)){
    const anchor=group.options.reduce((best,choice)=>{
      const strength=choice[1]+(targeted&&/^[a-z]/.test(choice[0])?.18:0)
      return strength>best[1]?[choice[0],strength]:best
    },['',0])[0]
    if(!anchor||active.has(anchor))continue
    active.set(anchor,group)
  }
  const selected=[...active.values()]
  if(negative)return selected.slice(0,10)
  // Preserve recognized phrases and independent modifiers. A coincidental
  // pair across a word boundary is only useful if stronger anchors are rare.
  const heavy=selected.filter(g=>g.weight>=.57)
  const floor=heavy.length>=5?.51:0
  const remaining=selected.filter(g=>g.weight>=floor)
  const result=[]
  const represented=new Set()
  for(const g of remaining){
    if(g.kind==='word' && g.options.every(([key])=>represented.has(key)))continue
    for(const [key] of g.options)represented.add(key)
    result.push(g)
  }
  return result.slice(0,20)
}
export function conceptGroups(plan,dictionary){
  return {
    include:lexical(plan.positive,dictionary,plan),
    exclude:plan.excluded?lexical(plan.excluded,dictionary,plan,true):[],
  }
}
