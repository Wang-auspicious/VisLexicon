import {interpret} from './search-intent.js'
import {predictEdit} from './turn-language.js'

// Presentation intent is independent of the subject and its eligibility rules.
const numerals='零一二三四五六七八九'
const number=s=>{
  if(!s)return 0
  if(/^\d+$/.test(s))return +s
  const en=['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(s)
  if(en>=0)return en
  const [a,b]=s.replace('两','二').split('十')
  return b==null ? numerals.indexOf(a) : (a?numerals.indexOf(a):1)*10+numerals.indexOf(b)
}
// Quantifiers inside the requested UI (columns, steps, digits, ...) do not
// constrain the page size. Count a request at the head or an explicit limit.
const quantity=/(?:找|来|给|推荐|需要|想挑|希望有|有没有|帮忙选|麻烦给|列|只留|最多|一共|总共|留下?|换|挑|选|看|展示|返回|补|追加|新增|再加|增加|多加|添|还要|只要|想要|想看|我要|^要|保留|前|限制|精简|缩减|凑|扩充|显示|^)(?:给我|我|出|下|要|到|成|为|上|一下|几个里面的)?\s*(\d{1,2}|[一两二三四五六七八九十]{1,3})\s*(?:个|条|款|套|项|家|张|种|例|组|份|站|(?=$))|\b(?:top|only|give me|show(?: me)?|list|return|another|add|more|just|suggest|recommend|want|need|set of|limit to)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/giu
const measure=/^(?:可见的?|不同的?)?(?:图片|照片|张图|阶段|节点|步骤|进度节点|文字|相片|页面|列|行|年|月份|分钟|元素|选项|状态|按钮|输入框|文件|颜色|数字|星星|字符|小格)/
function counts(text){
  return [...text.matchAll(quantity)].filter(m=>{
    const tail=text.slice(m.index+m[0].length).trim()
    const left=text.slice(0,m.index)
    if(/(?:不|并不|无须|别|不用|不想|不要|不必)\s*$/u.test(left))return false
    if(m[2])return !/^[- ]?(?:digits?|columns?|rows?|steps?|images?|photos?|items? per)\b/i.test(tail)
    if(/(?:点击后|单击后|按下后|界面里|里面|用来|之后|同时|弹出|中|每行|放入|一次|同时能|最多能|能够|可以|限选|多选|滑动|只能)$/u.test(left))return false
    // A leading count belongs to the requested collection when the
    // following noun modifies an explicit deliverable.
    if(!left&&/[个款套项例组家份]$/u.test(m[0])&&/(?:组件|控件|模板|布局|样例|示例|案例|网站|方案|选项|文档|清单|缩略图|入口|预览框|单元|样式)$/.test(tail)&&
        !/一起|同时|并排|同一|各自|每个|拼成|分别|组成|排成|轮流|之间/.test(tail))return true
    if(/^(?:需要|希望有|有没有)/u.test(m[0])&&
       /^(?:属于|不同的?|并排的?)?(?:数字|图像|图片|照片|文字|阶段|步骤|节点|列|行|颜色|状态|元素|字段|按键|选项|模块|用户|部门|人|销售额|月份|数据点)/u.test(tail)&&
       !/(?:样例|组件|图表|模板|方案|图片处理|效果|控件|案例|网站|作法|做法|入口|工具)(?:$|[，。,.、；;])/u.test(tail))return false
    if(measure.test(tail)&&(!/^(?:找|推荐|挑|返回|只留|只要|列|补|新增|追加|给我)/u.test(m[0])||m.index>4))return false
    if(/^(?:\d|[一二三四五六七八九十两])/.test(m[0])&&/里|同时|展示|一次|一起|组成|排成|拼成|之间|并排|输入|同一|操作|轮流|各自|放在/.test(tail))return false
    return true
  })
}
export function searchSubject(input){
  let text=String(input||'')
  for(const count of counts(text).reverse()){
    text=text.slice(0,count.index)+' '+text.slice(count.index+count[0].length)
  }
  text=text.replace(/^(?:\s*(?:请|帮忙|麻烦|帮我|给我|能不能|我想|想要|需要|推荐|挑选|来点|发点|选出|找一下|几个|一些|几套|一款|一个|一份|一组|那种|看下|多少|哪种|给|来点|搜一下|找)\s*)+/u,'').trim()
  return text||input
}

const separator=/[,;。!?；！？，、\n]+/u
const punctuation=/[\s,，。!?？！;；、.]+/gu
// Parse the operation, amount, and references independently. A command
// must consume a whole clause; any remaining subject starts a real query.
const opAmount=/(?:\d{1,2}(?![0-9a-zA-Z])|[一两二三四五六七八九十]{1,3}(?![些下点样批套波组轮共]))(?:\s*(?:个|条|款|种|套|家|份|例|项|张))?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b/iu
const verbs=[
  ['limit',/(?:只(?:给|想|要|保留|留|需要|看)|仅(?:限|要|留)|总共|一共|最多|精简|缩减|保留|留下?|减(?:少)?到|限制|换成|前(?=\d)|够了|\b(?:top|limit|keep|total|only|just|maximum)\b)/gi],
  ['replace',/(?:重新|换(?:掉|成)?|另(?:一批|一组|外的|来|换)|别的|另外的|其[他它]的?|不一样|不同|新(?:的|款|一批)|没(?:看|见|展示|出现)过|(?:不(?:要)?|别)(?:再)?(?:跟|和)?(?:.{0,8})?(?:重复|一样|相同|看过|见过|出现过)|不要(?:之前|刚才|原来)|\b(?:different|another batch|others?|alternatives?|replace|instead|new|no repeats?)\b)/gi],
  ['add',/(?:再|多|更多|还(?:有|要)|增加|继续|接着|另(?:外)?|扩(?:充|展|大)|补充?|追加|加|添|新增|\b(?:more|another|expand|broaden|additional|continue|add|going)\b)/gi],
  ['distinct',/(?:去重|不重样|不重复|\b(?:no duplicates?|without repeating)\b)/gi],
]
const commandWords=/(?:把|展示过|展示的|那批|留着|不要删|不删|\b(?:what we have|and|already seen|batch|with|we have)\b|麻烦|请|一下|还是|还有|有没有|帮忙|除了|就行|只需|多点|除了|基础上|数量|在此|原来|之前|刚才|上次|上面|这些|那些|这样|几个|一些|不同的|可以|可否|推荐|挑选|能否|能不能|能不|可不可以|展示|看看|显示|列出|列举|结果|选择|备选|候选|选项|方案|类似|相近|相关|一样|搜索|检索|范围|相同|重新|更多|继续|想要|想看|没有|这么|口味|点儿|一下|不够|少点|一点|几|帮|给|我|想|要|找|整|看|提|列|挑|选|能|来|下|等|再|先|也|上|到|成|为|在|就|一|另|批|些|这|那|款|种|项|张|份|条|套|组|家|个|轮|波|点|只|吧|呢|了|啊|吗|还|不|和|的|新|\b(?:please|give|show|find|get|see|them|their|those|these|this|ones|me|something|as|that|like|similar|can|want|you|we|would|need|could|reference|for|it|i|by|to|look|search|of|some|the|same|a|few|batch|results?|items?|suggestions?|examples?|choices?|options?|matches|recommendations?)\b)/giu

// Keep a count separate from the operation it quantifies. A clause about
// duplicates qualifies the edit and does not by itself clear an existing list.
function composeEdits(commands){
  if(!commands.length)return null
  const lastCount=commands.findLast(row=>row.n)?.n||0
  const active=commands.filter(x=>!x.amountOnly&&x.action!=='distinct')
  const swap=active.findLast(x=>x.action==='replace')
  const keep=active.findLast(x=>x.keep)
  const add=active.findLast(x=>x.action==='add')
  const chosen=keep&&add?add:swap||active.at(-1)||commands.find(x=>x.action==='distinct')||commands.at(-1)
  return {...chosen,n:lastCount}
}

function command(clause){
  if(/^(?:多(?:选|列|项|轮|个)|更多选项|一(?:个|款|套|组|些|份))$/u.test(clause))return null
  if(/^(?:其[他它余]|剩下|别的)(?:的)?(?:都|先)?(?:不要|不留|不看|不用)(?:了)?$/u.test(clause))return {action:'limit',n:0}
  const batch=/一(?:波|批|轮|组)/u.test(clause)
  const amount=clause.match(opAmount)
  const n=batch?0:Math.min(60,number(amount?.[0].replace(/\s*(?:个|条|款|种|套|家|份|例|项|张)$/u,'').toLowerCase()))
  let rest=clause.replace(opAmount,' ').replace(/^(只看|只要|保留|只保留|留下|限于|限制到|总共|只留|给我)?\s*前\s*$/u,'$1 ')
  const distinct=/(?:去重|不重样|重复|without repeating|no (?:duplicates?|repeats?))/iu.test(clause)
  const keep=/(?:留着|保留|不(?:要)?删|保持|先放着|\b(?:keep|retain|include previous)\b)/iu.test(clause)
  const actions=new Set()
  for(const [name,pattern] of verbs){
    rest=rest.replace(pattern,()=>{
      actions.add(name)
      return ' '
    })
  }
  if(rest.replace(commandWords,'').replace(punctuation,''))return null
  if(distinct&&!actions.has('add')&&!batch&&!/换|重新|replace|swap/i.test(clause))return {action:'distinct',n}
  if(actions.has('add')&&keep)return {action:'add',n,keep}
  if(actions.has('replace')||batch&&actions.has('add'))return {action:'replace',n}
  if((actions.has('limit')||keep)&&n)return {action:'limit',n,keep}
  if(actions.has('add'))return {action:'add',n}
  if(actions.has('distinct'))return {action:'distinct',n}
  return n?{action:'limit',n,amountOnly:true}:null
}

const slots=[
  /\b(?:react(?:[ -]?native)?|vue(?:\.?js|[23])?|angular|preact|solid(?:js)?|svelte|astro)\b/gi,
  /\b(?:mit|isc|apache(?:[- ]?2(?:\.0)?)?|bsd[- ]?[23]?(?:[- ]clause)?|(?:a?gpl|lgpl)[- ]?v?[23](?:\.0)?)\b/gi,
  /暗(?:色|黑)|深色|黑底|浅色|白底|亮色|明亮|\b(?:dark|light)\b/gi,
  /[红橙黄绿青蓝紫粉]色|\b(?:red|blue|orange|yellow|green|cyan|purple|pink)\b/gi,
  /横向|纵向|横版|竖版|竖向|水平|垂直|\b(?:horizontal|vertical)\b/gi,
  /静态|动态|动画|动效|\b(?:animated|static)\b/gi,
]
// A new object takes precedence over a word such as “with” or “支持”.
// Short modifiers (including a single platform or a permission) can refine.
const explicitObject=/(?:模板|动效素材|版式|图标|面板|输入框|按钮|组件库|控件库|组件|控件|官网|网站|站点|素材包|图表|幻灯片|演示文稿|生图提示词|设计规范|图鉴|术语|\b(?:components?|widgets?|cards?|buttons?|icons?|templates?|websites?|libraries|decks?|slides?|charts?|prompts?|skills?)\b)\s*[吗呢吧]?[?？。]?$/iu
const editPrefix=/^(?:仅限|仅显示|仅保留|过滤掉|加上|添加|增加|包含|add\b|remove\b|得支持|再筛|只看|只保留|只要|从中|这里面|在这些|排除|不要|别给|不想要|最好|要能|必须|带有|只留|再加上|还要|偏向|其中|限制在|支持|改用|改成|换成|换为|可以用|只用|限定|还得|去掉|取消|\b(?:only|without|with|must|exclude|prefer|instead|make (?:it|them))\b)/iu
const isCorrection=/^(?:改用|改成|换成|换为|换用|切换到|换到|instead|make (?:it|them))\s*/iu
const relax=/^(?:去掉|取消|不限|忽略|别限制|放开)\s*(?:对)?(框架|技术栈|许可|协议|颜色|配色|明暗|动效|开源|免费|商用)(?:的)?(?:限制|条件|要求|筛选)?$/u
const unlock={框架:0,技术栈:0,许可:1,协议:1,明暗:2,颜色:3,配色:3,动效:5}
function removeSlot(base,rule){
  return base.split(separator).map(s=>s.replace(rule,' ').replace(/\s+/g,' ').trim())
    .filter(s=>s&&!/^(?:(?:只看|只要|只用|必须|要|用|需要|框架|协议|优先|版本|的|风格|色系|主题|only|必须是|限定|限定为|最好是|带|支持|改用|背景|改成)\s*)+$/i.test(s))
    .join('，')
}
function refine(previous,clause){
  clause=clause.replace(/^(?:先|那就?|改为只看|现在|能不能|再帮我|请|帮我|now\s+|please\s+)/iu,'')
    .replace(/(?:的?呢|好吗|有吗|吗|吧|行吗|可以吗|就行|[?？])$/u,'').trim()
  const replaceEnglish=/\s+instead$/i.test(clause)
  if(replaceEnglish)clause='instead '+clause.replace(/\s+instead$/i,'')
  const except=/^(?:排除|不要|不想要|without\b)/i.test(clause)
  if(explicitObject.test(clause)&&!/^从中|^在这些|^这里面|^仅显示|^只保留|^排除|^过滤|^exclude\b/i.test(clause)&&
    !(except&&!/的|with\b/i.test(clause)))return null
  const remove=clause.match(relax)?.[1]
  if(remove){
    const key=unlock[remove]
    return key!=null?removeSlot(previous,slots[key]):previous.replace(remove,' ').trim()
  }
  const updated=clause.replace(isCorrection,'').trim()
  const kinds=slots.filter(re=>updated.match(re))
  const leading=editPrefix.test(clause)||
    /^(?:能|要|需要|可以|支持|用|最好)?(?:免费|有源码|源代码|开源|商用|可商用|opensource|open[- ]source|free|commercial(?: use)?)(?:可?商用|开源)?(?:\s*only|的)?$/iu.test(clause)
  const pure=updated.replace(/^(?:只要|只看|用|要|换|偏|有|选)\s*/,'')
  const short=kinds.length&&kinds.reduce((s,r)=>s.replace(r,''),pure).replace(/(?:框架|版本|协议|授权|许可|风格|主题|背景|的|一点|点|就行|吧|优先|款|only|please|\s+)/gi,'').length===0
  if(!leading&&!short)return null
  if(isCorrection.test(clause)&&!short&&!kinds.length&&!/^(?:可|能|带|有|支持|允许|不带).{1,18}的?$/u.test(updated))return null
  const replacement=short||isCorrection.test(clause)
  let base=previous
  if(replacement&&!/^(?:不|排除|别|without|exclude)/i.test(clause)){
    for(const rule of kinds)base=removeSlot(base,rule)
  }
  return base.replace(/[，, ]+$/u,'')+'，'+updated
}

// A fresh object outranks the statistical hint. Never reuse the previous
// query just because two search requests have a similar writing style.
const reference=/(?:这几|这些|那几|那些|前面|上次|上面|刚才|上一|先前|原先|原来|已有|这批|之前|现有|上一轮|(?:搜索|查到的?|给的?|匹配|推荐|备选|个|条|当前)结果|结果(?:太|有点|能|再|少|多|里)|数量|总共|一共|再来|再给|再多|另换|补充|保留(?=前|之前|现有|原来的|刚才|上次|这[些批]|[\d一二三四五六七八九])|扩充|不够|换一(?:波|组|批)|换几|\b(?:these|them|those|this list|other ones|previous|more|instead|total|keep|another|earlier|results?|matches|same|current|different ones|extra|alternatives?|already|additional|rest|shown|ones)\b)/iu
const fullRequest=/(?:做|想画|想把|想要|希望|修复|想先|用来|来一[个份套]|我需要|找个|给我找|想找|推荐|帮我|我要找|想看看|设计一个|我想把|希望有|\b(?:i(?:'m looking for| need| want)|find|looking for|how can|build|design a|search for)\b)/iu
const newSubject=/(?:组件|控件|图表|网站|站点|网页|术语|幻灯片|演示稿|提示词|演示|海报|图标|表单|输入框|按钮|工具栏|弹窗|图片处理|原图|画面|照片|图像|下拉框|模板|规范|\b(?:charts?|buttons?|components?|widgets?|slides?|sites?|icons?|fields?|prompts?|designs?|websites?|templates?|decks?|menus?|controls?|forms?|images?|dialogs?|plots?|pptx?)\b)/iu
function fresh(text,chunks,previous) {
  if(chunks.length&&explicitObject.test(chunks[0])&&
    /^(?:必须|需要|只要|我想要|想要|换成|改成|\b(?:must|need|replace)\b)/iu.test(chunks[0]))return true
  if(/^(?:排除|过滤掉?|只保留|仅(?:显示|保留|限)|添加|增加|去掉|再加上|改成|换为|限定|必须|\b(?:add|exclude|without|remove|change to|make (?:it|them))\b)/iu.test(text)&&
    (attribute.test(text)||modify.test(text)&&!explicitObject.test(text))&&!fullRequest.test(text))return false
  if(/^(?:新搜|换个话题|另找|重新搜|另外我要|new search\b)/iu.test(text))return true
  if(previous&&!text.startsWith(previous)){
    const intent=interpret(text)
    const query=interpret(previous)
    const reuses=/(?:上面|上一批|这批|这些|那几个|刚才|目前|之前|条件|筛选|搜索结果|\b(?:ones|options|results|previous|same|instead|others)\b)/iu.test(text)
    if(!reuses){
      if(intent.channel&&intent.channel!==query.channel)return true
      if(intent.family&&intent.family!==query.family &&
        (intent.variants.length||intent.terms.length>6)&&!editPrefix.test(text))return true
      if((intent.terms.length>14||chunks.length>1&&intent.terms.length>9)&&!resultReference.test(text))return true
      if(chunks.length>1&&intent.excluded&&intent.positive.trim().length>9&&!resultReference.test(text))return true
    }
  }
  if(reference.test(text))return false
  if(chunks.length>1&&chunks.some(k=>fullRequest.test(k))&&!resultReference.test(text))return true
  if(chunks.some(part=>explicitObject.test(part)&&!/^((不要|排除|别|without\b)[^的,，]{1,12})$/iu.test(part)))return true
  return newSubject.test(text)&&!(/^(?:排除|不要|不含|without|no |exclude|别)/iu.test(text)&&chunks.length===1&&text.length<13)
}
const attribute=/(?:主题|配色|色调|颜色|底色|分辨率|界面风格|布局|背景色?|线条|线宽|字体|字号|比例|细节|对比度|尺寸|亮度|宽度|格式|授权|许可|支持|框架|开源|付费|免费|商用|版权|深色|浅色|风格|动效|过渡|角度|参数|自适应|响应式|可点击|透明|无障碍|交互效果|静态|深色|浅色|移动端|桌面端|圆角|字号|导出|导入|限制|门槛|条件|\b(?:resolution|layout|license|support\w*|font|typeface|background|dimensions|format|palette|color|contrast|export|responsive|framework|accessible|accessibility|mobile|desktop|hover|theme|dark|light|wcag|style|file|height|width|alignment|size|svg|png|gif|css)\b)/iu
const modify=/(?:最好|优先|必须|需要|只要|只看|能否|还要|得有|限制|太|更|保留|调整|一点|改(?:成|为)|换成|限定|至少|不用|可以|偏|不要|仅|只用|要求|加上|\b(?:need|want|provide|instead|filter|only|with|just|export|use|allow|prefer|must|should|ensure|include|require|make)\b)/iu
const resultReference=/(?:批|一波|列表|选项|候选|数量|更多|条件不变|之[前后]|原[来有]|现有|展示的|已经|见过|看过|剩下|重复|新的|额外|另外|另[一外]|替代|不一样|还[有要]|再来|再推|保持|补[充上]|增加|再[加添]|多[来给]|最多|每页|前\s*(?:\d+|[两一二三四五六七八九十])|\b(?:total|top|maximum|items?|options?|list|count|matches|alternatives?|different|replace|switch out|swap|set|batch|ones|shortlist|else|limit|suggestions?|entries|alternatives?)\b)/iu
function predictedTurn(text){
  const {intent,strength,gap,known}=predictEdit(text)
  if(known<2)return null
  const linked=reference.test(text)||resultReference.test(text)
  if(fullRequest.test(text)&&!reference.test(text)&&!attribute.test(text)&&!/(?:最多|总共|只看|前[0-9一二三四五六七八九十])/.test(text))return null
  const facet=attribute.test(text)
  if(intent==='new'&&!linked)return null
  if(facet&&(!linked||intent==='narrow')&&(modify.test(text)||intent==='narrow'&&strength>.05)){
    if(!linked&&fullRequest.test(text))return null
    return {action:'narrow',n:0}
  }
  if(!linked&&(fullRequest.test(text)||gap<.3||strength<.16))return null
  const token=[...text.matchAll(new RegExp(opAmount,'giu'))].at(-1)?.[0]
  const amount=number(token?.replace(/\s*(?:个|条|款|种|套|家|份|例|项|张)$/u,'').toLowerCase())
  if(intent==='limit'&&(!amount||!linked&&!/(?:限|只|总共|足够|太多|前|only|just|limit|enough)/iu.test(text)))return null
  if(intent==='narrow'&&!facet&&!modify.test(text))return null
  if(!linked&&intent!=='narrow'&&intent!=='limit')return null
  if(intent==='new')return null
  return {action:intent,n:intent==='narrow'?0:Math.min(60,Math.max(0,amount))}
}


// Some requests restate the subject alongside the edit. Compare it with
// the previous request; never merge an unrelated new subject into its list.
function restated(text,previous){
  if(!previous)return null
  const prefix=text.match(/^(?:麻烦|请|帮我|能不能|please\s+)?(换(?:一|另[一]?)?(?:批|组|波|套|轮)|另(?:换|找)一批|换(?:几个|些)|刷新|重新(?:加载|显示|推荐|找)|再(?:来|给|找|补|加|推荐)(?:我|些|几个)?|多(?:给|来|找)(?:我|点)?|(?:give|show|load)(?: me)? (?:different|more|other|another set of)|refresh|reload|replace|more|another)\s*(.+)$/iu)
  const tail=!prefix&&text.match(/^(.+?)\s*(?:[,， ]\s*)?(更多|扩充|扩展|换一批|show more|more options?)$/iu)
  if(!prefix&&!tail||/^replace\s+(?:this|that|it)\s+with\b/i.test(text))return null
  const op=prefix?.[1]||tail[2],subject=(prefix?.[2]||tail[1]).trim()
  if(!subject||/^(?:如|为|成|其|用)|^(?:一样|不同|其他|别的|这些|那种|剩下|没看过|例子|一点|几个|一些)/u.test(subject))return null
  const count=counts(subject)[0]
  const n=number(count?.[1]||count?.[2])
  const content=searchSubject(subject)
  const changing=/^(?:换|刷新|重新|另|refresh|reload|replace|load different|show other|show another)/iu.test(op)
  if(changing&&content.length>=2&&newSubject.test(content))return {action:'replace',n,subject:content}
  const a=interpret(previous),b=interpret(content)
  if(a.channel&&b.channel&&a.channel!==b.channel)return null
  const important=w=>!/^(?:展示|交互|图片|设计|界面|信息|文件|页面|可视|网页|标题|文字|控件|组件|网站|图标|调整|使用|ui|web|components?|display|show|and|the|for|with|image|site)$/.test(w)
  const before=a.terms.filter(important),after=b.terms.filter(important)
  const shared=after.filter(w=>before.includes(w))
  const sameAction=b.family&&b.family===a.family
  if(content.length<2||before.length&&!sameAction&&!shared.length&&!previous.includes(content))return null
  // Changed details must be re-evaluated against the current request.
  if(after.length&&shared.length/after.length<.5&&!sameAction&&!previous.includes(content))return null
  return {action:/^(?:再|多|更多|扩|more)|\bmore\b/iu.test(op)?'add':'replace',n}
}

export function conversation(input,previous) {
  const text=String(input||'').normalize('NFKC').trim()
  const prev=previous?.contextQuery?.normalize('NFKC')
  const chunks=text.split(separator).map(s=>s.trim()).filter(Boolean)
  const cmds=[],parts=[]
  for(const chunk of chunks){
    const op=/^(?:不要|不想|不用|不需要|不用再|别|无需|无须|no more|don['’]t)\s*(?:再|多|增加|加|补|扩|more)/iu.test(chunk)?null:command(chunk)
    if(op)cmds.push(op)
    else parts.push(chunk)
  }
  if(cmds.some(row=>row.action==='limit'))for(let k=parts.length-1;k>=0;k--)
    if(/^(?:别这么多|不要那么多|少点|少一点|少一些|fewer|less)$/iu.test(parts[k]))parts.splice(k,1)
  let subject=cmds.length?(parts.join('，')||prev||text):text
  let last=composeEdits(cmds)
  if(!last&&prev&&text.startsWith(prev)&&text.length>prev.length){
    const tail=command(text.slice(prev.length).replace(/^[,; ]+/,''))
    if(tail){last=tail;subject=prev}
  }
  if(!last){
    const suffix=text.match(/(?:扩充(?:一下)?|多给点|再来一些|再多给几个|再补(?:充)?[一二两三四五六七八九十\d]+[个款条项]|show more)$/iu)
    if(suffix?.index){last=command(suffix[0]);if(last)subject=text.slice(0,suffix.index).trim()}
  }
  if(!last&&prev){
    const again=restated(text,prev)
    if(again){subject=again.subject||prev;last=again}
  }
  const independent=fresh(text,chunks,prev)
  let action=last?.action||''
  if(action==='distinct')action='replace'
  if(prev&&!independent&&parts.length&&!text.startsWith(prev)&&!(last&&(subject===prev||last.subject))){
    const guessed=predictedTurn(text)
    const narrowed=refine(prev,parts.join('，'))
    const changesItems=guessed&&guessed.action!=='narrow'
    // Polite introductions or comments split by punctuation are not new
    // search objects. Keep a real refinement, including an explicit removal.
    const target=parts.join(' ')
    const preserves=/(?:保留|留着|不删|保持|先放着|继续保有|\b(?:keep|retain|include previous)\b)/iu.test(text)
    const more=/(?:另外|增加|再|补|追加|添|\b(?:add|extra|additional|more)\b)/iu.test(text)
    if(preserves&&more&&action!=='limit'){
      action='add'
      subject=prev
    }else if(narrowed&&(!changesItems||attribute.test(target)||relax.test(target))){
      subject=narrowed
      action||='narrow'
    }else if(changesItems||action&&!attribute.test(target)&&(resultReference.test(text)||reference.test(text))){
      if(!last)last=guessed
      action=last.action
      subject=prev
    }else if(guessed?.action==='narrow'){
      action||='narrow'
      subject=prev+'，'+target
    }
  }
  const same=Boolean(prev&&prev===subject.normalize('NFKC'))
  const shown=same?previous.shown||0:0
  const match=counts(subject).at(-1)
  const lead=subject.match(/^(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?![a-z]*(?:steps?|images?|digits?|days?|columns?|rows?|px|minutes?|photos?|stars?|points?|hours?)\b)(?=[a-z])/iu)
  const plural=subject.match(/^(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?=[a-z][^,.]{1,44}\b(?:elements|components|widgets|sites|templates|slides|layouts|designs|entries|views|controls|icons|cards|boxes|sets)\b)/iu)
  const amount=number((match?.[1]||match?.[2]||lead?.[1]||plural?.[1])?.toLowerCase())
  const n=last?.n||cmds.find(c=>c.n)?.n||0
  let desired=amount?Math.min(60,amount):null
  if(action==='add')desired=Math.min(120,(same?shown:(desired||0))+(n||6))
  if(action==='replace')desired=n||Math.max(3,Math.min(12,shown||6))
  if(action==='limit')desired=n||desired
  if(action==='narrow')desired=previous?.meta?.desiredCount||desired
  return {subject,action,same,shown,desired,independent:independent&&!action,expand:action==='add'||action==='replace'}
}

export function requestedCount(query) {
  return conversation(query).desired
}
