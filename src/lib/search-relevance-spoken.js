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
]
const decisive = new Set(['glass','logo','pause','auto','show','drink','magnet','project','flip','tilt'])
const penalties = /(?:^| )(?:deprecated|broken|placeholder|test only)(?: |$)|已废弃|占位示例/
export function scoreMatches(rows, plan) {
  const {positive, family, channel, theme, terms, wanted, negative, features, avoid, needs}=plan
  const cues=language.filter(([re])=>re.test(positive))
  const main=families.find(r=>r[0]===family)
  const selected=new Map()
  for (const row of rows) {
    const [id,group,zh,en,desc,de,source,,kind,quality,rights,translations,tags,props]=row
    if (selected.has(id) || (channel && channel!==group) || !permitted(rights,needs)) continue
    if (theme && (theme==='image' ? kind!=='image-prompt' : kind!=='design-document')) continue
    const title=cleanTitle(zh), english=cleanTitle(en), head=title+' '+english
    const copy=normalizeText([desc,de,props].join(' '))
    const material=normalizeText([tags,translations,source].join(' '))
    const full=head+' '+copy
    if (avoid.some(([,re])=>re.test(full)) || negative.some(s=>s.length>=2 && head.includes(s))) continue
    if (/(?:一张张切|一次一张)/.test(plan.excluded) && /carousel/.test(head)) continue
    if (/只选一天|单日|单选/.test(plan.excluded) && /\bsingle\b/.test(head)) continue
    if (/(?:图标|icons?)/.test(plan.excluded) && /icon\b|图标/.test(head)) continue
    const exact=positive===title || positive===english
    const witness=main?matchesFamily(main,head,copy,group):0
    if (main && !witness && !exact) continue
    if (group==='components' && family!=='icons' && /^(?:icon |tabler )| icon$/.test(title) && !exact) continue
    let score=exact ? 2000 : 0
    if (main) {
      score+=witness===2?64:32
      if (group==='components' && !channel) score+=28
      for(const [,pattern] of wanted.slice(1)) if(pattern.test(head))score+=12
      if (family==='typewriter' && !/等待|加载|load/.test(positive) && /loader|loading|spinner/.test(head)) score-=28
      if (family==='stickyTable' && !/(?:table|column|表头|列名|表格)/.test(full)) continue
      if (family==='switch' && /(?:carousel|indicator|series|chart|slideshow)/.test(head) && !/carousel|图表/.test(positive)) score-=35
      if (family==='switch' && /^(?:switch|toggle|toggle switch)$/.test(title)) score+=14
      if (family==='compare' && /before.{0,15}after|image compar|compare (?:slider|image)/.test(head)) score+=18
      if (family==='drop' && /drop ?zone|file drop/.test(head)) score+=20
      if (family==='password' && /forgot|reset|strength|protect|recover|change password/.test(head)) score-=26
      if (family==='order' && /外卖|骑手|出餐|备餐/.test(positive) && /外卖|备餐|打包/.test(head))score+=60
      if (family==='order' && /(?:送|外卖|骑手|出餐|备餐)/.test(positive) && /外卖|备餐|配送|打包|delivery/.test(full)) score+=38
      if (family==='carousel' && /中间|两侧|两边|旁边/.test(positive) && /cover ?flow|center|focus|stack|depth|carousel scale/.test(head)) score+=24
      if (family==='carousel' && /marquee/.test(head) && !/marquee|跑马灯/.test(positive)) score-=16
    }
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
