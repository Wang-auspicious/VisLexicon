import {facets,conditions} from './search-clauses.js'
import {frameworks,traits} from './catalog-terms.js'

export const licence=/\b(?:mit|apache(?:[ .-]?2(?:[ .]0)?)?|isc|bsd(?:[ -][23](?:[ -]clause)?)?|(?:a?gpl|lgpl)[ -]?v?[23](?:[ .]0)?|mpl[ -]?2(?:[ .]0)?|unlicense|cc0)\b/i
const canonicalLicense=s=>String(s||'').toLowerCase().replace(/\s+license$/,'').replace(/[^a-z0-9]/g,'')
  .replace(/^(apache|mpl|gpl|lgpl|agpl)v?([23])0?$/,'$1$2').replace(/clause$/,'')
const licenses=s=>[...String(s||'').matchAll(new RegExp(licence,'gi'))].map(m=>canonicalLicense(m[0]))
function validName(fact,requested) {
  return fact===requested || requested==='apache' && fact==='apache2' ||
    requested==='bsd' && /^(bsd2|bsd3)$/.test(fact)
}
export function permission(meta,plan){
  const req=plan.needs||{}
  const mask=(req.free?1:0)|(req.source?2:0)|(req.openSource?4:0)|(req.commercial?8:0)|(req.allowPaidSource?16:0)
  const text=plan.requirementText||plan.positive||''
  const names=[...new Set(text.match(new RegExp(licence,'gi'))||[])]
  const named=names.map(value=>[canonicalLicense(value),new RegExp('\\b'+value.replaceAll('.','\\.')+'\\b','i')])
  const clauses=named.length?facets(text,named).clauses:[]
  const exclude=licenses(plan.excluded)
  if(!clauses.length&&!exclude.length&&!(mask&15))return null
  return meta.rights.map(list=>list.some(([proof,name,subject])=>{
    if(!(proof&(1<<mask))||req.offerSubject&&subject!==req.offerSubject)return false
    const actual=canonicalLicense(name)
    if(exclude.length&&(!actual||exclude.some(k=>validName(actual,k))))return false
    return clauses.every(group=>group.some(k=>validName(actual,k)))
  }))
}

const tech=[
  ['react-native',/\breact\s*native\b/],['react',/\breact(?:js|\s+js)?\b(?!\s*native\b)/],
  ['vue',/\bvue(?:\s*js|\s*[23])?\b/],['svelte',/\bsvelte(?:kit)?\b/],['angular',/\bangular(?:js)?\b/],
  ['preact',/\bpreact\b/],['solid',/\bsolid\s*js\b/],['astro',/\bastro\b/],
  ['html',/纯\s*(?:css|html)|原生\s*html|pure\s+(?:html|css)/],
]
const appearances=[
  ['dark',/暗色|深色|黑底|黑色背景|暗黑|深底|暗底|\bdark\b/],
  ['light',/浅色|亮色|白底|白色背景|亮底|浅底|\blight (?:mode|theme|background)\b/],
  ['minimal',/简洁|极简|留白|简约|\bminimal(?:ist)?\b/],
  ['monochrome',/无彩色|黑白|单色|灰阶|\bmonochrom\w*\b/],
  ['colorful',/彩色|多彩|缤纷|撞色|\bcolorful\b/],
  ['glass',/玻璃|通透|磨砂|\bglass\w*\b/],['gradient',/渐变|\bgradient\b/],
  ['responsive',/响应式|自适应|适配手机|\bresponsive\b/],
  ['red',/(?<!橙)红色|红底|红为主|\bred\b/],['orange',/橙色|橘色|橙底|\borange\b/],
  ['yellow',/黄色|黄底|\byellow\b/],['green',/绿色|绿底|墨绿|\bgreen\b/],
  ['cyan',/青色|蓝绿|青绿|\bcyan\b/],['blue',/蓝色|蓝底|蓝为主|天蓝|海蓝|\bblue\b/],
  ['purple',/紫色|紫底|紫罗兰|\bpurple\b/],['pink',/粉色|粉红|粉底色|\bpink\b/],
]
function matches(list,text){
  return list.filter(([,re])=>re.test(text)).map(([key])=>key)
}
const bits=keys=>keys.reduce((v,k)=>v|traits[k],0)
const platformBits=keys=>keys.reduce((v,k)=>v|(1<<frameworks.indexOf(k)),0)
// All structural predicates use the compact columns. Only appearance,
// media presentation, or repository requests require the other attributes.
export function needsAppearance(raw){
  const plan=raw.constraints||raw
  const text=[plan.requirementText||plan.positive,plan.excluded].join(' ')
  return appearances.some(([,rule])=>rule.test(text))||
    ['curation','ppt','graphics'].includes(plan.channel)
}

export function catalogFilter(index,meta,raw,filters={}){
  const plan=raw.constraints||raw
  const {excluded='',channel,theme}=plan
  const positive=plan.requirementText||plan.positive||''
  const [lo,hi]=index.ranges[channel]||[0,index.size]
  const [a,b]=index.ranges.components||[0,0]
  const [sl,sh]=index.ranges.curation||[0,0]
  const permitted=permission(meta,plan)
  const scoped=Array.isArray(filters.allowedIds)?new Set(filters.allowedIds):null
  const allowed=scoped?meta.sites?.map(id=>scoped.has(id)):null
  const prefs=bits(matches(appearances,positive))
  let all=0,forbid=bits(matches(appearances,excluded))
  const strict=facets(positive,appearances).strict.map(bits)
  const preferred=facets(positive,tech)
  const platform=platformBits([...preferred.yes,...preferred.prefer])
  const hard=preferred.clauses.map(platformBits)
  const skip=platformBits(matches(tech,excluded))
  const icons=/图标|图符|小图案|矢量标志|\b(?:icons?|glyphs?|pictogram|emoji)\b/i.test(positive)
  const iconOnly=icons && !/带|含|按钮|卡片|在.{0,6}(?:里|上|中)|选择器|导航|菜单|输入|列表|表单|\b(?:button|with|picker|menu|tab|input|card|field)s?\b/.test(positive)
  if(/不要图标|不用图标/.test(plan.text||'')||/图标|icons?\b/.test(excluded))forbid|=traits.icon
  const tunable=plan.controls?.strict||/(?:能|可|可以|支持|允许|需要|可以直接|实时|手动|在线)(?:实时|直接|在线|单独|现场)?调(?:整|节|参|大小|颜色|速度|透明度)|(?:可调|有参数|改参数|可配置)|\b(?:adjustable|configurable|tunable)\b/.test(positive)
  if(tunable&&(plan.controls?.strict||conditions(positive).some(c=>!c.optional&&/调|参数|配置|adjust|configur|tunab/.test(c.text)))&&(!channel||channel==='components'))all|=traits.adjustable
  if(channel==='ppt'){
    if(plan.resource?.motion===true)all|=traits.animated
    if(plan.resource?.motion===false)all|=traits.static
  }
  if(channel==='graphics'&&plan.resource?.beforeAfter)all|=traits.paired
  if(channel==='curation'&&/官网|网站|独立站|\bofficial (?:site|website)\b/.test(positive)&&!/\bgithub\b|仓库/.test(positive))forbid|=traits.repository
  const allow=idx=>{
    if(idx<lo||idx>=hi||permitted&&!permitted[meta.access[idx]])return false
    if(scoped&&(idx<sl||idx>=sh||!allowed?.[idx-sl]))return false
    if(filters.type&&filters.type!==meta.type[idx]||filters.source&&filters.source!==meta.source[idx]||
       filters.kind&&filters.kind!==meta.kind[idx])return false
    if(theme&&(theme==='image'?meta.kind[idx]!=='image-prompt':meta.kind[idx]!=='design-document'))return false
    const flags=meta.flags?.[idx]||0
    if(idx>=a&&idx<b){
      if(!icons&&!filters.type&&meta.type[idx]==='vector-symbol')return false
      const base=1<<(flags&15)
      if(hard.some(choice=>!(base&choice)))return false
      if(skip&base)return false
      if(iconOnly&&meta.flags&&!(flags&traits.icon)&&!filters.type)return false
    }
    return !(flags&forbid) && (flags&all)===all && strict.every(choice=>flags&choice)
  }
  return {allow,prefs,platform,icons,iconOnly,tunable,any:Boolean(permitted||platform||all||prefs||forbid||skip)}
}
