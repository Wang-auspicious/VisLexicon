// Pair the object of a request with its operation, in either word order.
// The title expression is also used to index the complete release at build time.
// Each alternative in the last column requires every piece of evidence.
export const interactions = [
  ['reaction', /\breactions?\b|表情回应|表情反应/, [
    [/消息|聊天|留言|评论|气泡|回复|长按|message|chat/, /表情|回应|点赞|emoji|react\b/],
  ]],
  ['typingStatus', /typing (?:indicator|dots|bubble)|输入中|正在输入/, [
    [/聊天|对方|聊天框|消息|chat|message/, /敲字|输入中|还在(?:打|输)|正在(?:打|输)|打字|typing|三[个颗]?点|三个小圆点/],
    [/打字|输入中|敲字|typing/, /点点|小点|三点|圆点|省略号|dots/],
  ]],
  ['reading', /\b(?:read(?:ing)?|scroll)(?:ing)? progress\b|阅读进度|滚动进度/, [
    [/阅读|文章|长文|读到|滑到|看到哪|翻到|往下看|往下滑|往下滚|滚动|read(?:ing)?|scroll/, /进度|多少|剩下|百分|还剩|哪儿|哪里|几成|多远|progress|how far/],
  ]],
  ['swipeCards', /\bswipe(?:able)? (?:cards?|deck|stack|left|right)|\bcard swipe|tinder|划卡|滑动卡片/, [
    [/卡片|卡牌|一张卡|把卡|的卡|交友|配对|喜欢|探探|tinder|cards?|deck/, /划掉|划走|扔掉|甩|划出|丢掉|(?<!右)左划|(?<!左)右划|(?<!左)右滑|往右划|不喜欢|dislike|dismiss|swipe away/],
  ]],
  ['tour', /\btour\b|product onboarding|guided walkthrough|新手引导|分步引导/, [
    [/新手|首次|第一次|刚进|一进|初次|高亮|新用户|新来|亮一下|指出|引导|onboarding|first visit/, /遮罩|压暗|下一步|第二步|下一项|分步|引导|一步步|一步一步|介绍功能|教我|怎么用|steps?|walkthrough/],
  ]],
  ['stackedCards', /(?:card|scroll) stack\b|stack(?:ed|ing)? cards?\b|sticky cards?|卡片堆叠|层叠卡片|堆叠卡/, [
    [/案例|上一张|卡片|下一个|层层|滚轮|下一张|向上滑|滚动|scroll|cards?/, /盖上|盖住|压住|叠上|覆盖|叠起来|一摞|摞着|堆叠|一层层|堆起来|stack(?:ed|ing)?\b/],
  ]],
  ['crop', /(?:^| )(?:cropper|cropping|image crop|photo crop|crop image|crop preview)\b|图像裁剪|图片裁剪|头像裁剪/, [
    [/图片|图像|照片|头像|脸|相片|上传|照片墙|大头照|image|photo|avatar/, /裁|剪成|取景框|crop/],
  ]],
  ['selectRows', /(?:table|grid).{0,28}(?:select|checkbox|bulk action)|\brow selection|selectable rows?|批量选择|多选行|表格多选/, [
    [/表格|数据表|列表|几行|多行|每一行|整行|行首|行前|表里|table|rows?/, /勾|复选|多选|批量|一起删|全选|选中|同时选|bulk|check|select/],
  ]],
  ['formatText', /(?:text|editor|selection|format(?:ting)?|rich text|inline|floating) (?:toolbar|bubble menu)|bubble menu|文字工具栏|选区菜单/, [
    [/文字|文本|一段字|一段话|选区|选中|编辑器|text|selection/, /粗体|加粗|斜体|格式|下划线|字号|工具条|工具栏|划词|bold|italic|toolbar/],
  ]],
  ['completeInput', /auto ?complete|auto ?suggest|combobox|combo box|typeahead|联想输入|自动补全/, [
    [/输|键盘|填|打字|搜索|地址|网址|关键词|键入|搜|候选|type|input/, /补全|联想|备选|建议|搜索记录|候选|推荐词|匹配项|提示词列表|suggest|complete/],
  ]],
  ['fileTree', /\b(?:directory|folder|file) tree\b|\btree(?: ?view)? (?:dnd|reorder|draggable|drag)|drag(?:gable)? (?:and drop )?tree|\btree.{0,12}(?:drag|file|folder)|draggable tree|tree (?:view|directory|with drag)|目录树|文件树|树形目录/, [
    [/文件夹|目录|文件树|树节点|子节点|父节点|树形|folder|file tree/, /层|拖|展开|收起|移动|换位|嵌套|折叠|drag|expand|nested/],
  ]],
  ['presence', /avatar.{0,16}(?:dot|indicator|status|online|presence)|(?:online|presence|status).{0,9}avatar|头像状态|在线头像/, [
    [/头像|用户照片|用户图标|个人照片|avatar/, /在线|离线|忙碌|状态|小点|小圆|绿点|绿灯|上线|下线|online|status|presence/],
  ]],
  ['resizer', /resizable (?:panel|layout|split|pane)|splitter|split (?:pane|view)|拖拽分栏|可拖拽分栏|分隔面板/, [
    [/分栏|两栏|双栏|双列|并排|并列|左栏|右栏|左右|面板|编辑区|编辑器|代码区|预览区|分隔线|分割条|窗口|栏宽|panes?|panels?|side by side/, /拉宽|调宽|宽窄|变宽|变窄|调整宽|调节宽|改宽|调比例|分配宽度|拖.{0,5}(?:间隔|分隔栏|分隔条)|resize|拖着中间/],
  ]],
  ['reorder', /sortab(?:le|les) (?:list|items|grid|table|vertical)|reorder(?:able)? (?:group|list|items)|drag.{0,12}sort|拖拽排序|拖动排序/, [
    [/列表|一行|拖拽|拖动|几项|清单|第一个|手柄|拖着|items|list/, /换位置|调换|前后顺序|排序|排到|顺序|换个位置|挪到|排在|重新排|往前移|reorder|sort/],
  ]],
  ['contextMenu', /context ?menu|右键菜单|上下文菜单/, [
    [/右键|鼠标右|长按|right click/, /菜单|选项|剪切|操作列表|复制|操作项|弹出|menu/],
  ]],
  ['colorPicker', /colou?r (?:picker|input|swatch|selector|area)|eye ?dropper|取色|拾色|颜色选择/, [
    [/颜色|色值|色盘|配色|色板|色块|吸管|色号|colou?r/, /挑|取|选|滴管|吸|调|透明度|饱和度|pick|choose/],
  ]],
  ['breadcrumb', /bread ?crumb|面包屑/, [
    [/目录|层级|当前位置|第几层|导航|所在位置|路径|一级级/, /上一级|返回|一层层|点回|哪一层|在哪|每一级|可以点/],
  ]],
  ['pagination', /pagination|paginator|page navigation|分页器|分页导航/, [
    [/页码|页数|第几页|第[一二三四五六七八九十\d]+页|跳页|翻页|下一页|上一页|pagination/, /列表|页数|表格|跳转|跳到|直达|切换|底部|每页|省略/],
  ]],
  ['endless', /infinite (?:scroll|list|load)|load more|无限滚动|滚动加载|加载更多/, [
    [/滑到|刷到|往下刷|快到底|最后一条|拉到|看到底|触底|上拉|滚到|scroll/, /加载|更多|下一批|再来|下一页|继续出|接着出|加一批|更新|load more/],
  ]],
  ['zoomMap', /(?:pan|zoom) (?:and )?(?:zoom|pan)|zoomable|infinite canvas|无限画布|缩放画布/, [
    [/画布|白板|流程图|节点图|大图|canvas/, /缩放|放大|平移|无边|无限|zoom|pan\b/],
  ]],
  ['keyBinding', /hotkey|keyboard shortcut|key ?bind|shortcut (?:key|input)|组合键|快捷键录制/, [
    [/快捷键|组合键|按键|热键|shortcut/, /录制|配置|自定义|改成|绑定|设定|录入|捕获|record/],
  ]],
  ['signature', /\bsignature (?:pad|input|draw|canvas)|signaturepad|手写签名|签字板/, [
    [/签字|签名|签个名|名字|signature/, /鼠标|手写|手指|画|笔迹|写字|签字板|空白处|画板|触屏|draw/],
  ]],
  ['imageMagnifier', /magnifi(?:er|cation|ed)|image lens|zoom lens|放大镜/, [
    [/图片|商品|照片|产品|小图|image|product/, /放大镜|局部放大|跟随放大|局部细节|移到哪.{0,6}放大|magnif/],
  ]],
  ['countdown', /count ?down|倒计时|倒数计时/, [
    [/活动|开售|截止|倒数|距离|促销|秒杀|抢购|开卖|结束|限时|开抢|开场/, /倒数|天.*时|小时|分钟|秒钟|几秒|多久|分秒|倒计时/],
  ]],
  ['revealText', /text (?:reveal|mask)|reveal (?:text|words)|scroll reveal text|文字揭幕|文字显现/, [
    [/文字|段落|一段话|字句|文案|句子|标题|text/, /逐行|逐词|一句句|一行行|淡入|慢慢亮|依次出现|渐显|显现|reveal/],
  ]],
  ['navIndex', /table of contents|scroll ?spy|on this page|目录导航|锚点导航|文章目录/, [
    [/文章|章节|侧栏|小节|目录|大纲|标题|锚点/, /读到哪|高亮|跟着滚|自动选|定位|滚到哪|跳到|滚动到|滚动时|当前章节/],
  ]],
]

// A variant requires an action AND the thing it changes. The same title
// evidence is used when selecting preview records and when ranking all rows.
export const actionVariants = [
  ['input', /^(?:(?:input|text field) (?:with )?(?:a )?clear button|clear input field|可清空输入)/, [
    /输入|文本框|搜索框|检索框|账号|帐号|用户名|input|search (?:box|field)|text field/,
    /清空|清除|清掉|删光|全删|一键删|一扫而空|点.{0,5}(?:叉|×)|clear\b|erase all/,
  ]],
  ['avatar', /(?:avatar.*hover card|hover card.*avatar|头像悬浮卡)/, [
    /头像|头像框|avatar/,
    /鼠标|光标|悬停|移上|移到|移开|移走|hover|pointer/,
    /介绍|资料|名片|信息|简介|详情|卡片|bio\b|profile|details|card/,
  ]],
  ['button', /(?:back|scroll|return) (?:to )?top button|(?:返回|回到)顶部按钮/, [
    /(?:回|返|跳|滚|拉|滑|飞|翻|去).{0,6}(?:顶部|顶端|最上|页首|开头|最前面)|\b(?:back|return|scroll) (?:up )?to (?:the )?top\b/,
    /按钮|一下|点击|点完|按|一键|右下|浮动|悬浮|一按|button|click|tap|返回顶部|回到顶部|back to top/,
  ]],
  ['skeleton', /shimmer|skeleton (?:wave|pulse)|扫光|流光/, [
    /灰条|灰块|骨架|占位|还没加载|等数据|加载中|skeleton|placeholder/,
    /亮光|亮条|亮带|一道光|一.[光亮]|扫|闪|发亮|流光|shimmer|shine|glint|pulse/,
  ]],
  ['swipeCards', /swipe (?:deck|cards?)|swipeable cards?|tinder cards/, [
    /叠|摞|一沓|卡牌|扑克|顶上|最上面|最前面|deck|stack/,
    /扔|甩|丢|移开|推开|(?:划|滑|拖|拽|拨|抽)(?:掉|走|出去|开|出)|swipe|dismiss|flick/,
    /卡|牌|张|cards?|deck/,
  ]],
]

const day = /(?:(?:星期|礼拜|周)[一二三四五六日天]|(?:\d{1,2}|[一二三四五六七八九十廿]{1,3})[号日]|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b)/g
function dateInterval(text) {
  const bounds = text.match(day)
  return bounds?.length >= 2 &&
    /中间|之间|跨天|连着|首尾|两端|整段|住几晚|连住|between|through/.test(text) &&
    /选|点|涂|标|日历|订房|订酒店|民宿|预订|住宿|日期|挑|pick|highlight|select|book|calendar/.test(text)
}

// A process can name a state of an image ("before upload") without
// asking for that process. Require both states and a comparison gesture.
export function comparesStates(text) {
  if (!/图|照|画面|截屏|photo|image|picture|screenshot/.test(text)) return false
  const before = /(?:上传|导入|处理|编辑|压缩|调色|修改|改版|换背景|修图|优化|增强|滤镜|修复|更换|变更)(?:之|以)?前|原图|原版|原照|before|original/.test(text)
  const after = /(?:换好|处理|编辑|压缩|调色|修改|改版|换背景|修图|优化|增强|滤镜|修复|更换|变更)(?:之|以)?后|之后|改完|处理完|修完|效果图|after|edited/.test(text)
  const compare = /拖|拉开|滑动|划开|分开看|对比|比较|对照|差别|不同|变化|分界|分隔|分割|divider|compare|slider|difference/.test(text)
  return before && after && compare
}

export function describedVariants(text) {
  return actionVariants.filter(([,,clauses])=>clauses.every(test=>test.test(text)))
}

const byTopic=new Map(interactions.map(([key,,pairs])=>[key,pairs]))
const contextual = [
  ['counter', [/数字|总数|那个数|数值|数额|金额|价格|人数|用户数|销售额|访问量|下载量|营收|销量|成交额|粉丝数|revenue|sales|metrics?/,
    /从(?:零|0)|滚到|翻到|跳到|攀升|跳动|滚动|逐位|往上跳|数字.{0,6}增长|count(?:s|ing)? (?:from|up)|roll(?:s|ing)? up/]],
  ['typingStatus', [/在线客服|客服|对面|对方|那头|另一端|聊天|聊着|发消息|chat|messenger|support agent/,
    /正在打|还在打|敲字|打字中|输字|正在输|在输入|回消息中|typing/]],
  ['marquee', [/标志|合作|客户|商标|标识|品牌|logos?|合作伙伴|sponsors?/,
    /无休止|接连|一直接着|源源不断|不断|循环|连着|不停|滚过|滑过|依次经过|轮流经过|continuously|endlessly/,
    /经过|穿过|走过|滚|过来|滑|飘过|移|跑|穿梭|横向|来回|从左|从右|从上|从下|scroll|glide|move/]],
  ['reading', [/读|文章|长文|正文|阅读|article|reading/, /条|细线|杠|横线|进度|bar|line/, /变长|越长|走到|填满|跟着|增加|向右|拉长|前进|grow|fill|advance/]],
  ['otp', [/数字|验证码|短信|登录码|校验码|动态码|digits?|verification|sign in/, /格|多个框|每个框|分开|一位|小框|boxes|cells|slots/, /粘|贴|粘贴|分到|分配|分别|自动填|每个|paste|auto ?fill|distribute/]],
  ['drop', [/文件|附件|文档|资料|files?|documents?/, /框|区域|虚线|桌面|拖到|丢到|丢进|放进|drop|drag/, /扔|丢|拽|拖|松手|放手|drop|drag/]],
  ['skeleton', [/加载|内容|没回来|没出来|等待|数据|没到|还没|loading|waiting/, /占位条|骨架|灰色?条|灰色?块|placeholder|shimmer/]],
  ['compare', [/图|照片|相片|影像/, /中线|中缝|分界|分割|分隔|拉杆/, /对比|对照|比较|变化|前后|修完/]],
  ['toast', [/完成|成功|失败|保存|提交/, /弹|冒|出现|浮出|蹦/, /消息|提示|通知/]],
  ['drawer', [/底下|下方|底部|下面|下边|从下|手机|半屏/, /操作面板|半屏菜单|滑出|弹出半|拉起|上拉面板|(?:分享|取消|弹出|操作|手机).{0,9}(?:菜单|面板|选项)|(?:菜单|选项).{0,12}(?:取消|分享|操作)/]],
  ['tree', [/树形|树状|文件夹|目录树/, /展开|收起|层级|节点/]],
  ['marquee', [/评价|评语|评论|口碑|客户反馈|用户反馈|好评|留言|评论墙|名单|见证|客户|商标|品牌|logo|公司标志/, /向上|往上|移动|横移|循环|不停|慢慢走|滚动|往左|往右|滚过去|跑起来/]],
  ['masonry', [/照片|图片|相册|图墙|卡片|图集|图库|格子|画廊/, /高矮|高度不|不等高|长短不一|不同高|有高有低|错落|参差|高低不|填满空|没有空洞/]],
  ['rangeDate', [/住店|入住|到店|抵店|起始|开始日期/, /退房|离店|结束日|截止日/]],
  ['compare', [/原图|原照|修前|修图前|处理前|修改前|改版前|原始图/, /拉杆|分隔|分割|对照|对比|修后|修完|改完|改版后|效果图/]],
  ['drop', [/上传|拖入框|扔进框|松手|拖放区/, /文件|照片|附件|图片|文档/]],
  ['order', [/外卖|快递|物流|包裹|骑手|配送/, /状态|步骤|进度|到哪|多久|还剩|还有|多少/]],
  ['pricing', [/套餐|订阅|月付|年付|按月|按年/, /切|换|比价|省|对比|折扣/]],
]
for(const [key,pair] of contextual)byTopic.set(key,[...(byTopic.get(key)||[]),pair])

// Distinguish two work areas from dragging across one image. Descriptions
// of a split view often name its panes separately, even in reverse order.
function splitLayout(text) {
  const opposed = [/左(?:边|侧|面|栏|半)|\bleft\b/, /右(?:边|侧|面|栏|半)|\bright\b/].every(re=>re.test(text)) ||
    [/上(?:面|方|边|半)|\btop\b/, /下(?:面|方|边|半)|\bbottom\b/].every(re=>re.test(text))
  const workspaces = /代码|源码|编辑|输入|目录|导航|列表|工具区|面板|文件树|editor|code|sidebar/.test(text) &&
    /预览|实时效果|看效果|画布|输出|正文|详情|结果区|preview|canvas|output/.test(text)
  const dimensions = /宽(?:度|窄)|高度|占比|比例|拉宽|拉窄|调宽|改宽|变窄|变宽|resize|width|height/.test(text)
  const separator = /(?:拖|拉|移动|滑动).{0,10}(?:分[隔割]条|中缝|中间|分栏线|交界|隔板)|(?:分[隔割]条|中缝|中间).{0,7}(?:拖|拉)/.test(text)
  return (opposed || workspaces) && (dimensions || (separator && !/照片|相片|原图|修图|对比图|图片/.test(text)))
}

export function inferInteraction(text, families, variants = describedVariants(text)) {
  const matches = []
  for (const rule of families) {
    const [key,title,spoken]=rule
    const opensPhoto = key==='lightbox' && /相册|照片|图片|缩略图|画廊|gallery|photo|image/.test(text)
      && /点击|点开|点一下|轻触|click|tap/.test(text) && /大图|放大|全屏|zoom|full ?screen/.test(text)
      && !/画布|白板|平移|无限|canvas|whiteboard/.test(text)
    // A formatting command targets a text selection. A nearby color
    // alone is not evidence that the whole request is for a color picker.
    const formatsSelection = key==='formatText' &&
      /段落|行字|一行|几行|一段|句子|[一两几]句|选区|文字|文本|paragraph|selection|words?|text/.test(text) &&
      /选|圈|框住|划|拖|高亮|highlight|select/.test(text) &&
      /粗体|加粗|斜体|改字|字体|字号|下划线|格式|bold|italic|underline|font|format/.test(text)
    const specific = formatsSelection || opensPhoto || (key==='compare' && comparesStates(text)) || variants.some(([topic])=>topic===key) || (key==='rangeDate' && dateInterval(text))
    const pair = (key==='resizer' && splitLayout(text)) || byTopic.get(key)?.some(parts=>parts.every(pattern=>pattern.test(text)))
    const named = title.test(text)
    if (!specific && !pair && !named && !spoken?.test(text)) continue
    // Prefer a described operation over an incidental control, e.g. a
    // button highlighted as one step of a tour. Retain secondary cues.
    const weight = specific ? 3 : pair ? 2 : 1
    matches.push({rule,weight})
  }
  return matches.sort((a,b)=>b.weight-a.weight).map(hit=>hit.rule)
}
