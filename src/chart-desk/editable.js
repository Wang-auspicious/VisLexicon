import {plate} from './plate.js'
import {editablePath} from './paths.js'
import {toPptx} from '../slide-lab/package.js'

function color(v) {
  if (!v || v==='none') return
  if (v==='white') return '#ffffff'
  if (/^#[0-9a-f]{3}$/i.test(v)) return '#'+Array.from(v.slice(1),c=>c+c).join('')
  if (!/^#[0-9a-f]{6}$/i.test(v)) throw Error('Unknown color in chart')
  return v
}

function textNode(a, value, width) {
  const text = String(value), size = a['font-size']
  const anchor = a['text-anchor']
  const factor = anchor==='middle' ? .5 : anchor==='end' ? 1 : 0
  const estimate = Array.from(text).reduce((n,c)=>n+(/[ -~]/.test(c) ? .68 : 1.05), .8)*size
  const turn = a.transform ? Number(a.transform.split('(')[1].split(' ')[0]) : 0
  const w = turn ? estimate : Math.min(estimate, factor===.5 ? 2*Math.min(a.x,width-a.x) : factor===1 ? a.x : width-a.x)
  const h = size*1.23
  const angle = turn * Math.PI / 180
  const dx = (.5-factor)*w, dy = -size*.37
  return {
    text,size,w,h,turn,ink:color(a.fill),bold:a['font-weight']>=600,
    serif:a['font-family']?.includes('Georgia'),left:factor===0,right:factor===1,
    x:a.x + dx*Math.cos(angle) - dy*Math.sin(angle) - w/2,
    y:a.y + dy*Math.cos(angle) + dx*Math.sin(angle) - h/2
  }
}

export function editableChart({spec, data, draw}) {
  const nodes=[]
  function record(kind, a, value) {
    if (kind==='rect' && !nodes.length && a.width===spec.width && a.height===spec.height) return
    const id=(kind==='text'?String(value).slice(0,35):kind)+'-'+(nodes.length+1)
    if (kind==='text') {
      nodes.push({id,...textNode(a, value, spec.width)})
      return
    }
    const o={id, fill:color(a.fill), stroke:color(a.stroke), line:a['stroke-width'], alpha:a.opacity}
    if (a['stroke-dasharray']) o.dash=a['stroke-dasharray'].split(/[ ,]+/).map(Number)
    if (kind==='rect') Object.assign(o,{x:a.x,y:a.y,w:a.width,h:a.height,radius:a.rx})
    else if (kind==='circle') Object.assign(o,{kind:'ellipse',x:a.cx-a.r,y:a.cy-a.r,w:2*a.r,h:2*a.r})
    else if (kind==='path') Object.assign(o,editablePath(a.d))
    else if (kind==='line') Object.assign(o,editablePath('M'+[a.x1,a.y1]+'L'+[a.x2,a.y2]))
    else throw Error('Unknown mark '+kind)
    if (o.w>0 && o.h>0) nodes.push(o)
  }
  plate(spec,data,draw,record)
  return {bg:spec.paper, nodes}
}

export function chartPptx(chart) {
  return toPptx([editableChart(chart)],0,null,chart.spec)
}
