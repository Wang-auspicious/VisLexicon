import {rule} from './skill-sequence.js'

const ink='#182c2c',teal='#245e61',serif='"Anthropic Serif", Georgia, serif'
const mix=(a,b,p)=>a+(b-a)*p
export const atlasTerms=[
  {name:'Before and after',key:'media/beforeafter'},
  {name:'Zoom into card',key:'transition/zoomin'}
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

function displayPrompt(pen,o){
  const {t,mobile:m,cx,cy,step,pop,show,hit,art}=o
  const {layer,tile,title,type,center}=pen
  const product=art.collection[1]
  const layout=step(71.11,73.09)
  const spread=step(75.14,76.81)
  const alpha=show(68.52,69.36,78.65,79.4)
  const size=m?246:492
  const h=mix(mix(901,m?628:864,layout),size*1.5,spread)
  const w=h*2/3
  const x=cx+(m?0:434)*layout*(1-spread)+(m?821:1410)*(1-step(68.33,69.61))
  const y=cy+(m?187:0)*layout*(1-spread)
  layer(m?cx:cx-365,m?105:cy-189,1,show(72.02,73.15,75.03,75.58),()=>{
    title('Image prompts',0,0,m?62:87)
    const lines=m?['Create a collectible action figure of a','vintage-style toy propeller airplane','with rounded wings, a front-mounted','spinning propeller…']:
      ['Create a collectible action figure of a','vintage-style toy propeller airplane','with rounded wings, a front-mounted','spinning propeller, slightly worn','paint edges…']
    lines.forEach((line,i)=>layer(m?-307:-363,(m?78:135)+i*(m?43:58),1,pop(72.12+i*.109,72.99+i*.115),()=>{
      type(line,0,0,m?33:42,serif,ink,'','left',-.012)
    }))
  })
  const gap=size+(m?16:33)
  const items=[[2,'Infographic'],[1,'Packaging'],[3,'Illustration']]
  for(const [j,[index,label]] of items.entries()){
    const side=j-1
    const p=side?pop(side<0?75.69:76.52,side<0?76.99:77.53):1
    const xx=side?cx+side*gap+side*(1-p)*300:x
    const yy=side?cy+(1-p)*160:y
    const width=side?size:w,height=side?size*1.5:h
    layer(xx,yy,1,alpha*p,()=>{
      tile((side?art.collection[index]:product).image,-width/2,-height/2,width,height,9,22)
      layer(0,height/2+51,1,spread,()=>center(label,0,0,m?32:36,ink,serif,'italic'))
    },side*(1-p)*.075)
    if(t>69&&p>.7&&alpha>.5)hit(xx-width/2,yy-height/2,width,height,'resource',index)
  }
}

function slides(pen,o){
  const {t,cx,cy,mobile,art,step,show,hit}=o
  const {ctx,layer,tile,rect,title,center}=pen
  const w=mobile?750:1480,h=mobile?648:754
  const stage=techniqueAt(t)
  const progress=show(79.08,79.78,84.83,85.48)
  const base=art.collection[4].image
  layer(cx,cy,1,progress,()=>{
    center('Slide techniques',0,-h/2-61,mobile?39:37,teal)
    const open=step(79.65,80.98)
    const font=(mobile?165:325)*(1+.23*open)
    if(t<82.53){
      const mask=document.createElement('canvas')
      mask.width=w;mask.height=h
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
      rect(-w/2,-h/2,w,h,5)
      ctx.save();ctx.clip()
      for(let i=-1;i<6;i++){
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
      let x=-w/2
      for(const i of [5,4,1,3]){
        const width=strip*(i===4?1+1.74*p:1-.58*p)
        tile(art.collection[i].image,x,-h/2,width,h,4)
        x+=width+8
      }
    }
    title(techniques[stage][0],0,h/2+66,mobile?48:46)
    hit(cx-w/2,cy-h/2,w,h,'technique',stage)
  })
}
export const techniqueAt=t=>t<81.34?0:t<83.02?1:2

export function drawCollection(pen,o){
  const {layer,title,center,tile,rect,type}=pen
  const {t,cy,cx,mobile:m,step,pop,show,art,input,hit}=o
  if(t<69.61){
    const rise=pop(61.63,63.21),enter=step(63.61,64.85)
    const fade=1-step(68.22,69.18)
    const w=m?698:1035,h=m?636:701
    const ratio=input.trace??(.5+.32*Math.sin((t-64)*2))
    layer(cx-(m?821:1410)*step(68.18,69.38),cy,1,rise*fade,()=>{
      title('Visual Atlas',0,mix(0,-h/2-95,enter),mix(m?80:131,m?66:73,enter))
      if(enter>0)layer(-w/2,-h/2,1,enter,()=>{
        colorStudy(pen,art.collection[0].image,w,h,ratio)
      })
      if(enter>.1)center('Drag to compare',0,h/2+78,38,teal)
    })
    if(enter>.8&&fade>.95)hit(cx-w/2,cy-h/2,w,h,'atlas',0)
  }
  if(t>68.38&&t<79.92)displayPrompt(pen,o)
  if(t>78.94&&t<85.66)slides(pen,o)
  if(t>84.93){
    const p=show(85.33,85.94,88.33,89.46)
    const width=m?693:1440
    layer(cx,cy,1,p,()=>{
      title('Design skills',0,-390,m?73:88)
      center('Build a design system from a reference',0,-279,m?35:40,teal)
      const image=art.works[12].image
      const w=m?660:761,h=m?354:519
      const x=m?0:-334,y=m?-40:61
      tile(image,x-w/2,y-h/2,w,h,5,18)
      const colors=['#f2efe9','#d99253','#353835','#171b19']
      const left=m?-319:162
      const top=m?192:-103
      for(const [i,color] of colors.entries()){
        const f=pop(85.44+i*.12,86.61+i*.12)
        layer(left+126*i,top+38*(1-f),1,f,()=>rect(0,0,119,76,2,color))
      }
      layer(left,top+139,1,step(86.07,86.87),()=>{
        type('Aa',0,0,105,serif,ink)
        type('Anthropic Serif',190,0,40,serif,ink,'italic')
        rule(pen,0,79,492,79,teal)
        type('Spacing',0,129,32,serif,teal)
        type('8     16     24     48',200,129,33)
      })
      hit(cx-width/2,cy-345,width,814,'system')
    })
  }
}
