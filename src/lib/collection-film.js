import {rule} from './skill-sequence.js'
import {photoStudy} from './photo-search.js'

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

function displayPrompt(pen,o){
  const {t,mobile:m,cx,cy,step,pop,show,hit,art}=o
  const {layer,tile,title,type}=pen
  const garden=art.collection[1]
  const layout=step(71.11,73.09)
  const spread=step(75.14,76.81)
  const h=m?527:756
  const w=m?692:767
  const x=m?cx:cx+400*layout
  const y=m?cy+211*layout:cy+20
  const alpha=show(68.38,69.61,75.24,76.85)
  layer(x,y,1,alpha,()=>{
    const width=mix(m?605:866,w,layout)
    tile(garden.image,-width/2,-h/2,width,h,8,22)
  })
  if(t>69&&t<75.72)hit(x-w/2,y-h/2,w,h,'resource',1)
  layer(m?cx:cx-416,m?148:cy-196,1,layout*(1-spread),()=>{
    title('Image prompts',0,0,m?64:83)
    const lines=m?['Transform the reference garden photo','into a mountain hydrangea scene at dawn','on an overcast day, with a low angle','close up on the foreground clusters','of flowers…']:['Transform the reference garden photo','into a mountain hydrangea scene','at dawn on an overcast day, with','a low angle close up on the','foreground clusters of flowers…']
    lines.forEach((line,i)=>layer(m?-322:-339,(m?91:135)+i*(m?44:62),1,pop(71.78+i*.145,72.8+i*.15),()=>{
      type(line,0,0,m?32:40,serif,ink,'','left',-.012)
    }))
  })
  if(spread>0){
    const width=m?223:498
    const height=m?548:692
    const gap=width+(m?13:31)
    for(const [j,index] of [2,1,3].entries()){
      const p=pop(75.29+.195*j,76.89+.195*j)
      const xx=cx+(j-1)*gap
      layer(xx,cy+(1-p)*height*.51,1,p*(1-step(78.73,79.91)),()=>{
        tile(art.collection[index].image,-width/2,-height/2,width,height,7,16)
      })
      hit(xx-width/2,cy-height/2,width,height,'resource',index)
    }
  }
}

function slides(pen,o){
  const {t,cx,cy,mobile,art,step,show,hit}=o
  const {ctx,layer,tile,rect,title,center}=pen
  const w=mobile?750:1480,h=mobile?648:754
  const stage=techniqueAt(t)
  const progress=show(78.94,79.84,84.78,85.65)
  const base=art.collection[1].image
  layer(cx,cy,1,progress,()=>{
    center('Slide techniques',0,-h/2-61,mobile?39:37,teal)
    const open=step(79.65,80.98)
    const font=(mobile?165:325)*(1+.23*open)
    if(stage===0){
      const mask=document.createElement('canvas')
      mask.width=w;mask.height=h
      const c=mask.getContext('2d')
      c.font='bold '+font+'px '+serif
      c.textBaseline='middle';c.textAlign='center'
      c.fillText('Dawn',w/2,h/2,w*.94)
      c.globalCompositeOperation='source-in'
      c.drawImage(base,0,-open*75,w,h+180)
      ctx.drawImage(mask,-w/2,-h/2)
    }else if(stage===1){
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
    }else{
      const p=step(83.12,84.48)
      const strip=(w-24)/4
      let x=-w/2
      for(const i of [2,1,3,4]){
        const width=strip*(i===1?1+1.74*p:1-.58*p)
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
    const fade=1-step(68.38,69.61)
    const w=m?698:1255,h=m?564:651
    const ratio=input.trace??(.5+.32*Math.sin((t-64)*2))
    layer(cx,cy,1,rise*fade,()=>{
      title('Visual Atlas',0,mix(0,-h/2-95,enter),mix(m?80:131,m?66:73,enter))
      if(enter>0)layer(-w/2,-h/2,1,enter,()=>{
        photoStudy(pen,{layout:'split',photo:1,featured:true},art.collection,w,h,ratio)
      })
      if(enter>.1)center('Drag to compare',0,h/2+78,38,teal)
    })
    if(enter>.8)hit(cx-w/2,cy-h/2,w,h,'atlas',0)
  }
  if(t>68.38&&t<79.92)displayPrompt(pen,o)
  if(t>78.94&&t<85.66)slides(pen,o)
  if(t>84.93){
    const p=show(84.93,85.78,88.33,89.46)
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
