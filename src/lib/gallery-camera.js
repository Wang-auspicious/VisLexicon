import { createAquaLight } from './aqua-light.js'
import { drawSearch,filterSelection } from './component-search.js'
export {filterSelection}
import { drawComposerPlan } from './composer-drawing.js'

import { composerTime, drawPolish, drawUpgrade } from './skill-sequence.js'
import { drawPageStudy } from './page-study.js'
import { drawCollection } from './collection-film.js'

export const duration = 115
export const chapters = [
  [2.28,'Inspiration'],
  [6.48,'Curation'],
  [10,'Website'],
  [13.24,'Components'],
  [17.99,'UI components'],
  [20.28,'Dashboard'],
  [22.57,'Data views'],
  [24.75,'Interactive globe'],
  [28.03,'Details'],
  [32.72,'Taste Mode'],
  [composerTime.skill,'Run a skill'],
  [composerTime.start,'First draft'],
  [41.29,'Send icon'],
  [44.96,'Group tools'],
  [composerTime.live,'Live composer'],
  [53.6,'Blueprint'],
  [58.27,'Layers'],
  [63.88,'Atlas'],
  [66.25,'Halftone'],
  [68.75,'Cut paper'],
  [71.25,'Miniatures'],
  [73.75,'Drawing'],
  [76.25,'Refraction'],
  [78.75,'Watercolor'],
  [82.34,'Slides'],
  [87.47,'Design skills'],
  [90.24,'Page draft'],
  [94.08,'Page layout'],
  [98.25,'Selected work'],
  [102.63,'Compare'],
  [107.65,'Your collection'],
  [113.5,'Taste Mode'],
]
const ink='#10272a', teal='#07696f'
const white='#fff', subtle='#506668'
const serif='"Anthropic Serif", Georgia, serif', sans=serif
const tau=Math.PI*2
const mix=(a,b,k)=>a+(b-a)*k
const clamp=n=>Math.min(1,Math.max(n,0))
const ease=k=>k*k*(3-2*k)


// Cache actual glyph samples. Each particle follows a stable path so reversing
// the scroll reconstructs the same letter, including its counters.
function mistTitle() {
  const mask=document.createElement('canvas')
  mask.width=620; mask.height=196
  const m=mask.getContext('2d',{willReadFrequently:true})
  m.fillStyle=ink; m.font='115px '+serif; m.textAlign='center'; m.letterSpacing='-7px'
  m.fillText('Components',310,145,595)
  const data=m.getImageData(0,0,620,196).data
  const seeds=[]
  for(let y=0;y<196;y+=2)for(let x=0;x<620;x+=2){
    if(data[(y*620+x)*4+3]<100)continue
    const r=(Math.sin(x*34.77+y*9.21)*17805.51)%1
    seeds.push([x-310,y-98,r,.12+.36*x/620+.16*Math.sin(y*.035+x*.013)])
  }
  return (c,p)=>{
    c.save()
    const opacity=c.globalAlpha
    c.globalAlpha=opacity*(1-ease(clamp(p*2.45)))
    c.drawImage(mask,-310,-98)
    c.fillStyle=ink
    for(const [x,y,r,delay] of seeds) {
      const v=clamp((p-delay+.14*r)*1.52)
      const drift=Math.sin(.018*x+.007*y+v*6.1)
      c.globalAlpha=opacity*clamp(p*2.45)*(1-v)*.88
      c.fillRect(x+v*(drift*82+r*66),y-v*(195+r*144+drift*72),2.1+v,2.1+v)
    }
    c.restore()
  }
}

export function galleryCamera(ctx,works,art) {
  const hits=[]
  const water=createAquaLight()
  const subsets=[0,1,2,3].map(i=>filterSelection(art.search.rows,i))
  const dissolve=mistTitle()
  const work=i=>works[(i+works.length)%works.length]
  function layer(x,y,s,alpha,fn,angle=0) {
    if(s<=0 || alpha<=0) return
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(s,s)
    if(angle) ctx.rotate(angle)
    ctx.globalAlpha*=clamp(alpha)
    fn()
    ctx.restore()
  }
  function rect(x,y,w,h,r,col) {
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    if(col) {ctx.fillStyle=col;ctx.fill()}
  }
  function tile(pic,x,y,w,h,r=18,shadow=0) {
    ctx.save()
    if(shadow) {
      ctx.shadowBlur=shadow
      ctx.shadowOffsetY=shadow*.22
      ctx.shadowColor='rgba(22,57,60,.19)'
    }
    rect(x,y,w,h,r,white)
    ctx.shadowColor='transparent'
    ctx.clip()
    if(typeof pic==='function') {
      ctx.translate(x,y);ctx.scale(w/1920,h/1080)
      pic()
    } else {
      const k=Math.max(w/pic.width,h/pic.height)
      ctx.drawImage(pic,x+(w-pic.width*k)/2,y+(h-pic.height*k)/2,pic.width*k,pic.height*k)
    }
    ctx.restore()
  }
  function type(str,x,y,size,face=sans,color=ink,style='',align='left',spacing=-.028) {
    ctx.fillStyle=color;ctx.font=style+' '+size+'px '+face
    ctx.textBaseline='middle';ctx.textAlign=align
    ctx.letterSpacing=size*spacing*.72+'px'
    ctx.fillText(str,x,y)
    return ctx.measureText(str).width
  }
  function title(str,x,y,size,style='',color=ink) {
    return type(str,x,y,size,serif,color,style,'center',-.046)
  }
  function button(str,x,y,w,h,color=ink,fg=white,size=h*.49) {
    rect(x,y,w,h,h*.31,color)
    type(str,x+w/2,y+h*.53,size,sans,fg,'','center')
  }
  function dot(x,y,r,col) {
    ctx.fillStyle=col
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function mark(x,y,s,withDot=true) {
    for(let i=0;i<3;i++)rect(x,y+s*i*.24,s*(.9-i*.21),s*.135,s*.066,ink)
    if(withDot)dot(x+s*.8,y+s*.54,s*.11,teal)
  }

  function stroke(x,y,w,h,r,col,weight=2) {
    rect(x,y,w,h,r)
    ctx.strokeStyle=col;ctx.lineWidth=weight;ctx.stroke()
  }
  function center(str,x,y,size,color=ink,font=sans,style='') {
    return type(str,x,y,size,font,color,style,'center',-.026)
  }
  function plate(x,y,w,h,r=30,alpha=1) {
    ctx.save()
    ctx.shadowColor='rgba(29,85,90,.12)'
    ctx.shadowBlur=34;ctx.shadowOffsetY=14
    rect(x,y,w,h,r,'rgba(255,255,255,'+alpha+')')
    ctx.restore()
    stroke(x,y,w,h,r,'rgba(26,78,80,.12)',1.7)
  }
  const pen={ctx,layer,rect,stroke,button,plate,title,type,dot,center,tile,mark}
  const draw=(t,input={})=>{
    hits.length=0
    const {offset=0,vertical=0,pointer=null,drift=0,mobile=false,selected=0,live=false,clock=t}=input
    const W=mobile?820:1920,H=mobile?1160:1080,cx=W/2,cy=H/2
    const step=(a,b)=>ease(clamp((t-a)/(b-a)))
    const pop=(a,b)=>1-(1-clamp((t-a)/(b-a)))**4
    const show=(a,b,c,d)=>step(a,b)*(1-step(c,d))
    const hit=(x,y,w,h,action,index)=>{
      hits.push({x,y,w,h,action,index})
      return pointer && pointer.x>=x && pointer.x<x+w && pointer.y>=y && pointer.y<y+h
    }
    const options={t,clock,mobile,W,H,cx,cy,step,pop,show,hit,input,art,live,pointer}
    if(!live)water(ctx,W,H,t,.58+.14*Math.cos(.39*t))
    const paper=show(32.96,34.17,51.32,53.88)+show(61.54,62.55,88.64,89.96)*.97
    if(live){
      const bg=ctx.canvas.parentElement
      if(bg&&bg.style.getPropertyValue('--studio-light')!==String(1-paper))bg.style.setProperty('--studio-light',String(1-paper))
    }
    else if(paper>0)rect(0,0,W,H,0,'rgba(255,255,255,'+paper+')')
    const fly=step(2.9,4.74),zoom=step(7.86,9.57)
    const form=step(10.58,12.18)
    const orbitMotion=tau*step(2.65,5.12)+.119*(Math.min(8.45,t)-5.12)+drift
    function archive(fold,opacity,scale){
      const idle=clock*.92
      const lift=input.lift||0
      layer(cx+offset*24,cy-(mobile?60:38)+Math.sin(idle)*10,scale,opacity,()=>{
        const fan=(1-fold)*(.84+lift*.31)
        const swing=.025*Math.sin(idle)+offset*.07
        ctx.drawImage(art.pocket,-342,-199,684,479)
        const prints=[art.prints[1],art.prints[2],art.prints[0]]
        for(const [i,row] of prints.entries()){
          const side=[-1,1,0][i]
          const opening=fan*ease(clamp((1-fold)*2.05-i*.30))
          const x=side*(100+110*opening)+offset*18*i
          const y=42-(158+(i===2?49:9)+Math.sin(idle+2*i)*9)*opening
          layer(x,y,1,1,()=>{
            const w=i===2?281:238,h=300
            plate(-w/2-7,-h/2-7,w+14,h+14,7)
            tile(row.image,-w/2,-h/2,w,h,2)
          },side*(.033+.205*opening))
        }
        ctx.save()
        ctx.translate(0,278)
        ctx.transform(1.055,0,swing,.72-.17*lift-.08*fan,0,0)
        ctx.drawImage(art.pocket,-340,-471,680,478)
        type('taste-mode',-252,-120,62,serif,'#164c51','bold','left',-.052)
        mark(194,-143,63)
        ctx.restore()
      },-.027+Math.sin(idle)*.021+vertical*.018)
    }
    if(t<12.65){
      const count=mobile?8:12
      const frame=work(selected)
      if(t<4.6){
        if(live)hit(cx-405,cy-415,810,710,'open')
        const rise=pop(0,1.24)
        archive(1-step(.31,2.12),rise*(1-step(2.94,3.91)),(mobile?1.02:1.15)*(.81+.19*rise))
        layer(cx,cy+(mobile?332:380),1,pop(.66,1.95)*(1-step(2.85,3.57)),()=>{
          title('Find your next idea.',0,0,mobile?72:91)
        })
      }
      if(t>2.9){
        const cards=Array.from({length:count},(_,i)=>{
          const index=(i+selected-selected%count)%works.length
          const arrive=pop(2.98+i*.047,4.78+i*.047)
          const angle=Math.PI*.5+orbitMotion+tau*i/count
          const z=Math.sin(angle)
          const orbitX=(mobile?245:708)*Math.cos(angle)+offset*(16+14*z)
          const orbitY=(mobile?411:345)*z-.07*orbitX+vertical*20
          const main=selected===index
          const select=main?zoom:0
          const w=mix((mobile?240+z*24:320+z*47)*(.31+.69*arrive),mobile?738:1408,select)
          const x=cx+orbitX*arrive*(1-select)
          const y=cy+mix(0,orbitY,arrive)*(1-select)
          return {x,y,w,z,main,select,index,alpha:arrive*(main?1:1-zoom)}
        }).sort((a,b)=>(+a.main-+b.main)*zoom*5+a.z-b.z)
        layer(cx,cy,.83+.17*fly,show(3.54,4.97,7.92,9.1),()=>{
          title('Curation',0,-21,mobile?91:137)
          center('Selected websites',0,mobile?68:99,mobile?32:37,subtle)
        })
        for(const {x,y,w,main,select,index,alpha} of cards){
          if(alpha<.015)continue
          const item=work(index)
          const hover=live&&alpha>.7&&hit(x-w/2,y-w*.281,w,w*.562,select>.7?'source':'feature',index)
          layer(x,y,hover&&select<.6?1.07:1,alpha*(main?1-step(11.39,12.23):1),()=>{
            const h=w*.562
            const opening=main?form:0
            const width=mix(w,255,opening),height=mix(h,255,opening)
            ctx.save()
            rect(-width/2,-height/2,width,height,mix(12,Math.min(width,height)/2,opening))
            ctx.clip()
            const k=1+opening*1.45
            tile(item.image,-w*k/2,-h*k/2,w*k,h*k,7)
            ctx.restore()
            if(hover&&select<.3)button(item.name,-.45*w,h*.18,w*.9,42,ink,white,Math.min(23,w*1.31/item.name.length))
          })
        }
        if(form>0)layer(cx,cy,1,show(10.58,11.41,11.86,12.65),()=>{
          const r=mix(mobile?211:371,106,form)
          stroke(-r,-r,r*2,r*2,r,white,6)
          stroke(-r-11,-r-11,r*2+22,r*2+22,r+11,'#a1dcde',1.5)
        })
        if(zoom>.1)layer(cx,cy+(mobile?282:458),1,zoom*(1-step(10.33,11.27)),()=>title(frame.name,0,0,mobile?48:55))
      }
    }
    if(t>=11.86&&t<16.96){
      const rise=pop(11.86,13.18),smoke=step(13.56,16.81)
      layer(cx,cy+86*(1-rise)-smoke*302,(mobile ? .92:1.12)*(.58+.42*rise),rise*(1-step(16.56,16.95)),()=>dissolve(ctx,smoke))
    }
    if(t>14.9&&t<30.9)drawSearch(pen,options,subsets)
    if(t>30.27&&t<composerTime.plan){
      const move=show(33.35,37.6,37.65,39.15)*.047+show(45.35,48.85,48.85,51.19)*.035
      if(!live && move>0)layer(cx,cy,1+move,1,()=>{
        ctx.translate(-cx,-cy)
        drawPolish(pen,options)
      })
      else drawPolish(pen,options)
    }
    if(t>=composerTime.plan&&t<62.66)drawComposerPlan(pen,options)
    if(t>=61.31&&t<89.54)drawCollection(pen,options)
    if(t>88.31&&t<105.58){
      if(art.project)drawPageStudy(pen,options)
      else drawUpgrade(pen,options)
    }
    if(t>103.74){
      const grow=step(103.74,105.84)
      const gather=step(107.32,110.75)
      const fade=1-step(110.86,112.29)
      const spread=grow*(1-gather)
      const sources=[art.works[12],art.prints[1],art.prints[2],art.prints[3],art.works[3],art.prints[0],art.prints[4],art.prints[5]]
      for(const [i,row] of sources.entries()){
        const a=i*tau/sources.length+.16*clock
        const p=pop(103.75+i*.14,105.96+i*.14)
        const x=cx+Math.cos(a)*spread*(mobile?304:714)
        const y=cy+Math.sin(a)*spread*(mobile?430:331)
        const ratio=row.image.height/row.image.width
        const w=Math.min(mobile?154:258,(mobile?190:251)/ratio)*(1-.61*gather)
        const h=w*ratio
        layer(x,y+160*(1-p),p,fade*p,()=>{
          tile(row.image,-w/2,-h/2,w,h,8,18)
        },Math.sin(a)*.16+gather*.35)
      }
      const seal=pop(106.71,108.43)
      archive(gather,seal*fade,(mobile ? .48:.68)*seal)
      layer(cx,cy+178,1,show(105.72,106.94,108.28,109.32),()=>{
        title('Your collection',0,0,mobile?42:56)
      })
      const land=pop(111.55,113.28)
      layer(cx,cy,land*(mobile ? .98:1.44),land,()=>{
        mark(-275,-40,99,true)
        type('taste-mode',-174,0,98,serif,ink,'bold','left',-.053)
      })
      if(live&&land>.7)hit(0,0,W,H,'library')
    }
    return hits
  }
  return draw
}
