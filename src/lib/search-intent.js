import { interactions, inferInteraction, describedVariants, comparesStates } from './search-interactions.js'

// Retrieval units are actions or objects, never queries or fixed result IDs.
// The middle pattern is a document witness. The last pattern covers ways
// people describe the same behaviour without knowing its technical name.
export const families = [
  ...interactions.map(([key,title])=>[key,title]),
  ['compare', /before.{0,12}after|comparison slider|image compar|compare (?:image|slider)|split image|图像对比|图片对比|对比滑块|前后对比/, /(?:对照图|前后|原图|修图|修前|修完|修改|修前|处理前|优化前|之前|改前|改完|改之前|两张图).{0,30}(?:改后|之后|修完|后面|修后|效果图|分割线|拖|对比|对照|对着|拉过|拉一|区别|分界)|(?:拖|拉|划|滑).{0,16}(?:前后|原图|两张图|对比|改之前)|(?:前后|原版|改完|原先).{0,25}(?:分界|对照|对比|分割|拉杆|中线|中间一条)|(?:横着|竖着|拖|滑|拉|划|图|改版|设计|照片|修图|对比).{0,12}(?:前后对比|改版前后|前后效果|改动前后)|(?:slider|drag).{0,24}(?:before|compare)/],
  ['rangeDate', /date.{0,10}range|range.{0,14}(?:calendar|date)|calendar.{0,14}range|日期(?:区间|范围)|起止日期|时间范围|双月日历/, /入住.{0,12}(?:退房|离店)|(?:日期|日历|时间|出发).{0,14}(?:两天|一段|起止|始末|开始|结束|返回|返程|连选|范围|区间)|(?:起止|一段|开始.{0,6}结束|两个|区间).{0,8}(?:日期|时间|日历)|check[ -]?in.{0,10}check[ -]?out/],
  ['otp', /\botp\b|one time (?:code|password)|pin input|input pin|verification code|验证码|一次性密码/, /短信.{0,14}(?:码|数字|六位|6位)|(?:一格|每格|一位|六位|6位).{0,12}(?:一位|一格|一个|数字|输入|框|码)|six digit|one digit per/],
  ['password', /password|密码(?:输入|框|可见)|显示密码/, /密码.{0,18}(?:眼|看|显|隐藏|明文|输)|(?:显|隐藏|看见|眼睛).{0,14}密码/],
  ['stickyTable', /sticky.{0,16}(?:head|column|row|table)|(?:table|head|column).{0,15}(?:sticky|fixed)|(?:固定|粘性|吸顶|冻结).{0,6}(?:表头|表格|首列)|表头.{0,4}(?:吸顶|固定|悬停)/, /(?:表格|表头|列名|第一行|首行).{0,25}(?:最上|不动|固定|滚|滑|冻结|拉到|钉|一直|还在|看见)|(?:滚|拉到|最上|始终|一直|看见|固定).{0,18}(?:表头|列名|表格第)|table.{0,30}(?:header|top row).{0,20}(?:visible|stay|fixed)/],
  ['lightbox', /light ?box|image zoom|photo zoom|zoom image|点击放大|图片放大|大图预览/, /(?:图片|照片|大图|缩略图|小图|相片).{0,10}(?:放大|看大|全屏|点开)|(?:点开|点击|点一下).{0,8}(?:大图|全屏)|click.{0,9}(?:image|zoom).{0,18}(?:zoom|close|esc)/],
  ['order', /order (?:stage|track|progress|status|delivery)|tracking order|外卖订单|订单(?:进度|状态|追踪)|配送进度|delivery track/, /(?:外卖|骑手|配送|订单|出餐|备餐|快递|物流).{0,22}(?:哪|什么时候|多久|还剩|状态|进度|送|取|到|步|跟踪|打包)|(?:送到|还剩|进度|到哪).{0,14}(?:外卖|快递|订单)/],
  ['marquee', /marquee|logo (?:cloud scroll|ticker|scroll|loop)|infinite (?:moving|scrolling) (?:card|logo)|running strip|跑马灯|无缝滚动|品牌滚动/, /(?:品牌|商标|logo|合作|图标|标志|评价|名单|一排|一行).{0,26}(?:滚|跑|循环|一直|不停|平移|飘|流动|往左|向左|向右|动起来)|(?:滚|循环|跑).{0,12}(?:logo|品牌|标志)|(?:logo|brand).{0,24}(?:continu|loop|scroll|move|slide)/],
  ['carousel', /carousel|swiper|slide ?show|cover ?flow|image slider|图片轮换|旋转木马|轮播|走马灯|滑动相册|embla|splide/, /滑图|(?:中间|当前|当中).{0,12}(?:两侧|两边|旁边|放大|大一点|变大|最大|缩小)|(?:案例|作品|图集|相册|照片|图片|几个项目|多张|多图|卡片|一屏|一组图|一张张|多案例|几张|首屏|图一张).{0,28}(?:依次|切换|自动|自己放|左右|划|滑|翻|一张|换一|挨个|轮着|滚动|来回|轮流|下一|转起来|一次一|横着|切过去)|(?:左右|滑动|自动换|拖着|来回|轮流|轮着|翻动|切换|横滑|翻看|划动).{0,14}(?:图|相册|作品|案例|卡片|项目)|(?:photos?|projects?|slides?|images?|work).{0,24}(?:swipe|slide|cycl|rotate|one at|next|auto)|(?:swipe|cycle|flip through).{0,18}(?:photo|image|case|project|card)/],
  ['drop', /drop ?zone|file (?:drop|upload)|drag.{0,9}drop|upload|拖拽上传|文件上传|图片上传/, /(?:拖|拽|扔|丢).{0,14}(?:文件|上传|图片|进来|放开|松手)|(?:文件|照片|图片|附件|桌面).{0,12}(?:拖|拽|上传)|drop.{0,12}files?/],
  ['dock', /\bdock\b|dockbar|程序坞|停靠栏/, /(?:桌面|mac|底部|底下|图标).{0,28}(?:放大|变大|一排图标|蹦起来|鼓起来|弹起|弹跳|放大一点)|(?:像|仿)苹果.{0,5}(?:任务栏|底栏)/],
  ['command', /cmdk|command (?:palette|menu|bar|dialog|search|k)|spotlight|命令面板|全局快捷键|命令菜单/, /(?:快捷键|键盘|ctrl|cmd|command|按下|⌘).{0,18}(?:搜|k\b|面板|呼出|弹|唤|打开)|(?:全局|呼出|唤起).{0,5}搜索/],
  ['accordion', /accordion|collapsible|手风琴|折叠面板|faq\b|常见问题/, /(?:点|按|一次).{0,14}(?:展开|收起|折叠|答案|只开一个)|问题.{0,10}答案/],
  ['drawer', /\bdrawer\b|bottom sheet|side sheet|slide over|抽屉|底部面板/, /(?:底下|最下面|底部|下边|侧边|边上|从下|右边|左侧|右侧).{0,14}(?:抽|滑|拉出|弹|浮上|拖上|推上)|(?:面板|菜单|窗口).{0,12}(?:滑出|往上|抽出)|slide.{0,20}(?:from the bottom|from the side)/],
  ['counter', /number (?:flow|ticker|flip|roll|count|anim)|animated (?:digit|number|counter)|count ?up|odometer|数字(?:滚动|翻牌|跳动|递增)|滚动数字/, /(?:数字|金额|数据|人数|价格|销量).{0,12}(?:滚|跳|翻|涨|从零|从0|累加|往上|递增)|(?:跳动|翻滚|计数|滚动).{0,6}(?:数字|金额)/],
  ['typewriter', /type ?writer|typing|type text|逐字|打字机|逐个字符/, /(?:字|文本|标题|句子).{0,12}(?:敲|挨个|一个个|一个一个|逐个|打出来|打字|一字一|蹦出来)|一个字一个字|letter by letter/],
  ['cursor', /cursor|pointer|mouse ?follow|trail\b|鼠标跟随|光标|指针|跟随鼠标/, /(?:鼠标|光标|指针|指尖).{0,14}(?:跟|拖尾|尾巴|光点|轨迹|粒子|光晕)|(?:跟着|追着).{0,4}(?:鼠标|手指|指针)/],
  ['masonry', /masonry|waterfall grid|瀑布流|pinterest/, /(?:图片|图|卡片|格子).{0,15}(?:参差|长短不一|高低不|高矮|错落|不同高度|高有低)/],
  ['tabs', /\btabs?\b|tabbar|选项卡|标签页|页签|segmented control|分段控件/, /(?:页签|栏目|几个分类|选项|标签|导航).{0,15}(?:切换|跟着|滑动|下划线|指示器)|(?:下划线|小横线).{0,15}(?:滑|跟着|选中)/],
  ['kanban', /kanban|task board|看板|任务板/, /(?:任务|事项|卡片).{0,12}(?:拖到|拖去|从一列|完成列|换列)|待办.{0,18}(?:进行中|已完成)/],
  ['rating', /star rating|rating|星级|评分/, /(?:几|五|5)颗?星.{0,8}(?:点|打|选|分|评价)|打分/],
  ['avatar', /avatar|头像/, /头像|一组人.{0,10}(?:图片|叠)/],
  ['tree', /tree view|tree select|treeview|树形|树状/, /(?:文件夹|目录|树状|层级).{0,14}(?:展开|目录|结构|收起|选择)/],
  ['picker', /date ?picker|calendar|日历|日期选择|日期控件/, /选(?:个|择|好)?(?:日子|哪天|日期)|挑一天/],
  ['beams', /beam|connect(?:ing|ion)|连线动效|光束|流光线/, /(?:图标|节点|点与点|流程|几个点).{0,14}(?:连接|流动的线|光线|线连|连起来)/],
  ['globe', /地球|三维地球|globe|cobe|地球仪/, /(?:世界|地图).{0,12}(?:旋转|转动|转起来|转一圈|小点|弧线)/],
  ['magnet', /magnet|磁吸|磁力/, /(?:按钮|鼠标|光标).{0,20}(?:吸过来|靠近.{0,8}跟|吸附|吸住|被吸)/],
  ['copy', /copy (?:button|to clipboard|link|code)|clipboard|复制(?:按钮|链接|代码)/, /(?:点|按|一下).{0,12}复制|复制.{0,10}(?:成功|对勾|反馈)/],
  ['pricing', /pricing|price (?:card|table)|subscription|定价|价格表|套餐/, /(?:月付|年付|按年|按月|年度|价格|付费).{0,14}(?:换|月|年|套餐|价|档|方案|对比)/],
  ['switch', /\bswitch\b|\btoggle\b|开关|拨动按钮/, /拨一下|(?:设置|开启|关掉|开关|深浅|暗黑|明暗|主题|深色|白天|夜间|白天).{0,12}(?:切|开|关|模式|晚上|白色)|切换.{0,7}(?:设置|明暗|主题|深色)/],
  ['tooltip', /tooltip|popover|悬浮提示|气泡提示|工具提示/, /(?:鼠标|悬停|停在|放上|移上).{0,12}(?:解释|提示|说明|小气泡|一行字)/],
  ['toast', /toast|sonner|snackbar|notification|通知|消息提示|轻提示/, /(?:提交|保存|操作|成功|失败|消息|小提示).{0,18}(?:提示|消失|冒出|几秒|弹出)/],
  ['skeleton', /skeleton|骨架屏|骨架占位/, /(?:加载|没出来|还没|等数据).{0,18}(?:占位|灰块|灰条|扫光|灰色|闪光)/],
  ['spinner', /spinner|loader|loading indicator|加载圈|加载动画/, /(?:加载|等待).{0,12}(?:转圈|转动|一直转|圈圈|菊花)/],
  ['progress', /progress|进度条|进度环/, /进度|还剩百分之|加载了多少/],
  ['nav', /navbar|nav bar|topbar|navigation|导航栏|导航条|顶部导航|悬浮导航/, /导航|顶栏|顶部菜单|滚动.{0,10}(?:吸顶|贴在上面)/],
  ['sidebar', /sidebar|side bar|侧边栏|侧边导航|侧栏/, /左边的菜单|侧边菜单/],
  ['hero', /\bhero\b|首屏|头图|首图/, /网站头部|第一屏|网页开头/],
  ['search', /search|搜索框|搜索栏|搜索建议|autocomplete|combobox/, /边(?:打|输).{0,12}(?:找|搜|建议|联想)|输入.{0,12}(?:建议|联想|补全)/],
  ['dialog', /dialog|modal|对话框|弹窗|模态|弹框/, /二次确认|点开.{0,8}弹出/],
  ['slider', /\bslider\b|range input|滑块|滑杆|滑条/, /拖.{0,9}(?:数值|大小|音量|价格|亮度|百分比|粗细)/],
  ['timeline', /timeline|时间线|时间轴|里程碑|stepper|步骤条/, /发展历程|按时间排列/],
  ['scroll', /parallax|scroll (?:trigger|reveal|velocity|animation|progress|pinned)|视差滚动|滚动驱动|滚动视差/, /(?:下滚|下滑|往下|下拉|滚轮|滚动|向下).{0,16}(?:浮现|转场|动起来|显现|变大|推近|不动|固定|视差|滚得|速度|一屏|一层层|不同步)|视差/],
  ['background', /background|背景动效|动态背景|背景特效|背景光效/, /(?:网页|页面|首屏).{0,8}背景|背景.{0,12}(?:动|流|粒子|光晕)/],
  ['button', /buttons?\b|按钮|\bcta\b/, /按键|按下去|点下去|可点击的按/],
  ['card', /\bcards?\b|卡片|卡牌|卡面/, /卡片|翻卡|名片|卡牌/],
  ['input', /\binput\b|文本框|输入框|textarea/, /输入栏|文本输入/],
  ['icons', /icons?\b|图标|矢量符号/, /小图标|矢量图标/],
  ['glass', /glass|毛玻璃|液态玻璃|磨砂玻璃|玻璃拟态|frosted/, /磨砂|半透.{0,6}模糊|模糊.{0,6}半透/],
  ['particles', /particle|粒子|星尘|星空|particles/, /一堆小点|很多小点|星星点点/],
]

export const effects = [
  ['center', /中心|中间|两边|旁边|缩小|center|coverflow|depth|zoom|scale|focus/],
  ['glass', /glass|玻璃|磨砂|frosted|backdrop.blur/],
  ['auto', /autoplay|auto play|自动|自己(?:播放|放|切|滑|动|滚)|一直播|轮流播/],
  ['hover', /hover|悬停|鼠标(?:放|移|上|经过|停|划)|指针移|放上去/],
  ['pause', /pause|停一下|停下|暂停|停住|停一停/],
  ['logo', /logos?|合作|品牌|商标|标志/],
  ['apple', /apple|苹果|\bios\b|macos|visionos|cupertino/],
  ['drag', /drag|swipe|拖|拽|划动|滑动|滑过|滑一下/],
  ['project', /projects?|portfolio|作品集?|案例|showcase/],
  ['multiple', /multiple|multi\b|multi.?slide|stacked|多个|多张|多案例|好几|堆叠/],
  ['show', /toggle|visible|visibility|显示|隐藏|眼睛|明文|可见|看见/],
  ['red', /红色|红底|红线|\bred\b/], ['blue', /蓝色|蓝底|天蓝|\bblue\b/],
  ['green', /绿色|绿底|翠绿|\bgreen\b/], ['purple', /紫色|紫底|\bpurple\b/],
  ['dark', /dark|暗黑|深色|暗色|黑底|纯黑|变黑|整体发黑/],
  ['light', /light\b|白底|浅色|亮色|亮底/],
  ['vertical', /vertical|垂直|竖(?:向|排|着)|纵向/],
  ['horizontal', /horizontal|横(?:向|排|着)|往左|向左/],
  ['disabled', /disabled|不可用|禁用|灰掉/],
  ['photo', /images?|photos?|pictures?|gallery|图集|相册|图片|照片/],
  ['gradient', /gradient|渐变/], ['shine', /glow|发光|光晕|流光|炫光/],
  ['flip', /flip|翻转|翻面|翻牌/], ['tilt', /tilt|倾斜|歪|立体|3d/],
  ['border', /border|outline|描边|边框/], ['dashed', /dash|虚线/],
  ['magnet', /magnetic|磁吸/], ['circle', /circle|round|圆形|圆的/],
  ['float', /漂浮|飘浮|悬浮|飘在|浮在|飘起|悬在|floating|levitat/],
  ['drink', /饮料|饮品|汽水|果汁|咖啡|可乐|beverage|drink/],
  ['cover', /封面|cover\b/], ['motion', /animation|动效|动画|动态|motion|animated/],
  ['range', /range|范围|区间|起止|入住|退房/], ['sticky', /sticky|固定|吸顶|粘性/],
]

export function normalizeText(value) {
  return String(value || '').normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2')
    .toLowerCase().replace(/[_\-./]+/g,' ').replace(/\s+/g,' ').trim()
}
export function wordKeys(text) {
  const keys = new Set()
  for (const token of normalizeText(text).match(/[a-z0-9]{2,}|[\p{Script=Han}]+/gu) || []) {
    if (/^[a-z0-9]/.test(token)) keys.add(token)
    else for (let i=1; i<token.length; i++) keys.add(token.slice(i-1,i+1))
  }
  return [...keys]
}
export function matchesFamily(rule, title, description, channel) {
  if (rule[1].test(title)) return 2
  if (channel === 'components') return 0
  return rule[1].test(description) ? 1 : 0
}
const generic = /^(?:这个|那种|一个|可以|想要|我想|我要|一下|要个|有没|没有|帮我|能不|给我|适合|最好|就是|感觉|高级|级感|好看|做一|做个|来个|那样|风格|设计|页面|界面|效果|组件|网页|网站|这样|最好|起来|不要|不想|部分|来一|其他|看看|但是|好像|需要|这种|找个|what|does|like|that|some|can|for|with|the|want|and|you|this|from|not|when|which)$/
export function interpret(query, scope='all') {
  const negative = []
  const text = normalizeText(query).replace(/第\s*(\d+)\s*(?=页|行|列|张|项|步|位|层)/g,'第$1')
  const positive = text.replace(/(?:不要(?!的)|别给我|别推荐|不需要|排除|禁止|不含|不包括|不包含|不能(?:是|有|带|用|含)|不带|不想要?|不是|不用|(?<!分|区|类|性|差|识|辨|特|个|告|级|组|鉴)别(?!的|人|家|样|处|名|称|致|针|墅)|不给我|without\b|except\b|excluding\b|instead of\b|rather than\b|\bnot\b|\bno\b)\s*([^,。;；!?，、]{1,42}?)(?=,|。|;|；|!|\?|，|、|只要|我想|换成|改为|改成|而是|但要|但是|要的是|我要|$)/gu, (_,phrase) => {
    negative.push(phrase.trim())
    return ' '
  }).replace(/^.*(?:改成|换成|改为|而是|其实我要|instead,)/u,'').trim()
  const excluded = negative.join(' ')
  const variants = describedVariants(positive)
  const wanted = inferInteraction(positive,families,variants)
  const first = wanted[0]?.[0]
  // A site can be the destination for a control, or itself the requested reference.
  const siteContext = /(?:网站|站点|网页)(?:的)?(?:上|里|中|顶部|底部|边上|左侧|右侧|首页|页头|页脚)|(?:我|自己|自家)的(?:网站|站点)/.test(positive)
  const siteRequest = /官网|参考站|组件库|网页案例|(?:找|看|推荐|参考|浏览).{0,10}(?:网站|站点)/.test(positive)
  const object = siteContext && first && !siteRequest && !/叫什么|术语|图鉴|设计文档|提示词|生图|海报生成|幻灯片|ppt/.test(positive) ? 'components'
    : (!siteContext || siteRequest) && /组件库|网站|官网|站点|参考站|网页案例|\blibrar(?:y|ies)\b|websites?/.test(positive) && !/网站(?:上|里|中|要|的)?(?:加|放|用|做)|网页组件|网站组件|组件|控件/.test(positive.replace(/组件库/g,'')) ? 'curation'
    : /生图|出图|画一张|提示词|咒语|image prompt|海报生成/.test(positive) ? 'image'
    : /设计文档|设计规范|设计规则|组件规范|design md|\bskill\b|设计系统规范/.test(positive) ? 'design'
    : /\bpptx?\b|ppt|幻灯片|演示文稿|汇报页|答辩|简报|课件/.test(positive) ? 'ppt'
    : /图表|统计图|小提琴图?|可视化|数据图|柱状图|桑基|散点图|折线图|热力图|箱线图|图来比|\bchart\b/.test(positive) ? 'science'
    : first==='compare' && comparesStates(positive) && !/图像处理|图片处理|photoshop/.test(positive)
      ? (/叫什么|叫啥|术语|图鉴|什么名字/.test(positive) ? 'atlas' : 'components')
    : /抠图|抠出来|抠出|去背|换背景|换个背景|换景|头发丝|去水印|调色|修复照片|蒙版|图像处理|图片处理|\bphotoshop\b/.test(positive) ? 'graphics'
    : /叫什么|叫啥|叫什么名字|术语|图鉴|什么名字|怎么称呼/.test(positive) ? 'atlas'
    : /组件|控件|widget|\bcomponents?\b|直接接到|网页上|加到网页/.test(positive) ? 'components' : ''
  const channel = scope === 'all' ? (['image','design'].includes(object) ? 'skills' : object) : scope
  const theme = channel === 'skills' && ['image','design'].includes(object) ? object : ''
  const family = channel && !['components','atlas','curation'].includes(channel) ? '' : first
  return { text, positive, excluded, negative, family, wanted, variants, channel, theme,
    terms:wordKeys(positive).filter(k => !generic.test(k)),
    features:effects.filter(([key,re]) => re.test(positive) ||
      (key==='glass' && family==='carousel' && /冰透|透亮|半透明|通透|translucent/.test(positive))),
    avoid:effects.concat(families).filter(([,re]) => re.test(excluded) && !re.test(positive)) }
}
