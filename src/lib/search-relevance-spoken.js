import { actionVariants } from './search-interactions.js'
import { interpret, families, normalizeText, matchesFamily } from './search-intent.js'
import { queryRequirements } from './discovery-scopes.js'

function permitted(proof,needs) {
  const bits=(needs.free?1:0)|(needs.source?2:0)|(needs.openSource?4:0)|(needs.commercial?8:0)|(needs.allowPaidSource?16:0)
  if (!(bits&15)) return true
  const index=needs.offerSubject==='model-service'?1:needs.offerSubject==='generated-output'?2:0
  const mask=Array.isArray(proof)?proof[index]:index?0:proof
  return Boolean(mask & (1<<bits))
}

export function asResult(row) {
  const [id,channel,nameZh,en,descriptionZh,descriptionEn,source,detailUrl,kind] = row
  // A generated container caption can name an unrelated control. When
  // it conflicts with the title, show only the recorded parameter list.
  const title=normalizeText(nameZh+' '+(en||''))
  const ambiguous=/^(?:多节点时间轴|表单输入控件|多行文本域控件|折叠与轮播容器|操作按钮|输入框控件)/.test(descriptionZh) &&
    /carousel|marquee|slider|dock|calendar|password|drop ?zone|date range|globe|image zoom/.test(title)
  const controls=descriptionZh?.match(/支持实时调节\s*([^。]+?)属性/)
  const zh=ambiguous && controls ? '可调参数 · '+controls[1].trim() : descriptionZh
  return {id,channel,nameZh,nameEn:en||nameZh,descriptionZh:zh,descriptionEn,source:{name:source},detailUrl,kind}
}

export function planSearch(query,scope='all') {
  const parsed=interpret(query,scope)
  const needs=queryRequirements(query)
  const subject=parsed.theme || (['ppt','graphics','science'].includes(parsed.channel)?parsed.channel:parsed.family)
  return {...parsed,needs,subject}
}

function cleanTitle(name) {
  return normalizeText(name).replace(/^(?:demo |example |\d+ )| (?:example|demo|preview)$/g,'')
}

const pageTurn = [/(?:书|画册|杂志|相册|纸页|书本).{0,13}(?:翻|掀)|(?:翻|掀).{0,13}(?:书|画册|杂志|相册|纸页)|page (?:turn|curl)|flip ?book/, /书脊.*翻|翻.*书页|翻书|书页翻|page (?:curl|turn)|book (?:seam|spread|flip)/]
export const language = [
  [/头发|发丝|毛发|发梢/, /发丝|毛发|发梢|头发|hair/],
  [/抠|分离主体|去背|换背景|换个背景/, /抠|去背|换景|蒙版|背景替换|masking|cutout/],
  [/小提琴|violin/, /小提琴|violin/],
  [/左右两半|一分为二|一半|分开看/, /两半|分开|左右|split|半边/],
  [/时长|等多久|排队|等多长|等待/, /排队|等候|等待|wait/],
  [/快捷键|键盘|热键|cmd k/, /command|shortcut|快捷键|键盘/],
  [/吸顶|最上|表头|列名/, /表头|header/],
  [/圆环|一圈|环形|立体|旋转/, /轮播|环形|转动|旋转|orbit|3d|cover ?flow/],
  [/多张|多图|多案例|一页页|一张张|翻过去|向前翻/, /前翻|轮播|多张|翻页|多图|carousel|slides/],
  [/后一张|下一张|切换|轮流|一个个/, /carousel|slides?|切换|轮播|轮流/],
  [/左右滑|滑图|滑动|划过去/, /swipe|swiper|滑动|滑块|滑图|轮播|carousel/],
  [/竖版|竖幅|竖图/, /竖图|竖版|纵向|竖幅|portrait/],
  [/商标|标志|logo/, /logo|商标|品牌/],
  pageTurn,
]
// Feature evidence applies only within the selected object. Screen out
// negative variants without requiring prose to contain a component name.
export const signals = {
  command: [[/搜|按键|快捷键|键盘|命令|调用|热键|呼出|调出|ctrl|cmd|⌘|keyboard|command|shortcut/, /command palette|command menu|command search|命令面板|命令菜单/]],
  otp: [[/粘|贴|每个|每格|分格|一格|方格|分开|逐位|一位|数字|paste|slots|digit/, /分格验证码|焦点自动|自动跳格|auto advancing|auto focus next|paste code/]],
  rating: [[/星|star/, /star rating|rating star|星级/]],
  accordion: [[/问题|回答|答案|问答|faq/, /faq accordion|accordion faq|常见问题/]],
  resizer: [[/鼠标|拖|拉|分栏|宽窄|两栏/, /可拖拽|draggable|splitter handle|resizable panel/]],
  colorPicker: [[/调|挑|取|选择|选色|吸管|透明度|pick/, /picker|color input|取色/], [/透明|alpha|opacity/, /transparen|alpha|opacity/]],
  drawer: [[/手机|底|下边|下方|下面|从下|取消|分享/, /bottom sheet|action sheet|bottom drawer|底部|动作面板/]],
  pagination: [[/跳|输入|直达|指定/, /jump|go to|input|quick|goto/]],
  order: [[/物流|快递|发货|包裹|运输/, /deliver|track|物流|配送|运输/]],
  reorder: [[/清单|列表|任务|条目|一项/, /list|列表/]],
  reaction: [[/消息|气泡|对话|聊天|长按/, /message|bubble|chat/], [/表情|emoji/, /emoji/]],
  typingStatus: [[/消息|对方|聊天/, /chat|bubble/]],
  tour: [[/引导|高亮|压暗|分步|初次|刚进|一进/, /guided|feature|spotlight|product tour|overlay/]],
  stackedCards: [[/盖|叠|层|滚动|下滑/, /stacked cards|sticky cards|scroll stack/]],
  swipeCards: [[/左|右|喜欢|滑|划/, /swipe deck|tinder|swipeable card|swipe cards/]],
  crop: [[/脸|头像|大头照/, /avatar|face|profile/], [/图|照片/, /image|photo/]],
  completeInput: [[/补全|联想|建议/, /auto ?complete|auto ?suggest|typeahead/], [/键盘|方向键/, /keyboard|key down|key press/]],
  presence: [[/在线|离线|状态|忙碌|绿灯/, /status|presence|online/], [/绿点|圆点|小点|绿灯/, /dot|indicator/]],
  reading: [[/读|文章|阅读/, /read/]],
  selectRows: [[/多行|同时|几行|一次|批量|多选|勾/, /multi|checkbox|bulk action|selection action/]],
  formatText: [[/文字|粗体|加粗|斜体|格式|字体|文本|工具条/, /text toolbar|format|editor/]],
  fileTree: [[/文件夹|文件|目录/, /file|folder|directory/], [/拖|移动/, /drag|drop|move/]],
  marquee: [[/评价|评论|评语|口碑|好评|客户反馈|留言/, /testimonials?|reviews?|feedback/], [/竖|纵|往上|向上|往下|向下/, /vertical|upwards|downwards/]],
  masonry: [[/图|照片|相册|画廊/, /image|gallery|photo/]],
  pricing: [[/按月|按年|月付|年付|切换/, /toggle|switch|billing|monthly|yearly/]],
}
const decisive = new Set(['glass','logo','pause','auto','show','drink','magnet','project','flip','tilt'])
const penalties = /(?:^| )(?:deprecated|broken|placeholder|test only|screenshots?|unstable)(?: |$)|已废弃|占位示例/
// Project a small set of clean, concrete variants for the instant list.
// Match the same control properties as final ranking, not popular queries.
export function representativeVariants(topic, rows) {
  const patterns=[...(signals[topic] || []), ...actionVariants.filter(([key])=>key===topic)]
  if(!patterns.length)return []
  const candidates=rows.filter(row=>row[1]==='components').map(row=>{
    const title=normalizeText(row[2]+' '+row[3])
    const score=Math.max(-2,Math.min(5,row[9]/160)) - title.length/120
    return {row,title,score}
  }).filter(({title})=>!penalties.test(title) && !/\b(?:disabled|dark|unstable|snapshot|demo only|no drag)\b|禁用|失效/.test(title))
  const selected=new Set()
  for(const [,evidence] of patterns) {
    const matches=candidates.filter(({title})=>evidence.test(title))
    matches.sort((a,b)=>b.score-a.score)
    for(const entry of matches.slice(0,2))selected.add(entry.row)
  }
  return Array.from(selected)
}

export function scoreMatches(rows, plan) {
  const {positive, family, channel, theme, terms, wanted, negative, features, avoid, needs}=plan
  const cues=language.filter(([re])=>re.test(positive))
  const variants=(plan.variants || []).filter(([topic])=>topic===family)
  const preferences=(signals[family] || []).filter(([when])=>when.test(positive))
  const requireDrag = /拖|拽|丢进|扔进|扔到|松手|drag\b/.test(positive)
  const requireActive = requireDrag || /输入|选中|勾选|打分|点选|选择|可调|可编辑/.test(positive)
  const main=families.find(r=>r[0]===family)
  const selected=new Map()
  for (const row of rows) {
    const [id,group,zh,en,desc,de,source,,kind,quality,rights,translations,tags,props]=row
    if (selected.has(id) || (channel && channel!==group) || !permitted(rights,needs)) continue
    if (theme && (theme==='image' ? kind!=='image-prompt' : kind!=='design-document')) continue
    const title=cleanTitle(zh), english=cleanTitle(en), head=title+' '+english
    // A broad container classification can mention a different action.
    // Preserve the actual title, state description and declared properties.
    const description=group==='components' && !/carousel|轮播/.test(head)
      ? desc?.replace('折叠与轮播容器','') : desc
    const copy=normalizeText([description,de,props].join(' '))
    const material=normalizeText([tags,translations,source].join(' '))
    const full=head+' '+copy
    if (avoid.some(([,re])=>re.test(full)) || negative.some(s=>s.length>=2 && head.includes(s))) continue
    if (/(?:一张张切|一次一张)/.test(plan.excluded) && /carousel/.test(head)) continue
    if (/只选一天|单日|单选/.test(plan.excluded) && /\bsingle\b/.test(head)) continue
    if (/(?:图标|icons?)/.test(plan.excluded) && /icon\b|图标/.test(head)) continue
    const exact=positive===title || positive===english
    // An example explicitly disabling the requested operation is a conflict,
    // even if its title repeats the action. Preserve exact product lookups.
    if (!exact && group==='components') {
      if (requireDrag && /\b(?:(?:no|without|disable|disabled|disallow) drag(?:ging)?|drag(?:ging)? (?:false|off|disabled))\b|禁止拖|不可拖|禁用拖/.test(head)) continue
      if (requireActive && !/只读|禁用|不可用|read ?only|disabled/.test(positive) &&
          /\b(?:read ?only|disabled)\b|只读|禁用/.test(head)) continue
    }
    const witness=main?matchesFamily(main,head,copy,group):0
    if (main && !witness && !exact) continue
    if (group==='components' && family!=='icons' && /^(?:icon |tabler )| icon$/.test(title) && !exact) continue
    let score=exact ? 2000 : 0
    if (main) {
      score+=witness===2?64:32
      // A clearable text field, for example, should outrank a date input
      // whose title merely describes clearing part of a date.
      for (const [,evidence] of variants) if (evidence.test(head)) score+=56
      if (family==='input' && variants.length && !/文件|日期|日历|标签|时间|date|file|tags?/.test(positive)
          && /\b(?:date|file|tags|time|picker|masked)\b/.test(head)) score-=32
      for(const [,proof] of preferences) {
        if(proof.test(head))score+=26
        else if(proof.test(copy))score+=12
      }
      if (family==='otp' && !/字母|letters?|alphanumeric/.test(positive) && /数字|纯数|digits?|numeric/.test(positive) && /alphanumeric|letters|alphabet/.test(head)) score-=32
      if (family==='selectRows' && /几行|多行|多选|批量|同时/.test(positive) && /single|radio|no bulk|disable/.test(head)) score-=45
      if (family==='rating' && /打分|点|选|提交/.test(positive) && /read ?only|disabled|size table/.test(head))score-=32
      if (family==='command' && preferences.length && /spotlight (?:card|logo|border|background)|tilt spotlight/.test(head) && !exact) score-=45
      if (family==='drawer' && !/深色|暗黑|dark/.test(positive) && /dark|permanent|fixed/.test(head))score-=9
      if (family==='reorder' && /清单|列表|一项/.test(positive) && /column|table|form|grid/.test(head))score-=18
      if (family==='selectRows' && /多行|几行|批量/.test(positive) && /pagination|column select/.test(head))score-=14
      if (family==='masonry' && /logo|icon/.test(head))score-=32
      if (group==='components' && !channel) score+=28
      for(const [,pattern] of wanted.slice(1)) if(pattern.test(head))score+=12
      if (family==='typewriter' && !/等待|加载|load/.test(positive) && /loader|loading|spinner/.test(head)) score-=28
      if (family==='stickyTable' && !/(?:table|column|表头|列名|表格)/.test(full)) continue
      if (family==='switch' && /(?:carousel|indicator|series|chart|slideshow)/.test(head) && !/carousel|图表/.test(positive)) score-=35
      if (family==='switch' && /^(?:switch|toggle|toggle switch)$/.test(title)) score+=14
      if (family==='compare' && /拖|拉|滑|划|分界|分割|分隔|divider|drag/.test(positive)) {
        if (/compare slider|before.{0,10}after|image compar|对比滑块/.test(head)) score+=32
        if (/slider|滑块|滑杆/.test(head)) score+=18
        if (/hover/.test(head) && !/悬停|划过|hover/.test(positive)) score-=35
        if (/split image/.test(head) && !/before|after|compare|slider|分界|对比/.test(full)) score-=32
      }
      if (family==='lightbox' && /相册|画廊|图片集|gallery|album/.test(positive) && /lightbox|light box/.test(head)) score+=24
      if (family==='drawer' && /侧边|左侧|右侧|右边|左边/.test(positive)) {
        if (/left|right|side|左右|侧边/.test(head) && !/permanent|fixed/.test(head)) score+=18
        if (/bottom|sheet|底部/.test(head)) score-=24
        if (/右侧|右边/.test(positive) && !/左侧|左边/.test(positive)) {
          if (/right|右侧/.test(head)) score+=28
          if (/left|左侧/.test(head)) score-=45
        }
        if (/左侧|左边/.test(positive) && !/右侧|右边/.test(positive)) {
          if (/left|左侧/.test(head)) score+=28
          if (/right|右侧/.test(head)) score-=45
        }
      }
      if (family==='compare' && /before.{0,15}after|image compar|compare (?:slider|image)/.test(head)) score+=18
      if (family==='drop' && /drop ?zone|file drop/.test(head)) score+=20
      if (family==='password' && /forgot|reset|strength|protect|recover|change password/.test(head)) score-=26
      if (family==='order' && /外卖|骑手|出餐|备餐/.test(positive) && /外卖|备餐|打包/.test(head))score+=60
      if (family==='order' && /(?:送|外卖|骑手|出餐|备餐)/.test(positive) && /外卖|备餐|配送|打包|delivery/.test(full)) score+=38
      if (family==='carousel' && features.some(([key])=>key==='glass') && /glass|frosted|玻璃/.test(head)) score+=23
      if (family==='carousel' && /中间|两侧|两边|旁边/.test(positive) && /cover ?flow|center|focus|stack|depth|carousel scale/.test(head)) score+=24
      if (family==='carousel' && /marquee/.test(head) && !/marquee|跑马灯/.test(positive)) score-=16
    }
    if (group==='ppt' && cues.includes(pageTurn) && pageTurn[1].test(head)) score+=50
    let matched=0
    for (const [key,re] of features) {
      const hit = re.test(head) ? 1 : re.test(copy) ? .72 : 0
      if (!hit) continue
      score+= hit * (decisive.has(key)?20:10)
      matched++
    }
    for(const [,re] of cues) {
      if(re.test(head)){score+=18;matched++}
      else if(re.test(copy)){score+=10;matched++}
    }
    // Reward distinct evidence, not the number of overlapping aliases.
    let words=0
    for(const word of terms) {
      if (/^[a-z0-9]+$/.test(word) && word.length<3) continue
      words+=head.includes(word)?4:copy.includes(word)?1.5:material.includes(word)?1:0
    }
    if (words===0 && !matched && !main && !exact) continue
    score+=Math.min(30,words) + Math.min(matched,4)*2
    if (family && /^(?:basic |simple |demo )/.test(title) && !/简单|简洁|basic|simple/.test(positive)) score-=4
    if (title.length>2 && positive.includes(title)) score+=12
    if (english.length>2 && positive.includes(english)) score+=12
    if (source && positive.includes(normalizeText(source)) && source.length>2) score+=18
    if (positive.length>=2 && head.includes(positive)) score+=18
    if (penalties.test(head)) score-=20
    if (group==='components') score+=Math.max(-2,Math.min(5,quality/160))
    selected.set(id,{row,score})
  }
  return [...selected.values()].sort((a,b)=>b.score-a.score)
}

// Show distinct implementations before near-identical exports from one kit.
// The complete order is kept for paged searches and subsequent filtering.
export function orderMatches(rows, plan) {
  const ranked=scoreMatches(rows,plan)
  const first=[], rest=[], names=new Set(), sources=new Map()
  for(const hit of ranked) {
    const {row,score}=hit
    const name=cleanTitle(row[2]), source=row[6]
    if (first.length>=6 || (names.has(name) || (source && sources.get(source)>=2)) && score<1000) rest.push(row)
    else {
      first.push(row)
      names.add(name)
      sources.set(source,(sources.get(source)||0)+1)
    }
  }
  return first.concat(rest)
}
