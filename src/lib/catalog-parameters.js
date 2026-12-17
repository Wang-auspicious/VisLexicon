import {conditions} from './search-clauses.js'
import {identity} from './catalog-terms.js'

const tune=/(?:调节|调整|调控|调(?!(?:用|试|研|色|度))|修改|更改|改变|自定义|控制|设定|设置|配置|改动|改|有参数|带参数|[有含]可调参数|\b(?:configure|customi[zs]e|tune|set|change|adjust(?:able)?|configurable|tunable|exposes?|supports?)\b)/giu
const parameter=/(?:参数|属性|变量|参数面板|\b(?:props?|attribute|parameters?|configurable|tunable|adjustable|customi[zs]able)\b)/iu
const flexible=/最好|优先|如果有|尽量|可以没有|不强求|偏好|不限|prefer(?:ably)?|ideally/i
const direct=/(?:可以|可|能|支持|允许|能够|需要|要|必须|实时|随时|在线|手动|单独)(?:直接|实时|在线|手动|单独)?(?:自定义|设置|改(?!成|为)|调整|调节|调参|调速|更改|修改|配置|调[^用途色研试度])|(?:\b(?:tunable|adjustable|configurable|customi[zs]able|customi[zs]e|adjust)\b)|参数(?:可调|可改)|明确.*?参数/iu
const alternatives=[
  ['size','尺寸','大小'],['stroke','strokeWidth','线宽','线条粗细','描边宽度','描边粗细','笔画粗细'],['weight','fontWeight','字重','粗体','字体粗细'],['粗细','stroke','strokeWidth','weight'],['opacity','透明度','不透明度'],['speed','播放速度','移动速度','动画速度','快慢','调速'],
  ['duration','动画时长','持续时间'],['radius','圆角','圆角大小','圆角半径'],
  ['intensity','强度','力度'],['blur','模糊','模糊度','模糊程度'],
  ['orientation','direction','方向','朝向'],['color','颜色','色彩'],
  ['label','text','文案','标签文案'],['gap','spacing','间距','间隔'],
  ['variant','appearance','style','样式','外观','变体'],
  ['helperText','helpText','message','placeholder','提示文案','提示文字','提示消息','提示语'],
  ['caption','description','说明文字','说明文案','描述','副文案'],
  ['tone','theme','colorScheme','主题','主题色','色系'],['background','backgroundColor','bgColor','背景','背景色'],
  ['lineHeight','行高'],['spacing','letterSpacing','字距'],['padding','内边距'],['margin','外边距'],
  ['count','amount','数量','个数'],['borderWidth','边框宽度','边框粗细'],['interval','间隔时间','时间间隔'],
].map(parts=>parts.map(identity))
function options(label,table){
  const key=identity(label)
  if(!key)return []
  const resolve=value=>{
    const group=alternatives.find(items=>items.includes(value))||[value]
    return [...new Set(group.flatMap(k=>Object.hasOwn(table,k)?table[k]:[]))]
  }
  const direct=resolve(key)
  if(direct.length)return direct
  // Descriptors can appear next to a real control name. Strip a boolean
  // suffix or a field context only when the remaining name is declared.
  const base=key.replace(/(?:状态|开关|选项|数值|大小值|程度|数目|属性|参数|的值|是否显示)$/u,'')
  if(base!==key&&resolve(base).length)return resolve(base)
  // A control can be qualified by its owner. Only strip conventional
  // modifiers of a known field, never guess an unknown literal prop.
  if(!/\p{Script=Han}/u.test(key))return []
  const field=key.replace(/^(?:图标|图形|卡片|按钮|内容|文字|线条|图像|图片|元素|文本|字体|轮播|页面|控件|背景|窗口|动画|目标|主体|描边|表格|状态|默认|子项|整体|外观|每个|各项|全局|最初|初始|组件|自定义的?)/u,'')
  return field!==key?resolve(field):[]
}
const joiners=/\s*(、|以及|并且|而且|且|或者|或|和|与|还有|\b(?:and|or)\b|\/)\s*/iu
const parameters=/[\x60“「"]([a-z][a-z0-9 _-]{1,44})[\x60”」"]/giu
const editTail=/(?:都|也)?(?:可以|能|可|允许|支持|需要|必须|实时|手动|在线|单独|提供|具有|带有|带|能否|要|想|任意|直接|分别|自由|单独|实时|手动|单独)+$/u
const placeholder=/^(?:有没有|没有|可以吗|可否|多少|怎样|方式|设置|能够|需要|支持|单独|明确|参数|属性|变量|组件|控件|这个|那种|这个组件|一些|props?|parameters?)$/i
function splitParameters(value,items){
  let either=false
  for(const piece of value.split(joiners)){
    if(joiners.test(piece)){either=/或|\bor\b|\//i.test(piece);continue}
    const key=piece.trim().replace(/^(?:可调|这里的|按钮的|参数|属性|样式的|自定义|调整|[:：\s]+|(?:the|its)\s+)/iu,'')
      .replace(/(?:等(?:多个|多项|数个|[一二三四五六七八九十\d]+\s*项)?|参数|属性|就行|即可|都可以|可以|是否|可调节|可调|可编辑|\b(?:props?|parameters?)\b).*$/iu,'').trim()
    if(!placeholder.test(key)&&key.length>=2&&key.length<=48)items.push({key,either})
  }
}
function separate(text){
  const subjects=[],items=[]
  for(const segment of text.split(/[,，;；。!\n]|(?:、|并且|而且|和|与|及)(?=切换|改变|设置|上传|导入|选择|输入|点击|拖动|显示|支持|提供)|(?:并且?|同时|而且)(?=支持|具备|需要|带|提供|有|能|包含|可以)/)){
    const quoted=[...segment.matchAll(parameters)]
    if(parameter.test(segment))for(const [match,key]of quoted)items.push({key,exact:true,either:/(?:或者?|\bor|\/)\s*$/iu.test(segment.slice(0,segment.indexOf(match)))})
    const matches=[...segment.matchAll(tune)]
    const match=matches.at(-1)
    if(!match){
      if(/^(?:切换|选择|支持切换|switch|toggle|choose)\s*/iu.test(segment)&&
        /粗体|细体|常规体|加粗|字重|\b(?:bold|regular|weight)\b/iu.test(segment))items.push({key:'字重'})
      else subjects.push(segment)
      continue
    }
    const left=segment.slice(0,match.index).trim()
    const after=segment.slice(match.index+match[0].length).replace(/^(?:整|节|一下|一调|到|这个|它的|的是|参数|属性|面板|[:：\s]+)+/iu,'')
    const front=left.replace(editTail,'').trim()
    const before=after.startsWith('的')||!after||/^(?:参数|属性|props?)$/i.test(after)
    if(before){
      const parts=front.split(/的|[:,：;]\s*|\bwith\b|\bhas\b/iu)
      const field=parts.pop().replace(/^.*?(?:想要|我需要|带有|带|有|支持|调整|调节|设置|控件|组件)/u,'').replace(/(?:都|也)$/,'')
      splitParameters(field,items)
      const kept=front.slice(0,front.lastIndexOf(field)).replace(/(?:都|的|带有|带|有|我需要|我想要)$/,'')
      subjects.push(kept,after.replace(/^的/,''))
    }else if(quoted.length&&parameter.test(segment)){
      subjects.push(front)
    }else{
      const [field,...rest]=after.split('的')
      splitParameters(field,items)
      const words=field.match(/^[a-z][a-z0-9]*(?:\s+[a-z0-9]+)+/i)?.[0]
      const tail=words&&!joiners.test(words)?words.split(' ').slice(1).join(' '):''
      subjects.push(front,tail,rest.join('的'))
    }
  }
  return {items:items.slice(0,8),subject:subjects.filter(Boolean).join(' ').trim()}
}

export function parameterRequest(plan){
  if(plan.channel&&plan.channel!=='components')return null
  const text=plan.positive||''
  if(!direct.test(text)&&!parameter.test(text)&&!/控制|可以调|可调|能调|调节/u.test(text))return null
  const items=[],subjects=[]
  let strict=false,requested=false
  for(const {text:part,optional} of conditions(text)){
    const explicit=direct.test(part)||/带有?[^的，,]{1,14}控制(?:的|键|参数)|可调参数|参数可调|调节.{1,24}属性|[a-z\p{Script=Han}](?:都|也)?可(?:以)?调(?:的|节|$)/iu.test(part)
    if(!explicit&&!parameter.test(part)){subjects.push(part);continue}
    const parsed=separate(part)
    // User interactions can also be verbs of adjustment. Describing an
    // endpoint, position or quantity is not a request for a named prop.
    if(parsed.items.some(k=>/^(?:[两一三四五六七八九十]|\d+)(?:头|端|侧|个|边|点|段|次|项|行|列|种|档)|^(?:至|到|为|成)\d/u.test(k.key))){
      subjects.push(part)
      continue
    }
    const required=(explicit||parsed.items.some(item=>item.exact))&&!optional&&!flexible.test(part)
    requested=true
    if(required)strict=true
    for(const item of parsed.items)items.push({...item,required})
    if(parsed.subject)subjects.push(parsed.subject)
  }
  if(!requested)return null
  return {items:items.slice(0,10),subject:subjects.join(' '),strict}
}
export function matchParameters(request,table){
  if(!request||!table)return null
  const nameMap=table.aliases
  const constraints=[],preferences=[]
  for(const {key,exact,either,required} of request.items){
    const label=identity(key)
    let fields=exact?Object.hasOwn(nameMap,label)?nameMap[label].filter(i=>identity(table.keys[i])===label):[]:options(label,nameMap)
    if(!fields.length&&!exact&&/^[a-z0-9 ]+$/i.test(key)){
      const words=key.split(' ')
      while(!fields.length&&words.length>1){
        words.pop()
        fields=options(words.join(' '),nameMap)
      }
    }
    const groups=(required??request.strict)?constraints:preferences
    if(!either||!groups.length)groups.push(new Set())
    for(const field of fields)for(const i of table.lists[field])groups.at(-1).add(i)
  }
  if(!constraints.length&&!preferences.length)return null
  return {
    required:constraints.length>0,
    meets:i=>constraints.every(list=>list.has(i)),
    prefers:i=>preferences.length>0&&preferences.every(list=>list.has(i)),
  }
}
