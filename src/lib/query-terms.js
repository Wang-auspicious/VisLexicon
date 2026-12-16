const ALIASES = [
  [/轮播|幻灯片|carousel|slider/iu,['carousel','gallery','轮播']],
  [/毛玻璃|磨砂|glass|glassmorphism/iu,['glass','blur','毛玻璃','backdrop']],
  [/按钮|button|cta/iu,['按钮','button']], [/虚线|dash/iu,['虚线','dashed']],
  [/描边|空心|outline/iu,['描边','outline']], [/浅底|轻染|soft.tint/iu,['浅底','soft tinted']],
  [/透明|ghost/iu,['透明','transparent','ghost']], [/圆形|圆的|circle|circular/iu,['circle','圆形']],
  [/黑|black|monochrome/iu,['black','近黑','黑底']], [/蓝|blue|indigo/iu,['blue','靛蓝','天蓝']],
  [/紫|purple|violet/iu,['purple','紫色','violet']],
  [/粉|玫红|pink|magenta/iu,['pink','玫红']], [/绿|green|teal/iu,['green','绿色','青绿']],
  [/登录|登入|login|sign.in/iu,['login','登录']], [/卡片|card/iu,['card','卡片']],
  [/悬停|鼠标放上|鼠标移上|hover/iu,['hover','悬停']], [/抬起|浮起|上浮|lift/iu,['lift','抬起']],
  [/硬.{0,3}阴影|粗野|brutal|hard.shadow/iu,['hard shadow','硬阴影','neobrutalism']],
  [/柔和.{0,3}阴影|轻.{0,3}投影|soft.shadow|subtle.shadow/iu,['soft shadow','轻微','克制']],
  [/瀑布|pinterest|masonry/iu,['masonry','瀑布流']], [/便当|bento/iu,['bento','便当盒']],
  [/杂志|拼贴|editorial|montage/iu,['editorial','montage','拼贴']],
  [/骨架|skeleton/iu,['skeleton','骨架屏']], [/进度|progress/iu,['progress','进度条']],
  [/等待|加载|loading|spinner/iu,['loading','加载']], [/逐字|letter/iu,['逐字','letter reveal']],
  [/逐词|word.by.word/iu,['逐词','word reveal']], [/文字|标题|字体|typography|headline/iu,['typography','文字']],
  [/模糊|聚焦|对焦|blur/iu,['blur','模糊']], [/箭头|arrow/iu,['arrow','箭头']],
]
export function queryTerms(query) {
  const q=String(query).normalize('NFKC').toLowerCase()
  const words=q.match(/[a-z0-9]+(?:[-'][a-z0-9]+)*|[\p{Script=Han}]+/gu)||[]
  const terms=new Set(words.filter(x=>x.length>1))
  for(const word of words.filter(x=>/\p{Script=Han}/u.test(x))) for(let i=0;i<word.length-1;i++) terms.add(word.slice(i,i+2))
  for(const [pattern,values] of ALIASES) if(pattern.test(q)) values.forEach(x=>terms.add(x))
  return [...terms]
}
