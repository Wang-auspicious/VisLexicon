import {conditions,facets} from './search-clauses.js'
// Technical signals are recorded for the specific example. No inference of a
// sibling implementation's capabilities or a brand-wide service promise.
export const operations = [
  ['drag',/拖动|拖放|拖拽|拽动|拉动|拖进|拖到|\bdrag(?:ging|gable)?\b/,/\b(?:drag|draggable|dnd|droppable|reorder|sortable)\b|拖动|拖拽/],
  ['keyboard',/键盘|回车|快捷键|方向键|\b(?:keyboard|hotkeys?|shortcuts?|arrow keys)\b/,/\b(?:keyboard|hotkeys?|shortcuts?|keybindings?)\b|键盘|快捷键/],
  ['touch',/手指|触摸|手势|滑动切换|左右滑|滑一下|\b(?:touch|swipe|gesture)\b/,/\b(?:touch|swipe|swipeable|gesture)\b|滑动|触摸/],
  ['autoPlay',/自动(?:循环|播放|滚动|轮播|翻页|切换)|\bauto ?play\b/,/\b(?:auto ?play|auto ?scroll|auto ?rotate)\b|自动播放|自动滚动/],
  ['zoom',/缩放|放大看|放大图片|捏合|放大镜|\b(?:zoom|pinch|magnif\w*)\b/,/\b(?:zoom|panzoom|magnifier|pinch|lens)\b|缩放|放大/],
  ['search',/能搜|可搜|搜索|检索|查找|\bsearch(?:able)?\b/,/\b(?:search|searchable|autocomplete|combobox)\b|搜索/],
  ['filter',/过滤|筛选|\bfilter(?:able|ing|s)?\b/,/\b(?:filters?|filterable|filtering)\b|过滤|筛选/],
  ['copy',/复制|拷贝|剪贴板|\b(?:copy|clipboard)\b/,/\b(?:copy|clipboard)\b|复制|剪贴板/],
  ['upload',/上传|拖文件|\bupload\w*\b/,/\b(?:upload|drop ?zone|file ?input)\b|上传/],
  ['edit',/可编辑|能编辑|直接编辑|原地修改|行内编辑|\b(?:editable|inline edit)\b/,/\b(?:editable|edit|editing|editor)\b|编辑/],
  ['sortable',/改变顺序|调整顺序|拖动排序|拖拽排序|重新排序|\b(?:reorder|sortable)\b/,/\b(?:sortable|reorder|sorting)\b|拖动排序|拖拽排序/],
  ['resize',/拖动.{0,5}(?:宽|高)|调整尺寸|\bresiz(?:able|e)\b/,/\bresiz(?:able|e)\b|拉伸|缩放/],
  ['hover',/悬停|悬浮时|鼠标移[到入上]|指针移[到入上]|\bhover\b/,/\bhover\b|悬停/],
  ['sticky',/吸顶|固定[在到]顶部|悬浮表头|\bsticky\b/,/\bsticky\b|吸顶/],
  ['responsive',/响应式|自适应|\bresponsive\b/,/\bresponsive\b|自适应|响应式/],
  ['accessible-motion',/减少动态|减弱动效|reduced motion/,/reduced motion|减少动态/],
  ['streaming',/流式|逐字输出|\bstreaming\b/,/\bstream\w*\b|流式/],
  ['rtl',/从右到左排版|右到左书写|\brtl\b/,/\brtl\b/],
  ['motion',/动画|动效|\b(?:animation|animated|motion)\b/,/\b(?:motion|animation|animated)\b|动画|动效/],
  ['glass',/毛玻璃|液态玻璃|玻璃拟态|\bglass\w*\b/,/\b(?:glass\w*|frosted)\b|玻璃/],
  ['gradient',/渐变|\bgradients?\b/,/\bgradients?\b|渐变/],
  ['tailwind',/\btailwind(?:css)?\b/,/\btailwind(?:css)?\b/],
  ['d3',/\bd3(?:js)?\b/,/\bd3\b/],
  ['three',/\bthree(?: ?js)\b/,/\bthree ?js\b/],
  ['gsap',/\bgsap\b/,/\bgsap\b/],
  ['echarts',/\becharts\b/,/\becharts\b/],
]
const must=/(?:只要|只看|必须|只接受|一定要|要求|仅限|得能|支持|可以|可(?=[拖搜编])|能(?=[拖搜编])|需要能|要能|\b(?:only|must|support(?:ing|s)?|needs? to|has to)\b)/
const prefer=/(?:希望|最好|优先|如果|尽量|可以没有|不强求|有更好|不限|\b(?:prefer\w*|ideally|optional)\b)/
export function actionGroups(plan,negative=false){
  if(plan.channel!=='components')return []
  const query=negative?plan.excluded:plan.positive
  if(!query)return []
  const groups=[]
  const chunks=conditions(query)
  const alternatives=facets(query,operations).clauses.filter(group=>group.length>1)
  const used=new Set()
  for(const [op,pattern]of operations){
    if(!pattern.test(query)||used.has(op))continue
    if(negative&&op==='motion'&&/减少动态|减弱动效|reduced motion/.test(query))continue
    const key='#'+op
    const options=negative?[op]:alternatives.find(g=>g.includes(op))||[op]
    for(const id of options)used.add(id)
    const leading=pattern.test(query.split(/\s+/)[0])&&/^(?:drag|copy|upload|paste|zoom|search|sort|filter|edit|dragging)\b/.test(query)
    const required=negative||chunks.some(({text,optional})=>!optional&&pattern.test(text)&&must.test(text)&&!prefer.test(text))
    groups.push({key,options:options.map(id=>['#'+id,1]),weight:leading?1.65:required?1:.75,kind:'capability',required})
  }
  return groups
}
