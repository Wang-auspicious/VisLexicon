// Keep this function self-contained. It also runs as plain JavaScript in the downloaded file.
export function plate(spec, data, draw, record) {
  const {width:W, height:H, paper, ink, muted, rule, colors, title, subtitle, note, serif} = spec
  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const round = v => Math.round(v*100)/100
  const font = 'Arial,Microsoft YaHei,PingFang SC,sans-serif'
  const book = 'Georgia,Source Han Serif SC,Songti SC,SimSun,serif'
  const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" font-family="'+font+'">',
    '<title>'+esc(title)+'</title><desc>'+esc(subtitle)+'</desc>']
  const a = (name,v) => v==null || v==='' ? '' : ' '+name+'="'+esc(typeof v==='number'?round(v):v)+'"'
  const add = (name,attrs,body) => {
    for (const key of ['x','y','x1','y1','x2','y2','cx','cy','r','width','height']) {
      if (key in attrs && !Number.isFinite(attrs[key])) throw Error('Invalid '+name+' '+key)
    }
    if (record) record(name, attrs, body)
    out.push('<'+name+Object.entries(attrs).map(pair=>a(...pair)).join('')+(body==null ? '/>' : '>'+esc(body)+'</'+name+'>'))
  }
  const t=(x,y,msg,size=18,fill=ink,align='s',bold=400,face='',angle=0) => add('text',{
    x,y,fill,'font-size':size,'font-weight':bold,'font-family':face==='serif'?book:face,
    'text-anchor':align==='m'?'middle':align==='e'?'end':null,
    transform:angle?'rotate('+angle+' '+round(x)+' '+round(y)+')':null
  },typeof msg==='string' && spec.labels && Object.hasOwn(spec.labels,msg) ? spec.labels[msg] : msg)
  function l(x1,y1,x2,y2,stroke=rule,sw=1,dash='',opacity=1) {
    add('line',{x1,y1,x2,y2,stroke,'stroke-width':sw,'stroke-dasharray':dash,opacity})
  }
  function r(x,y,w,h,fill,stroke,sw=1,rx=0,opacity=1) {
    add('rect',{x,y,width:w,height:h,fill,stroke,'stroke-width':stroke?sw:null,rx:rx||null,opacity})
  }
  function c(x,y,rad,fill,stroke,sw=1,opacity=1) {
    add('circle',{cx:x,cy:y,r:rad,fill,stroke,'stroke-width':stroke?sw:null,opacity})
  }
  function p(d,fill='none',stroke,sw=1,opacity=1,dash='') {
    // Discard engine-dependent floating-point noise before SVG and PowerPoint diverge.
    // A negative sign can delimit an implicit coordinate pair; preserve it even for -0.
    const numeric = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g
    d=d.replace(numeric,token=>{
      const value=Number(token)
      if(!Number.isFinite(value))throw Error('Invalid path')
      const number=Number(value.toFixed(4))
      return !number && token[0]==='-' ? '-0' : String(number)
    })
    add('path',{d,fill,stroke,'stroke-width':stroke?sw:null,'stroke-dasharray':dash,'stroke-linejoin':'round','stroke-linecap':'round',opacity})
  }
  const path=pts=>'M'+pts.map(q=>q.map(round).join(',')).join('L')
  const line=(pts,color=ink,weight=2,dash='',alpha=1)=>p(path(pts),'none',color,weight,alpha,dash)
  const poly=(pts,fill,stroke,sw=1,alpha=1)=>p(path(pts)+'Z',fill,stroke,sw,alpha)
  const polar=(x,y,R,ang)=>[x+R*Math.sin(ang),y-R*Math.cos(ang)].map(round)
  const ring=(x,y,ri,ro,from,to,fill,stroke,sw=1,alpha=1)=>{
    const f=to-from>Math.PI?1:0
    p('M'+polar(x,y,ro,from)+' A'+[ro,ro,0,f,1,...polar(x,y,ro,to)]+
      (ri?' L'+polar(x,y,ri,to)+' A'+[ri,ri,0,f,0,...polar(x,y,ri,from)]:' L'+[x,y])+'Z',fill,stroke,sw,alpha)
  }
  const scale=(v0,v1,p0,p1)=>v=>p0+(p1-p0)*(v-v0)/(v1-v0)
  const sum=values=>values.reduce((a,b)=>a+b,0)
  const steps=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const tau=2*Math.PI
  r(0,0,W,H,paper)
  if(!spec.custom){
    t(50,66,title,spec.headSize,ink,'s',700,serif?'serif':'')
    t(51,108,subtitle,20,muted)
  }
  draw({W,H,ink,paper,muted,rule,A:colors,t,l,r,c,p,path,line,poly,polar,ring,scale,sum,steps,tau,round},data)
  if(note)t(50,H-26,note,15,muted)
  const svg=out.join('\n')+'\n</svg>\n'
  if(/NaN|undefined|Infinity|(?:width|height|r)="-/.test(svg))throw Error('Invalid chart geometry')
  return svg
}

export const renderChart = chart => plate(chart.spec,chart.data,chart.draw)

export function chartProgram(chart) {
  const json = v=>JSON.stringify(v).replaceAll('<','\\u003c')
  return [
    "import { writeFileSync } from 'node:fs'",
    ...(chart.sample ? ['const example = '+chart.sample.toString(), 'const data = example('+json(chart.seed)+')'] : ['const data = '+json(chart.data)]),
    'const spec = '+json(chart.spec),
    'const draw = '+chart.draw.toString(),
    'const paint = '+plate.toString(),
    "writeFileSync('"+chart.id+".svg',paint(spec,data,draw),'utf8')",
  ].join('\n')
}

export function chartPrompt(chart,en=false,withProgram=true) {
  const s=chart.spec
  const zh=[
    '请制作可编辑的矢量图「'+chart.zh+'」。先按示例复现，再处理我提供的新表。',
    '画布 '+s.width+' × '+s.height+' 像素。左上角为原点。背景 '+s.paper+'，正文字色 '+s.ink+'，次要文字 '+s.muted+'，参照线 '+s.rule+'，用色顺序 '+s.colors.join('、')+'。',
    '标题「'+s.title+'」。'+s.subtitle+'。'+chart.method,
    '替换规则与验收。'+chart.check,
    '没有业务数据时保留演示标记。换数据前先核对字段、单位、缺失项与分母。缺值不能直接补零。同步重算轴域、图形和结论，修订所有直标与注释。标签冲突时外移并加引线，不能移动观测点。保留文字节点和独立路径，不得栅格化整图。',
    '交付 SVG 与可复用脚本。先在原尺寸检查边界、刻度和遮挡，再缩至半宽检查主次。'
  ]
  const english=[
    'Build an editable vector graphic using this example. '+chart.en+'.',
    'Artboard '+s.width+' × '+s.height+' px. Keep labels as text and marks as separate paths. The Chinese annotations below specify the layout and tests.',
    chart.method,chart.check,
    'Keep the demo label unless replacing example values. Check field names, units, missingness and denominators. Recompute scales, annotations and conclusions with the new data. Never move an observation to fix a label collision. Inspect at full and half size.'
  ]
  const parts=en?english:zh
  if(withProgram)parts.push(en?'Save the following as chart.mjs. Run node chart.mjs to render the SVG. No packages required.':'将下方源码原样保存为 chart.mjs，运行 node chart.mjs，先核对输出的 SVG，再按需求修改 data、spec 和 draw。无需安装第三方库。下载的数据 JSON 是完整示例输入，可直接替换 const data 等号右边的整行内容。','```js\n'+chartProgram(chart)+'\n```')
  return parts.join('\n\n')
}