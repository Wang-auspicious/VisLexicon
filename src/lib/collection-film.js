import {jev,rule} from './skill-sequence.js'

const ink='#182c2c',teal='#245e61',serif='"Anthropic Serif", Georgia, serif'
const mix=(a,b,p)=>a+(b-a)*p
export const atlasTerms=[
  {name:'Before and after',key:'media/beforeafter'},
]
export const techniques=[
  ['Knockout type','ppt-tech-mask-knockout-text-003',80.78],
  ['Diagonal slices','ppt-tech-mask-diagonal-slices-004',82.74],
  ['Accordion reveal','ppt-tech-morph-accordion-panels-027',84.56]
]

function colorStudy(pen,image,w,h,ratio){
  const {ctx,tile,rect,center,dot}=pen
  ctx.save()
  rect(0,0,w,h,14)
  ctx.clip()
  tile(image,0,0,w,h,0)
  const split=w*ratio
  ctx.save()
  rect(0,0,split,h,0)
  ctx.clip()
  ctx.filter='grayscale(1)'
  tile(image,0,0,w,h,0)
  ctx.restore()
  rect(split-1.5,0,3,h,0,'white')
  dot(split,h/2,36,'white')
  for(const sign of [-1,1])for(const end of [-1,1]){
    rule(pen,split+sign*6,h/2+end*10,split+sign*16,h/2,ink,3)
  }
  for(const [i,label] of ['Mono','Color'].entries()){
    const x=i?w-103:103
    rect(x-70,30,140,56,28,'rgba(0,0,0,.58)')
    center(label,x,58,29,'white')
  }
  ctx.restore()
}

const sans='"Anthropic Sans",Arial,sans-serif'
const channels=[
  ['Sites','#0a7cff',6.48],
  ['Components','#00a896',17.99],
  ['Atlas','#7c3aed',66.65],
  ['Prompts','#e81c4f',70.45],
  ['PPT','#f28418',80.78],
  ['DESIGN.md','#a87954',87.47],
  ['Pages','#12b76a',94.08],
  ['Compare','#d946ef',102.63],
]

function wheel(pen,o){
  const {mobile:m,step,hit,show}=o
  const {layer,rect,stroke,type,ctx,dot}=pen
  const spin=1+step(61.65,62.92)+step(68.14,69.29)+step(78.57,79.71)+step(84.82,85.91)+step(88.26,89.33)
  const strength=show(61.54,62.4,88.7,89.47)
  const x=m?212:62,y=m?145:540
  const w=m?330:357,h=m?68:88
  const pulse=Math.sin((spin%1)*Math.PI)
  layer(x-100*(1-strength),y,1,strength,()=>{
    rect(0,-h/2,w,h,22,'#ebf3f4')
    stroke(0,-h/2,w,h,22,'#d4dfe0',1.7)
    channels.forEach(([name,color,time],i)=>{
      const a=(i-spin)*(m ? .58:.44)
      if(Math.abs(a)>=1.45)return
      const k=Math.cos(a),dy=Math.sin(a)*(m?139:251)
      const active=Math.abs(a)<(m ? .29:.22)
      const over=strength>.85&&k>.45&&hit(x,y+dy-h*k/2,w,h*k,'channel',time)
      layer(0,dy,1,Math.pow(k,1.6),()=>{
        ctx.scale(1,k)
        dot(40,0,11,color)
        type(name,73,0,m?34:38,sans,active||over?'#171b1a':'#626a6b',active?'700':'400','left',-.02)
      })
    })
    jev(pen,w+51+18*pulse,-6*pulse,m ? .95:1.08)
  })
}

// Each selection opens from the active row, occupying the entire viewing area.
// Only the settled frame registers interactive targets.
function reveal(pen,o,from,to,draw){
  const {mobile:m,t,step,pop}=o
  if(t<from||t>=to)return
  const e=pop(from,from+.97),exit=step(to-.49,to)
  const scale=.19+.81*e+.023*Math.sin(e*Math.PI)-.04*exit
  const x=mix(m?588:458,m?410:1187,e)+exit*140
  const y=mix(m?145:540,m?711:540,e)-exit*16
  const w=m?748:1256,h=m?817:900
  pen.layer(x,y,scale,e*(1-exit),()=>{
    draw({w,h,x,y,active:e>.99&&exit<.05})
  })
}

function atlas(pen,o,view){
  const {mobile:m,art,input,t,hit}=o
  const {layer,center}=pen
  const {w,x,y,active}=view
  const h=m?584:702
  const ratio=input.trace??(.5+.32*Math.cos((t-63.53)*1.75))
  center('Compare two versions of an image.',0,-h/2-71,m?45:53,ink,serif,'italic')
  layer(-w/2,-h/2,1,1,()=>colorStudy(pen,art.collection[0].image,w,h,ratio))
  center('Drag the divider to reveal the color.',0,h/2+55,m?32:30,teal,sans)
  if(active)hit(x-w/2,y-h/2,w,h,'atlas',0)
}

const examples=[
  [1,68.76,72.43,'Product packaging',['A vintage toy airplane','with worn paint and','a spinning propeller.']],
  [2,72.43,75.79,'Technical illustration',['Trace the path from','coffee beans to a','freshly brewed cup.']],
  [3,75.79,79.12,'Storybook art',['Keep the same hero','as the story moves','into a snowy forest.']],
]
function displayPrompt(pen,o,view,example){
  const [index,start,,title,lines]=example
  const {mobile:m,art,hit,pop}=o
  const {tile,type,center,layer}=pen
  const {w,h,x,y,active}=view
  const pic=art.collection[index].image
  const height=m?629:h
  const width=height*pic.width/pic.height
  const px=m?0:(w-width)/2,py=m?36:0
  tile(pic,px-width/2,py-height/2,width,height,7,19)
  if(m){
    center(title,0,-349,49,ink,serif,'italic')
    center('Open the image to read the prompt.',0,398,31,teal,sans)
  }else{
    const left=-w/2
    type(title,left,-188,35,sans,teal,'500')
    lines.forEach((line,i)=>layer(left,0,1,pop(start+.3+i*.13,start+1.03+i*.13),()=>{
      type(line,0,-76+69*i,55,serif,ink,'','left',-.025)
    }))
    type('Open the image to read the prompt.',left,200,30,sans,teal)
  }
  if(active)hit(x+px-width/2,y+py-height/2,width,height,'resource',index)
}

function slides(pen,o,view){
  const {t,mobile,art,step,hit}=o
  const {ctx,layer,tile,rect,center}=pen
  const {w,x,y,active}=view
  const h=w*9/16
  const stage=techniqueAt(t)
  const base=art.collection[4].image
  const guide=['Fill the letters with a photograph.','Slide the image in, one slice at a time.','Expand one panel to reveal the scene.'][stage]
  center(guide,0,-h/2-(mobile?85:65),mobile?40:49,ink,serif,'italic')
  const open=step(79.72,80.96)
  const font=(mobile?179:302)*(1+.23*open)
  if(t<82.53){
    const mask=document.createElement('canvas')
    mask.width=w;mask.height=Math.round(h)
    const c=mask.getContext('2d')
    c.font='bold '+font+'px '+serif
    c.textBaseline='middle';c.textAlign='center'
    c.fillText('Neon',w/2,h/2,w*.94)
    c.globalCompositeOperation='source-in'
    const k=Math.max(w/base.width,h/base.height)*(1+.08*open)
    const dw=base.width*k,dh=base.height*k
    c.drawImage(base,(w-dw)/2,(h-dh)*.68,dw,dh)
    layer(0,0,1,1-step(81.76,82.53),()=>ctx.drawImage(mask,-w/2,-h/2))
  }
  if(stage===1){
    ctx.save()
    rect(-w/2,-h/2,w,h,5)
    ctx.clip()
    for(let i=0;i<6;i++){
      const start=-w/2+w*i/5
      const p=step(81.29+i*.066,82.36+i*.066)
      ctx.save()
      ctx.beginPath();ctx.moveTo(start,-h/2);ctx.lineTo(start+w/5-8,-h/2)
      ctx.lineTo(start+w/5-8-h*.24,h/2);ctx.lineTo(start-h*.24,h/2)
      ctx.closePath();ctx.clip()
      tile(base,-w/2,-h/2+(i%2?1:-1)*(1-p)*h,w,h,0)
      ctx.restore()
    }
    ctx.restore()
  }else if(stage===2){
    const p=step(83.12,84.48)
    const strip=(w-24)/4
    let edge=-w/2
    for(const i of [5,4,1,3]){
      const width=strip*(i===4?1+1.74*p:1-.58*p)
      tile(art.collection[i].image,edge,-h/2,width,h,4)
      edge+=width+8
    }
  }
  center(techniques[stage][0],0,h/2+(mobile?76:60),mobile?36:32,teal,sans,'500')
  if(active)hit(x-w/2,y-h/2,w,h,'technique',stage)
}
export const techniqueAt=t=>t<81.34?0:t<83.02?1:2

function design(pen,o,view){
  const {mobile:m,art,pop,step,hit}=o
  const {layer,tile,type,rect,center}=pen
  const {w,x,y,active}=view
  center('Turn a reference into a design system.',0,m?-356:-402,m?41:52,ink,serif,'italic')
  const image=art.works[12].image
  const height=m?390:543,top=m?-286:-315
  tile(image,-w/2,top,w,height,7,12)
  const colors=['#f2efe9','#d99253','#353835','#171b19']
  const base=m?143:286
  const sw=m?183:137
  for(const [i,color] of colors.entries()){
    const f=pop(85.62+i*.095,86.53+i*.095)
    layer(-w/2+sw*i,base+38*(1-f),1,f,()=>{
      rect(0,0,sw-6,71,2,color)
      type(color.toUpperCase(),0,98,m?26:22,sans,ink)
    })
  }
  layer(m?-w/2:0,m?293:304,1,step(86.4,87.13),()=>{
    type('Aa',0,22,90,serif,ink)
    type('Anthropic Serif',155,18,39,serif,ink,'italic')
    rule(pen,0,61,m?w:607,61,'#afbfbd',1.5)
    type('Spacing',0,97,29,sans,teal)
    type('8     16     24     48',190,97,29,sans,ink)
  })
  if(active)hit(x-w/2,y+top,w,height+200,'system')
}

export function drawCollection(pen,o){
  reveal(pen,o,62.27,68.76,v=>atlas(pen,o,v))
  for(const example of examples)reveal(pen,o,example[1],example[2],v=>displayPrompt(pen,o,v,example))
  reveal(pen,o,79.12,85.36,v=>slides(pen,o,v))
  reveal(pen,o,85.36,89.03,v=>design(pen,o,v))
  wheel(pen,o)
}
