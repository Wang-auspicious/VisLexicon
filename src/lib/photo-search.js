import { paintIcon } from './skill-sequence.js'

const ink='#15282b'
const mix=(a,b,k)=>a+(b-a)*k
const lines=['Show me photo galleries',' that compare two edits',' with a draggable slider',' and labels.']

export function filterSelection(rows,level){
  if(level===0)return rows
  if(level===1)return rows.filter(row=>['split','thumb','pair'].includes(row.layout))
  if(level===2)return rows.filter(row=>row.layout==='split')
  return rows.filter(row=>row.featured)
}

function print(pen,image,x,y,w,h,mono=false){
  const {ctx,tile}=pen
  ctx.save()
  if(mono)ctx.filter='grayscale(1) contrast(.84)'
  tile(image,x,y,w,h,4)
  ctx.restore()
}

export function photoStudy(pen,row,pictures,w,h,ratio=.48){
  const {ctx,rect,layer,dot,center}=pen
  const pic=n=>pictures[(row.photo+n)%pictures.length].image
  const gap=w*.014
  ctx.save()
  rect(0,0,w,h,10,'#fff')
  ctx.clip()
  if(row.layout==='split'){
    print(pen,pic(0),0,0,w,h)
    ctx.save()
    rect(0,0,w*ratio,h,0)
    ctx.clip()
    print(pen,pic(0),0,0,w,h,true)
    ctx.restore()
    rect(w*ratio-1,0,2,h,0,'white')
    dot(w*ratio,h/2,w*.035,'white')
    for(const sign of [-1,1])for(const end of [-1,1]){
      ctx.beginPath()
      ctx.moveTo(w*ratio+sign*w*.009,h/2+end*w*.009)
      ctx.lineTo(w*ratio+sign*w*.018,h/2)
      ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1,w*.003);ctx.stroke()
    }
    if(row.featured){
      for(const [i,label] of ['Before','After'].entries()){
        const x=i?w*.83:w*.04
        rect(x,h*.065,w*.13,w*.05,w*.025,'rgba(0,0,0,.54)')
        center(label,x+w*.065,h*.065+w*.025,w*.028,'white')
      }
    }
  }else if(row.layout==='thumb'||row.layout==='pair'){
    const high=row.layout==='thumb'?h*.82:h
    print(pen,pic(0),0,0,w/2-gap/2,high,true)
    print(pen,pic(0),w/2+gap/2,0,w/2-gap/2,high)
    if(high<h)for(let j=0;j<5;j++)print(pen,pic(j),j*w/5,high+gap,w/5-gap,h-high-gap)
  }else if(row.layout==='stack'){
    for(const i of [-1,1,0])layer(w/2+i*w*.28,h*.5,1,1,()=>{
      print(pen,pic(1+i),-w*.215,-h*.47,w*.43,h*.94)
    },i*.13)
  }else if(row.layout==='strip'){
    for(let i=0;i<3;i++)print(pen,pic(i),i*(w+gap)/3,0,(w+gap)/3-gap,h)
  }else{
    print(pen,pic(0),0,0,w*.59,h)
    for(let i=0;i<2;i++)print(pen,pic(i+1),w*.59+gap,i*(h+gap)/2,w*.41-gap,(h-gap)/2)
  }
  ctx.restore()
}

export function drawSearch(pen,o,groups){
  const {t,cx,cy,mobile,step,pop,hit,art}=o
  const {layer,plate,type,ctx}=pen
  const progress=[step(15.04,16.55),step(18.16,19.31),step(20.61,21.89),step(22.8,23.81)]
  const query=lines.map((line,i)=>line.slice(0,Math.floor(line.length*progress[i]))).join('')
  const reveal=pop(14.91,16.07),focus=step(24.91,26.25)
  const bar=mobile?768:1650
  const top=(mobile?138:127)+116*(1-reveal)
  layer(cx,top,1,reveal*(1-focus),()=>{
    const height=mobile?180:110
    plate(-bar/2,-height/2,bar,height,40)
    paintIcon(pen,'search',-bar/2+52,0,mobile?36:46)
    const textLines=mobile?[query.slice(0,33),query.slice(33,63),query.slice(63)].filter(Boolean):[query]
    textLines.forEach((line,i)=>type(line.trim(),-bar/2+97,(i-(textLines.length-1)/2)*44,mobile?31:38))
  })
  const steps=[step(18.72,19.95),step(21.06,22.15),step(23.05,24.18)]
  const cols=mobile?[4,3,2,1]:[5,3,3,1]
  const widths=mobile?[180,236,352,752]:[315,475,498,1040]
  function slot(row,i){
    const index=groups[i].indexOf(row)
    if(index<0)return null
    const w=widths[i],h=w*(mobile?[.81,.75,.74,.75][i]:[.588,.527,.63,.62][i])
    const n=cols[i],count=Math.min(n,groups[i].length-Math.floor(index/n)*n)
    const x=cx+(index%n-(count-1)/2)*(w+(mobile?12:22))
    const y=(mobile?275:215)+h/2+Math.floor(index/n)*(h+18)+(i===2?55:i===3?64:0)
    return {x,y,w,h}
  }
  for(const row of [...groups[0]].sort((a,b)=>Number(a.featured)-Number(b.featured))){
    let {x,y,w,h}=slot(row,0)
    let visible=1
    for(const [i,progress] of steps.entries()){
      const next=slot(row,i+1)
      if(!next){visible=(1-progress)**3;break}
      x=mix(x,next.x,progress);y=mix(y,next.y,progress)
      w=mix(w,next.w,progress);h=mix(h,next.h,progress)
    }
    const start=pop(16.1+y*.00036,17.7+y*.00036)
    if(visible*start<.01)continue
    const over=hit(x-w/2,y-h/2,w,h,'component',groups[0].indexOf(row))
    layer(x,y+340*(1-start),over?1.035:1,visible*start*(1-focus),()=>{
      plate(-w/2-3,-h/2-3,w+6,h+6,12)
      ctx.translate(-w/2,-h/2)
      photoStudy(pen,row,art.collection,w,h,.44+.14*Math.sin(row.photo+o.clock))
    })
  }
  if(!o.live&&focus>0){
    const image=art.detail[t>28.56 ? 15 : Math.round(step(26.03,28.52)*14)]
    layer(cx,cy,.82+.18*focus,focus*(1-step(29.94,30.86)),()=>{
      ctx.drawImage(image,-825,-528,1650,1056)
    })
  }
}
