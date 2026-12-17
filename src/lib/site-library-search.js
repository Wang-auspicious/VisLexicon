import {facets as constraints,accepts as satisfies,conditions} from './search-clauses.js'
import {resourceIntent,includesTerm} from './resource-query.js'
import {queryRequirements,offerMatches} from './discovery-scopes.js'

const clean = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const library = /(?:组件包|组件站点|套件官网)|组件(?:库|集|套件|网站|站|文档)|控件库|设计系统|界面库|组件.{0,4}的(?:库|网站)|\b(?:gui|ui|component|components|interface|design) (?:component )?(?:libraries|library|kits?|systems?|toolkits?|components?)\b|组件.{0,5}(?:官网|站点)|ui\s*套件/iu
const agent = /\b(?:ai|llms?|agents?|agentic|aigc|copilot|chatgpt|claude)\b|ai\s*(?:agent|助手|聊天|界面|交互|对话|组件|设计|智能体|应用)|智能体|智能助手|大模型|人工智能|生成式界面|聊天机器人|对话式\s*ai/iu
const ui = /\bgui\b|界面|交互|前端|聊天|对话|\bui\b|frontend|front.end|\bchat\b|interfaces?/iu
const site = /网站|站点|官网|文档站|站库|网站库|websites?|sites?|directories/iu
const licenseNames = [
  ['MIT', /\bmit\b/i], ['Apache-2.0',/\bapache(?:[\s-]*2(?:\.0)?)?\b/i],
  ['BSD-3-Clause',/\bbsd[- ]3(?:[- ]clause)?\b/i], ['BSD-2-Clause',/\bbsd[- ]2(?:[- ]clause)?\b/i],
  ['GPL-3.0',/\bgpl[- ]?(?:v)?3(?:\.0)?\b/i], ['ISC',/\bisc\b/i],
]
const platforms = [
  ['react',/\breact\b(?![- ]*native)/i], ['react-native',/react[- ]?native/i],
  ['vue',/\bvue(?:\.js|[23])?\b/i], ['angular',/\bangular\b/i], ['svelte',/\bsvelte\b/i],
  ['tailwind',/\btailwind(?:css)?\b/i], ['shadcn',/\bshadcn\b/i], ['flutter',/\bflutter\b/i],
]
const looks = [
  ['modern',/现代|当代|modern|contemporary/i],['dark-canvas',/深色|暗色|暗黑|黑底|黑色背景|\bdark\b/i],
  ['light-canvas',/浅色|明亮|白底|白色背景|\blight\b/i],['minimal',/极简|简约|简洁|minimal/i],
  ['glass',/玻璃|通透|glass|frosted/i],['retro',/复古|怀旧|retro|vintage/i],
  ['gradient',/渐变|gradient/i],['sidebar',/侧边栏|侧栏|sidebar/i],
]
const domains = [
  ['chart',/图表|数据可视化|\bcharts?\b|data visualization/i],['map',/地图|地理信息|\bmaps?\b|\bgis\b/i],
  ['icons',/图标库|图标组件|\bicon (?:library|kit|components?)\b/i],['table',/表格|数据网格|data ?grid|data table/i],
  ['animation',/动效|动画|\banimation|motion\b/i],['carousel',/轮播|滑图|carousel|swiper/i],
  ['3d',/三维|\b3d\b/i],['forms',/表单|\bforms?\b/i],['dashboard',/仪表盘|看板|dashboard/i],
]
const tasks = [
  ['stream',/流式|逐字输出|stream(?:ing)?(?: text)?/i],
  ['tool',/工具调用|调用工具|tool[ -]?calls?/i],['approval',/审批|人工确认|approval/i],
  ['reasoning',/思考过程|推理过程|思维链|reasoning/i],['voice',/语音|voice/i],
  ['chat',/聊天|对话|chat/i],
]
const roleTerms = [
  ['stream',/流式|streaming|stream\b/i],['tool',/工具调用|工具标签|调用工具|tool[ -]?(?:calls?|chips?)/i],
  ['approval',/审批|人工确认|approval/i],['reasoning',/思考|推理|思维链|reasoning|thinking/i],
  ['voice',/语音|voice/i],['chat',/聊天|对话|chat|消息气泡|message bubble/i],
]
const mixed = /freemium|部分.{0,16}(?:付费|收费|pro\b|高级)|\bpro\s*(?:tier|only|blocks|组件|模板|内容|区块|功能|版|收费|授权)|付费墙|仅核心|core only|paid (?:tier|blocks)/i
const fullSource = /全(?:部|量|套|系|部组件|部源码|库).{0,14}开源|完全开源|full source|fully open[ -]source|entire library is open/i
const fullRequest = /(?:全(?:量|部|套|系|库)|完全|彻底|100\s*%|所有组件|全都|整套|全(?=开源)).{0,9}开源|无付费墙|不带付费|没有付费|不要\s*pro|fully open[ -]source|no (?:paywall|pro tier)/i
const siteName = /^(?:https?:\/\/|www\.)/i

// After accounting for structured facets, keep the remaining subject. This
// prevents a licence or a generic "UI kit" mention from becoming a full match.
const covers=[library,agent,site,ui,...[licenseNames,platforms,looks,domains,tasks].flat().map(([,test])=>test)]
const scaffolding=new Set((
  'targeted designed specific applications apps products developers kit kits systems site sites '+
  'libraries library work works framework building use using built under preferably must require '+
  'requirements preferred open source commercial free pro fully licensed license supports support '+
  'only should need want native official demo example including has have compatible give from '+
  'their without any some all me please github gitlab can may and help find that are this will '+
  'frontend website tools for examples toolkit projects 针对 针对于 专门 面向 专为 适用 可以 提供 适合 包含 做成 使用 '+
  '功能 实现 技术 支持 搭建 产品 应用 程序 组件 示例 示例库 设计 专用 界面 交互 工具 前端 页面 框架 控件 开发 技术栈 系统 组件库 工具包 套件 完全 全部 免费 '+
  '开源 许可 源代码 源码 仓库 代码 商用 授权 协议 核心 核心包 全量 商业 费用 我想 帮我 直接 能够 推荐 需要 只看 必须 只要 能用 限定 要求 优先 最好 尽量 不限 '+
  '带有 含有 是否 怎么 什么 有没有 还有 一些 一点 这种 类似 相关 网站 里面 之类 类型 风格 版本 适配 可用 基于 智能 不要 排除 不想 禁止 查找 例如 生成 用来 '+
  '用于 想找 只想 智能体'
).split(' '))
const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null
function subjectGroups(text,details) {
  const groups=[]
  for(const part of conditions(text)){
    if(details.some(({noun})=>part.text.includes(noun)))continue
    let rest=part.text
    for(const mask of covers)rest=rest.replace(new RegExp(mask.source,'giu'),' ')
    const intent=resourceIntent(rest,false)
    rest=intent.topic.replace(/(?:针对|面向|专门|不要|最好|只要|限定|优先|用于)/gu,' ')
    const words=segment?Array.from(segment.segment(rest),s=>s.segment):rest.split(/\s+/g)
    const keys=[...new Set(words.filter(s=>s.length>1&&!scaffolding.has(s)&&/^[a-z][a-z0-9]+$|^\p{Script=Han}+$/iu.test(s)))]
    if(!keys.length)continue
    const {expanded}=intent
    groups.push({prefer:part.optional,exclude:/^(?:不要|不含|排除|不能|别|不想|without|except|no )/iu.test(part.text),
      terms:keys.map(k=>expanded.find(group=>group.includes(k))||[k])})
  }
  return groups
}

// Repeated phrases in the collection are poor evidence of the subject.
// Merge equivalents before scoring, so the number of translations is neutral.
const meanings=new WeakMap()
function rowText(card) {
  if(!meanings.has(card))meanings.set(card,{
    title:clean([card.nameZh,card.nameEn].join(' ')),
    description:clean([card.descriptionZh,card.descriptionEn,card.source].join(' ')),
  })
  return meanings.get(card)
}
function subjectScores(subjects,items,aliases) {
  if(!subjects.length)return null
  const entries=items.map(row=>rowText(row.card))
  const scores=new Float32Array(items.length)
  const evidence=new Float32Array(items.length)
  const hits=new Uint8Array(items.length)
  for(const group of subjects){
    evidence.fill(0);hits.fill(0)
    let total=0
    for(const options of group.terms){
      const choices=Object.hasOwn(aliases,options[0])
        ? options.concat(aliases[options[0]].filter(([,n])=>n>=80).map(([term])=>term)) : options
      const matched=[]
      for(const [i,item] of entries.entries()){
        const named=choices.some(term=>includesTerm(item.title,term))
        if(!named&&!choices.some(term=>includesTerm(item.description,term)))continue
        matched.push([i,named])
      }
      const weight=matched.length?Math.min(5,Math.log1p(entries.length/matched.length)):2
      total+=weight
      for(const [i,named] of matched){
        if(group.exclude){scores[i]=-1;continue}
        hits[i]++
        evidence[i]+=weight
        if(scores[i]>=0)scores[i]+=(named?2:1)*weight
      }
    }
    if(group.exclude||group.prefer)continue
    for(let i=0;i<scores.length;i++){
      if(evidence[i]<total*.42||hits[i]<Math.min(2,group.terms.length))scores[i]=-1
    }
  }
  return scores
}

function visualTerms(text) {
  const terms=[]
  // Parse the depicted subject independently of the product name. Match only
  // against observations of the current preview, never against a URL or tag.
  for (const segment of text.split(/[,，。;；、!?？]/u).map(s=>s.trim())) {
    const compact=segment.replace(/\s+/gu,'')
    const field=compact.match(/(?:logo|图标|标志|吉祥物|插画|封面|配图|背景|图案)(?:上|里|中)?(?:用的是|画的是|是|有|带有|画着|印着|为|像|出现了?)\s*(.+)/iu)
    const seen=field || segment.match(/(?:画着|印着|长着|能看到|出现了?|包含|带有|带|有)(?!针对|没有|什么|哪些|推荐)\s*((?:(?!组件库|网站|官网|带有|有一只|印着|画着).){1,24}?)(?=(?:的)?(?:图案|吉祥物|插画|图标|图片|logo|元素|的(?:\s*(?:ai|agent|智能体|组件库|界面|网站)|$)|$))/iu)
      ||segment.match(/^(?:要|找|想看|只看|不要|不带)?([\p{Script=Han}a-z0-9 -]{1,12}?)(?:的)?(?:图案|吉祥物|插画|图标|logo)(?:的)?$/iu)
      ||segment.match(/\b(?:featuring|showing|with|without)\s+(?:an? |the )?([a-z -]+?)(?:\s+(?:logo|mascot|illustration|icon))?(?:$|\s+on\b)/i)
    if (!seen) continue
    const noun=seen[1].replace(/^(?:一个像|一个|一只|一头|一条|一朵|一张|一颗|一枚|只|个|像|是|有)\s*/u,'')
      .split(/的\s*(?:ai|agent|智能体|组件库|界面|网站)/iu)[0].replace(/(?:的)?(?:图案|吉祥物|插画|图标|logo)?的?$/iu,'').trim()
    if (!noun || /针对|专门|没有|哪些|什么|推荐|组件|站点|开源|免费|商用|付费|网站|适合|设计|界面|面向|图案|支持|(?:^|\s)(?:ai|agent|gui|ui)(?:\s|$)/i.test(noun))continue
    if (!field && (agent.test(noun)||ui.test(noun)||Object.values(queryRequirements(noun)).some(Boolean)))continue
    if (!field && [...looks,...tasks,...platforms,...licenseNames,...domains].some(([,re])=>re.test(noun)))continue
    const exclude=/(?:不|没|别|不要|不想|排除|不需要)(?:带|有)?$/u.test((field?compact:segment).slice(0,seen.index).trim()) || /^(?:without|不要|不带)/i.test(seen[0])
    terms.push({noun,exclude})
  }
  return terms
}

export function libraryRequest(query,scope='all') {
  if (!['all','curation'].includes(scope))return null
  const text=clean(query)
  if (!text || siteName.test(text))return null
  if(/(?:组件库|控件库)(?:中|内|里|的).{0,22}(?:组件(?!库)|控件|按钮|输入框|卡片)|(?:library|ui kit).{0,20}\b(?:widget|component|button|card)s?\b/i.test(text))return null
  const agents=agent.test(text)
  const seeksLibrary=library.test(text)
  const licenses=constraints(text,licenseNames)
  const complete=fullRequest.test(text) && !/不(?:要求|必|需要|限).{0,4}(?:完全|全量|全)开源/.test(text)
  const needs=queryRequirements(query)
  const styles=constraints(text,looks)
  const frameworks=constraints(text,platforms)
  const details=visualTerms(text)
  const focus=agents && (seeksLibrary || (ui.test(text) && site.test(text) && /套件|控件|组件|工具包|ui kit/i.test(text)))
  const directory=/(?:组件(?:库|集|套件|网站|文档|官网)|控件库|界面库|\b(?:component|ui) (?:libraries|library|kits?)\b)/iu.test(text)
  if(!focus&&!(seeksLibrary&&(directory||complete||needs.openSource||licenses.yes.length||licenses.no.length||details.length)))return null
  if(!focus&&/设计(?:规则|规范|文档)|叫什么|原理|图鉴|教程|如何|怎么|哪一类|提示词|风格指南|\b(?:terms?|how to|design tokens?|prompts?)\b/i.test(text))return null
  if(/不要组件库|不要网站|不找网站|不要站点|别给我网站|只要单个组件|not a (?:library|website)/i.test(text))return null
  return {text,subjects:subjectGroups(text,details),agents:focus, licenses,complete,needs,styles,frameworks,details,domains:constraints(text,domains),features:constraints(text,tasks),
    repository:/github|仓库|repositor/i.test(text),
    website:site.test(text), core:/开源核心|核心包|仅核心|core only|open core/i.test(text)}
}

export function libraryFollowup(previous,query) {
  const next=clean(query)
  if(!previous||!next||library.test(next)||agent.test(next)||site.test(next))return null
  if(next.length>48 || !([...looks,...platforms,...licenseNames,...tasks].some(([,re])=>re.test(next)) ||
    /开源|免费|商用|付费|^只要|^加上|^还要|^再加|^换成|^改成|^only /.test(next) || visualTerms(next).length))return null
  const parts=previous.split(/[,，;；]/u)
  if (/^(?:改成|换成|换为|instead)/i.test(next)) parts.splice(1)
  return parts.join('，')+'，'+query
}

function uiLibrary(unit,text) {
  const labels=unit.tags || []
  const category=labels.includes('ui-implementation') && labels.some(t=>/general-ui-components|design-system-suites|headless-accessible-primitives|page-blocks-embeddable-controls/.test(t))
  return (category || /组件库|组件注册表|组件套件|组件与区块|设计系统|组件集|ui kit|component library|component toolkit|前端的 react 库/.test(text)) &&
    !/客户案例|发布公告|设计规范清单|资源导航站|组件库合集|工具导航/.test(text)
}

// Product UI must be what the library builds. AI used to generate generic
// code, a protocol announcement, and an AI product homepage are insufficient.
function agentScore(text) {
  if (/个人作品集|编码智能体的界面构建技能|让 ai 生成的界面|用 ai 产出界面/.test(text))return 0
  const explicit=/(?:\bagent|智能体|\bai)\s*(?:原生)?(?:界面|对话|聊天|交互|前端)|agentic (?:ui|interface)|专给 ai.llm 应用|agent (?:sdk )?产品|agent client protocol|(?:ui|interfaces?|components?) for (?:ai |llm )?(?:agents?|apps)|ai chat|ai.native interfaces?|mcp apps/.test(text)
  const patterns=[/工具调用|tool ?call|审批卡片|人工审批|trace waterfall|agent limits|智能体流/,/流式聊天|流式文本|streaming ?text|thinking states|reasoning/,/chat thread|聊天输入栏|chat container|message bubble|对话产品|对话的编码工作台/]
  const support=patterns.filter(re=>re.test(text)).length
  const purpose=/agentic ui|智能体界面|agent (?:界面|对话产品)|agent (?:sdk )?产品|agent client protocol|ai 聊天界面|ai 界面组件库|ai 原生界面|面向 ai 界面的 (?:react|vue)|mcp apps|interfaces? for ai agents|agent (?:interface|ui)/.test(text)
  if (!support && !purpose)return 0
  if (!explicit && !(support>=2 && /agent|智能体|ai\s*界面/.test(text)))return 0
  const dedicated=/(?:专为|面向|专给|给|专做|针对).{0,34}(?:agent (?:对话|sdk|产品)|ai (?:聊天界面|原生界面)|ai.llm 应用)|agent 界面组件库/.test(text)
  return (dedicated?5:0)+(purpose?10:0)+(explicit?8:2)+support*4+(/面向|专给|专为|专做|定位|for (?:ai|agents)/.test(text)?3:0)
}

function licenseKey(value) {
  const label=clean(value).replace(/\s+license$/,'')
  return licenseNames.find(([key])=>clean(key)===label)?.[0]
}

// Preserve separate offers. In particular, never transfer a licence from
// one distribution to a hosted product or an unrelated premium extension.
function verifiedOffers(unit,record,text) {
  const offers=(unit.offers||[]).map(offer=>({...offer}))
  const observed=record?.official?.checkedAt
  for (const fact of record?.facts||[]) {
    if (!observed || !fact.sourceUrl || !fact.quote || !/^https:\/\//i.test(fact.sourceUrl))continue
    if(!/^(?:license|opennessAndScope)$/.test(fact.field))continue
    const label=licenseNames.find(([,pattern])=>pattern.test(fact.quote) && pattern.test(fact.value||''))?.[0]
    if(!label)continue
    const all=fullSource.test(fact.quote) && /no (?:pro tier|paywall)|全量|完全/.test(clean(fact.quote+' '+fact.value))
    const confirmed=record.facets?.access||[]
    const source=all && confirmed.includes('open-source')
    offers.push({id:unit.id+'/'+fact.field,verified:true,checkedAt:observed,
      license:label,licenseUrl:fact.sourceUrl,evidenceUrls:[fact.sourceUrl],
      access:confirmed.includes('free')?'free':'unknown', sourceAvailable:source,sourceUrl:source?fact.sourceUrl:null,
      sourceCost:source&&confirmed.includes('free')?'free':'unknown',openSource:source,complete:source})
  }
  const partial=mixed.test(text.replace(/no pro tier|no paywall|无付费墙|零付费墙|无 pro 分级/g,'')) ||
    record?.facets?.access?.includes('freemium') || unit.tags?.includes('freemium')
  return {offers,partial:Boolean(partial)}
}

export function projectLibrary(unit,record,review) {
  if (unit.kind!=='curated-site')return null
  const body=clean([unit.descriptionZh,unit.descriptionEn].join(' '))
  if(!uiLibrary(unit,clean([unit.nameZh,unit.nameEn,body].join(' '))))return null
  const {offers,partial}=verifiedOffers(unit,record,body)
  const features=roleTerms.filter(([key,re])=>re.test(body) || review?.features?.includes(key)).map(([key])=>key)
  const platformText=body+' '+clean((unit.tags||[]).join(' '))
  const platformsUsed=platforms.filter(([,re])=>re.test(platformText)).map(([key])=>key)
  const style=new Set(review?.observations||[])
  if (style.has('sans-heading') && style.has('white-space') && (style.has('rounded-controls') || style.has('modular-layout'))) style.add('modern')
  if (style.has('white-space') && style.has('limited-palette')) style.add('minimal')
  const {id,nameZh,nameEn,source,sourceUrl,previewUrl,previewKind,componentType,tags,descriptionZh,descriptionEn,kind}=unit
  const topics=domains.filter(([,re])=>re.test(body+' '+clean(unit.nameZh+' '+unit.nameEn))).map(([key])=>key)
  return {score:agentScore(body),partial,platforms:platformsUsed,features,topics,style:[...style],motifs:review?.motifs||[],
    card:{id,kind,channel:'curation',scope:'curation',nameZh,nameEn,source,sourceUrl,previewUrl,previewKind,componentType,
      tags:tags||[],descriptionZh,descriptionEn,offers,detailUrl:'#/site/'+encodeURIComponent(id.replace(/^site--/,''))}}
}

// Cards can show a short license identifier. Keep the proof and its scope
// intact but do not present a qualified explanation as a blanket license.
function cardOffer(offer) {
  const label = typeof offer.license === 'string' && offer.license.trim()
  if (!label || (label.length <= 32 && !/^(?:unknown|n\/a|none|未核实|未知)$/iu.test(label))) return offer
  const {license,...fields} = offer
  return {...fields,licenseNote:license}
}

export function libraryHits(plan,items,{aliases={},tones}={}) {
  const hits=[]
  const matches=subjectScores(plan.subjects,items,aliases)
  for (const [i,row] of items.entries()) {
    const unit=row.card
    if (plan.agents && !row.score)continue
    const repo=/^https?:\/\/(?:www\.)?(?:github\.com|gitlab\.com)\//i.test(unit.sourceUrl)
    if ((plan.website && !plan.repository && repo) || (plan.repository && !repo))continue
    const styles=row.style.some(k=>/^(?:dark|light)-canvas$/.test(k))?row.style:row.style.concat(tones?.get(unit.id)||[])
    if(!satisfies(row.topics,plan.domains)||!satisfies(row.platforms,plan.frameworks)||!satisfies(styles,plan.styles)||!satisfies(row.features,plan.features))continue
    if (plan.details.some(({noun,exclude})=>row.motifs.some(m=>clean(m)===noun)===exclude))continue
    const relevant=unit.offers.filter(offer=>{
      if (!offerMatches(plan.needs,offer))return false
      if (plan.complete && offer.complete!==true)return false
      const license=licenseKey(offer.license)
      if (plan.licenses.no.length && !license)return false
      return satisfies([license],plan.licenses)
    })
    const strict=plan.complete||plan.licenses.yes.length||plan.licenses.no.length||Object.values(plan.needs).some(Boolean)
    if (strict && (!relevant.length || (row.partial && !plan.core && (plan.complete||plan.licenses.yes.length))))continue
    const contemporary=plan.styles.yes.includes('modern')
      ? row.style.filter(t=>['modular-layout','limited-palette','rounded-controls','chat-preview','gradient'].includes(t)).length*4 : 0
    const fit=matches?.[i]??0
    if(fit<0)continue
    const preferences=[[styles,plan.styles],[row.features,plan.features],[row.platforms,plan.frameworks],[row.topics,plan.domains]]
      .reduce((acc,[values,facets])=>acc+facets.prefer.filter(k=>values.includes(k)).length,0)
    const score=(plan.agents?row.score:0)+(repo?0:3)+contemporary+fit+preferences*9
    hits.push({score,card:{...unit,offers:(strict?relevant:unit.offers).map(cardOffer)}})
  }
  hits.sort((a,b)=>b.score-a.score)
  return hits.map(hit=>hit.card)
}
