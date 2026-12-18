import {parameterRequest} from './catalog-parameters.js'
import {resourceIntent} from './resource-query.js'
import {planSearch} from './search-relevance-spoken.js'
import {libraryRequest} from './site-library-search.js'
import {searchSubject} from './search-conversation.js'

// Explicit media describe what to return. A context such as "on my website"
// or "a chart in a slide" is not a request to leave the selected channel.
const component=/组件(?!库|集|站|网站|规范|设计规范|文档|套件|注册表)|控件|交互部件|可嵌入|网页里用|复制到项目|\b(?:widget|component)s?\b(?!\s+(?:librar|site|kit|registry))/
const toolkit=/组件(?:库|套件|集|站|文档|注册表)|控件库|工具包|界面库|\b(?:ui |component )?(?:toolkits?|libraries|library|ui kits?)\b/
const website=/网站|站点|官网|文档站|作品集网站|参考站|网页案例|\bwebsites?\b|\b(?:portfolio|landing|web) (?:site|page)s?\b/
const embedding=/网站(?:的|里|中|上|要|加|放|用|做|顶部|底部|首页)|网页(?:中|上|里|加|放|用)|(?:我|自己|自家)的网站|(?:on|for|into) (?:a|my|our) (?:website|site)/
const terminology=/叫什么|叫啥|什么名字|什么手法|如何称呼|怎么称呼|什么术语|术语|图鉴|专业名称|效果名|what(?:'s| is) (?:the (?:term|name)|this called)|\bglossary\b/
const media=[
  ['design',/设计文档|设计规范|设计技能|设计规则|设计令牌|\b(?:design|skill) md\b|\bdesign tokens?\b|\bskills?\b/],
  ['image',/生图|图生图|文生图|咒语|出图|绘图提示|提示词|生成图片|图片生成|\b(?:image|art) prompts?\b/],
  ['ppt',/公开汇报|做汇报|演示(?:文稿|稿|页|时|汇报)|幻灯|投影片|答辩|简报|课件|汇报时|汇报页|\b(?:pptx?|keynote|powerpoint|presentations?|slide deck)\b/],
  ['graphics',/修图|图片处理|图像处理|照片处理|调色|抠图|磨皮|\b(?:ps[dt]?|photoshop|image editing|photo editing|after effects)\b/],
  ['science',/图表|科学绘图|数据可视化|科研绘图|统计图|\b(?:charts?|statistical plot|data visualization)\b/],
]
const asChannel=key=>['design','image'].includes(key)?'skills':key
function medium(text){
  const independent=website.test(text)&&!embedding.test(text)
  const object=component.test(text)||/(?:图标|图符|\b(?:icons?|glyphs?)\b).{0,24}(?:线宽|描边|字重|大小|尺寸|[sS]troke|size|weight)/.test(text)
  const requestsDocs=/(?:文档|官网|教程|站点|站库|网站|\b(?:docs?|documentation|websites?)\b)/.test(text)
  if(terminology.test(text)){
    // A request for the name of a specific product or medium can still
    // seek the product. Explicit taxonomy questions take precedence.
    if(/术语|图鉴|专业名称|叫什么手法|什么手法|\b(?:glossary|term)\b/i.test(text))return 'atlas'
    if(object||/图标|图符|\bicons?\b/.test(text))return 'components'
    if(independent)return 'curation'
    const type=media.find(([,rule])=>rule.test(text))?.[0]
    if(type)return type
    return 'atlas'
  }
  if(!object&&conventions.test(text)&&!/(?:设计规范|指导文档|技能|文件|案例库|\.md|\bskill\b)/i.test(text))return 'atlas'
  if(requestsDocs&&!embedding.test(text)&&!object&&!media[0][1].test(text)&&!media[1][1].test(text)&&!media[4][1].test(text))return 'curation'
  if(!object&&/(?:[a-z0-9]+的)?(?:规范文档|应用规范|规范文件|设计系统文档|设计类技能)|(?:设计|系统|界面|仪表板|仪表盘|软件|应用).{0,14}规范$/.test(text)&&!terminology.test(text))return 'design'
  if(toolkit.test(text)&&!object && !/设计规范|技能|\bskill\b/.test(text))return 'curation'
  if(object&&!/给.{0,12}组件.{0,4}(?:设计|生成|画).{0,6}(?:提示词|规范)|组件的设计规范/.test(text)&&
    !(independent&&/(?:组件库|有.{0,24}组件的(?:网站|站点)|组件.{0,4}官网)/.test(text)))return 'components'
  if(independent&&media[4][1].test(text)&&!/(?:图表|可视化).{0,8}(?:网站|官网|网页案例)/.test(text))return 'science'
  if(independent&&!/设计规范|设计文档|\b(?:design|skill) md\b|生图|提示词/.test(text))return 'curation'
  return media.find(([,re])=>re.test(text))?.[0]||''
}


// A physical operation plus a target is a stronger clue than contextual
// words such as "photo" or "article". The same detector drives both entry points.
const directAction=/(?:鼠标|光标|手指|键盘|方向键|滚轮|右键|双击|点击|长按|点一下|单击|悬停|手势|滑动|拖动|拖拽|粘贴|触摸|拉出|滚动|滚到|表头固定|按住|点选|选取|点开|框选|勾选|加减|回车|按下|同时选|多选|下拉|小按钮|键入|打几个字|\b(?:drag|hover|drop|click|paste|press|swipe|tap|interactive|copy|upload|multiselect|reorder|combobox)\b)/i
const conventions=/(?:工程规范|无障碍|语义角色|设计原则|对比度|容器宽度|响应式规则|屏幕阅读器|暗色模式下|字重和字号|色彩空间|减少动态|间距标准|触控热区|状态播报|\b(?:wcag|aria|contrast ratio|typography scale)\b)/i
const interaction=/(?:鼠标|光标|手指|键盘|方向键|按键|滚轮|点按|回车|点击|点一下|按下|点开|长按|收起|选中|勾选|选一|多选|下拉|弹出|悬停|划动|滑动|拖动|拖拽|粘贴|滑块|按钮|输入框|编辑器|工具栏|对话框|提示框|导航栏|选择器|时间轴|进度条|调节|能调(?!用)|可调(?!用)|调色盘|滑条|滚动条|切换|用来输入|小红点|\b(?:buttons?|inputs?|dialogs?|select|modal|picker|navigation|nav|drag|drop|hover|click|paste|checkbox|toolbar|slider|toggle|switch|field|logout|login|tabs?|toast|dropdown|popover|tooltip|toggle|accordion|badge|calendar)\b)/i

export function catalogPlan(raw,scope='all',theme='',libraries=true){
  const query=searchSubject(raw.normalize('NFKC'))
  const library=libraries&&libraryRequest(query,scope)
  if(library&&!theme)return {library,channel:'curation',subject:'siteLibraries',needs:library.needs,negative:[],terms:[]}
  const parsed=planSearch(query,scope)
  const resource=resourceIntent(query)
  const explicit=medium(parsed.positive)
  const directMedium=explicit==='curation'?website.test(parsed.positive)||toolkit.test(parsed.positive):Boolean(explicit)
  const described=directAction.test(parsed.positive)||parsed.variants.length>0
  const action=described||interaction.test(parsed.positive)
  const intention=resource.preferred.length===1?resource.preferred[0]:''
  const topic=parsed.wanted?.[0]
  const indirect=topic&&!topic[1].test(parsed.positive)
  const interactive=action||indirect
  const otherMedium=intention&&!described&&!/输入框|选择器|按钮|表单|下拉|控件/.test(parsed.positive)
  const object=explicit||(!described&&conventions.test(parsed.positive)&&!otherMedium?'atlas':
    interactive&&!resource.style&&!otherMedium?'components':'')
  const channel=scope==='all'?asChannel(object):scope
  const subject=theme||(['image','design'].includes(explicit)&&channel==='skills'?explicit:'')
  const preference=parsed.channel||(!parsed.family&&resource.preferred.length===1?asChannel(resource.preferred[0]):'')
  const controls=parameterRequest({...parsed,channel})
  const base={...parsed,raw,scope,requirementText:parsed.positive,resource,channel,theme:subject,preference,interactive,explicit,directMedium,catalog:true,controls}
  if(controls?.strict&&controls.items.length&&channel==='components'){
    const target=planSearch(controls.subject,'components')
    return {...base,positive:target.positive,wanted:target.wanted,variants:target.variants,family:target.family,subject:target.subject}
  }
  return base
}

// Weights trained on released descriptions are a prior only. Evidence on
// individual cards always decides the order within a channel.
export function routingWeights(query,model){
  if(!model?.weights)return {}
  const keys=new Set()
  for(const word of query.match(/[a-z0-9][a-z0-9#+]{1,32}|[\p{Script=Han}]+/gu)||[]){
    if(/^[a-z0-9]/.test(word)){keys.add(word);continue}
    for(let i=1;i<word.length;i++){
      keys.add(word.slice(i-1,i+1))
      if(i>1)keys.add(word.slice(i-2,i+1))
    }
  }
  const total=new Float32Array(model.names.length)
  let n=0
  for(const key of keys){
    if(!Object.hasOwn(model.weights,key))continue
    n++
    const values=model.weights[key]
    for(let i=0;i<values.length;i+=2)total[values[i]]+=values[i+1]
  }
  return Object.fromEntries(model.names.map((key,i)=>[key,Math.tanh(total[i]/(Math.sqrt(n+1)*18))]))
}
