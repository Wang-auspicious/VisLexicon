import { createAquaLight } from './aqua-light.js'
import { createOpticalSpecimen, opticalSpecimen } from './optical-specimen.js'
import { drawComposerPlan } from './composer-drawing.js'

import { drawPolish, drawUpgrade, paintIcon } from './skill-sequence.js'
import { drawCollection } from './collection-film.js'

export const duration = 108
export const chapters = [
  [2.28,'Inspiration'],
  [6.48,'Curation'],
  [10,'Website'],
  [13.24,'Library'],
  [18.6,'Explore effects'],
  [21.85,'Light'],
  [24.75,'Lens'],
  [28.03,'Lens settings'],
  [32.72,'Taste Mode'],
  [36.28,'New prompt'],
  [39.44,'Command'],
  [43.06,'Icons'],
  [46.7,'References'],
  [49.32,'Live composer'],
  [53.6,'Blueprint'],
  [58.27,'Layers'],
  [62.88,'Atlas'],
  [66.65,'Stroke drawing'],
  [70.45,'Typography'],
  [74.33,'Image prompts'],
  [78.17,'Images'],
  [82.34,'Slides'],
  [86.45,'Skills'],
  [90.24,'Page draft'],
  [94.08,'Page layout'],
  [98.25,'Selected work'],
  [102.63,'Compare'],
  [106.62,'Taste'],
]
const ink='#10272a', teal='#07696f'
const white='#fff', subtle='#506668'
const serif='"Anthropic Serif", Georgia, serif', sans=serif
const tau=Math.PI*2
const mix=(a,b,k)=>a+(b-a)*k
const clamp=n=>Math.min(1,Math.max(n,0))
const ease=k=>k*k*(3-2*k)


export function filterSelection(rows,level) {
  if(level===0)return rows
  const library=rows.filter(r=>r.group==='Optics')
  return level===1 ? library : library.filter(r=>r.id===opticalSpecimen.id)
}

// Cache actual glyph samples. Each particle follows a stable path so reversing
// the scroll reconstructs the same letter, including its counters.
function mistTitle() {
  const mask=document.createElement('canvas')
  mask.width=620; mask.height=196
  const m=mask.getContext('2d',{willReadFrequently:true})
  m.fillStyle=ink; m.font='165px '+serif; m.textAlign='center'; m.letterSpacing='-7px'
  m.fillText('Library',310,145)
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
  let specimen
  function getOptic(){
    if(specimen===undefined)specimen=createOpticalSpecimen()
    return specimen
  }
  const subsets=[0,1,2].map(i=>filterSelection(art.search.rows,i))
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
    const {rows}=art.search
    const fly=step(2.9,4.74),zoom=step(7.86,9.57)
    const form=step(10.58,12.18)
    const orbitMotion=tau*step(2.65,5.12)+.119*(Math.min(8.45,t)-5.12)+drift
    if(t<12.65){
      const count=mobile?8:12
      const frame=work(selected)
      const fan=step(.12,1.9)
      const idle=clock*.97
      const prints=[work(12),work(11),work(0),work(4),work(3)]
      const countIn=mobile?3:5
      const size=mobile?412:543
      const cY=cy-(mobile?108:64)
      if(t<4.8){
        const hover=live&&hit(cx-(mobile?388:781),cY-305,mobile?776:1562,682,'open')
        const lift=input.lift??Number(!!hover)
        for(let n=countIn-1;n>=0;n--){
          const i=[0,-1,1,-2,2][n],side=Math.sign(i),off=Math.abs(i)
          const spread=fan*(1+lift*.125)
          const w=size*(1-off*.062)
          const h=w*.562
          const intro=pop(.05+n*.064,1.34+n*.11)
          const a=Math.sin(idle+n)*.017+spread*i*.113+vertical*.026
          const x=cx+i*(mobile?157:253)*spread+offset*(52-14*off)
          const y=cY+off*off*(mobile?58:28)*fan+Math.sin(idle*1.45+n)*12+vertical*(45-11*off)-lift*(60-off*34)
          const out=step(2.88+.061*n,3.93+.074*n)
          layer(x,y+92*(1-intro)-85*out,(.76+.24*intro)*(1-.45*out),intro*(1-out),()=>{
            const r=12+(1-intro)*h*.48
            plate(-w/2-7,-h/2-7,w+14,h+14,r+5)
            tile(prints[(n+2)%5].image,-w/2,-h/2,w,h,r)
          },a+out*side*.43)
        }
        layer(cx,cy+(mobile?248:317)+47*(1-fan),1,pop(.46,1.54)*(1-step(2.85,3.62)),()=>{
          title('Find your next idea.',0,0,mobile?70:98)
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
    const search=pop(15.69,17.35)
    const choose=step(24.94,26.46)
    const refine=step(19.48,21.24),narrow=step(22.79,24.28)
    const level=t<20.54?0:t<23.76?1:2
    const barY=mobile?135:134,barW=mobile?756:1494
    const phrases=['Show me an effect',' that bends light',' like a lens under my cursor.']
    const phrase=phrases.map((v,i)=>v.slice(0,Math.floor(v.length*step([16.06,19.23,22.26][i],[17.56,20.68,23.88][i])))).join('')
    if(t>15.69&&t<30.86){
      const top=barY+mix(261,0,search)
      layer(cx,top,.72+.28*search,search*(1-choose),()=>{
        const h=mobile?172:118
        plate(-barW*.5,-h/2,barW,h,h*.32,.97)
        paintIcon(pen,'search',-barW*.5+62,0,50,1,ink)
        const words=mobile&&phrase.length>34?[phrase.slice(0,34),phrase.slice(34).trim()]:[phrase]
        for(const [j,str] of words.entries()){
          const py=(j-(words.length-1)/2)*46
          const length=type(str,-barW*.5+114,py,mobile?32:42)
          if(j===words.length-1&&Math.cos(t*8)>.02)rect(-barW*.5+118+length,py-21,2,42,0,teal)
        }
      })
      if(choose<.25)hit(cx-barW*.5,top-65,barW,130,'filter',Math.min(2,level+1))
      function slot(row,stage){
        const group=subsets[stage]
        const i=group.indexOf(row)
        if(i<0)return null
        const cols=mobile?[3,2,1][stage]:[4,3,1][stage]
        const w=mobile?[233,351,732][stage]:[398,503,1048][stage]
        const h=w*(mobile?[.56,.5,.69][stage]:.47)+(mobile?49:56)
        const n=Math.min(cols,group.length)
        const rowSize=Math.min(n,group.length-Math.floor(i/cols)*cols)
        const x=cx+(i%cols-(rowSize-1)/2)*(w+(mobile?17:26))
        const y=(mobile?270:230)+Math.floor(i/cols)*(h+22)+h/2+[0,26,55][stage]
        return {x,y,w,h}
      }
      const renderOrder=rows.map((row,i)=>({row,i})).sort((a,b)=>+(a.row.id===opticalSpecimen.id)-+(b.row.id===opticalSpecimen.id))
      for(const {row,i} of renderOrder){
        const a=slot(row,0),b=slot(row,1)??a,c=slot(row,2)??b
        const value=key=>mix(mix(a[key],b[key],refine),c[key],narrow)
        const enter=pop(17.01+i*.077,17.7+i*.077)
        const chosen=row.id===opticalSpecimen.id
        const alpha=enter*(subsets[1].includes(row)?1:(1-refine)**2)*(chosen?1:(1-narrow)**2)
        if(alpha<.01)continue
        const x=value('x'),y=value('y')+(1-enter)*106
        const w=value('w'),h=value('h')
        const hover=alpha>.7&&live&&choose<.4&&hit(x-w/2,y-h/2,w,h,chosen?'optical':'component',i)
        const scale=(.72+.28*enter)*(hover&&choose<.1?1.034:1)
        const open=input.inspector==='lens'
        const side=mobile?0:live?(open?Math.min(550,340/(input.zoom||1)):0):448
        const pw=mix(w,mobile?764:Math.min(1516,1760-side),choose)
        const ph=mix(h,mobile?737:839,choose)
        const shutter=step(29.24,30.75)
        const destY=mix(y,cy-(mobile?117:0),choose)
        const destX=x-side/2*choose
        const u=pointer&&live?{x:clamp((pointer.x-destX)/pw+.5),y:clamp((pointer.y-destY)/ph+.5)}:{x:.53+.19*Math.sin((live?clock:t)*1.5),y:.49+.19*Math.cos((live?clock:t)*1.33)}
        const val=input.value??mix(.3,.86,step(26.63,28.43))
        layer(mix(destX,cx,shutter),mix(destY,cy,shutter),scale,alpha*(1-step(30.28,30.85)),()=>{
          const bar=mix(mobile?45:54,80,choose)
          const height=ph-bar
          const origin=-ph/2
          if(shutter>0){
            const r=mix(pw,208,shutter),v=mix(ph,208,shutter)
            rect(-r/2,-v/2,r,v,shutter*Math.min(r,v)/2)
            ctx.clip()
          }
          plate(-pw/2,origin,pw,ph,18)
          ctx.save()
          rect(-pw/2,origin,pw,height,16)
          ctx.clip()
          if(chosen){
            const optic=getOptic()
            if(optic)optic.draw(ctx,-pw/2,origin,pw,height,live?clock:t,val,u,input.subject??work(selected).image)
            else tile(row.image,-pw/2,origin,pw,height,8)
          }else{
            const focus=['Apple Watch Ultra','Liquid Glass Card','Flight Status Card','Liquid Orb','Anatomy Spot Plate Figure','Stacked Pages Variant','Marbled Paper'].includes(row.name)
            const factor=focus?Math.min(pw/row.image.width,height/row.image.height):Math.max(pw/row.image.width,height/row.image.height)
            const iw=row.image.width*factor*(focus?1:1.19),ih=row.image.height*factor*(focus?1:1.19)
            if(focus)ctx.drawImage(row.image,0,0,1,1,-pw/2,origin,pw,height)
            ctx.drawImage(row.image,-iw/2,origin+(height-ih)/2,iw,ih)
          }
          ctx.restore()
          const caption=row.name.replace('Anatomy Spot Plate Figure','Spot Plate').replace('Stacked Pages Variant','Stacked Pages')
          type(caption,-pw/2+13,ph/2-bar*.48,mix(mobile?21:24,39,choose),serif,ink)
          if(!mobile||pw>470)type(row.library.replace('wheresryan22/anatomy','Anatomy').replace('Codecademy/gamut','Gamut'),pw/2-18,ph/2-bar*.48,mix(19,30,choose),serif,subtle,'','right')
          if(hover&&choose<.5)stroke(-pw/2,origin,pw,ph,21,teal,3)
        })
        if(chosen&&choose>.1&&!live)layer(1619+310*(1-choose),cy,1.43,choose*(1-step(28.97,29.72)),()=>{
          plate(-150,-96,300,192,28,.95)
          type('Shader Lens Blur',-129,-61,19)
          type('Cult UI',-129,-34,15,serif,subtle)
          rect(-131,5,262,44,10,'#eef0f0')
          rect(-131,5,val*262,44,10,'#d5dada')
          type('Hover strength',-118,27,15)
          type(val.toFixed(2),118,27,14,serif,ink,'','right')
        })
      }
    }
    if(t>30.27&&t<51.45)drawPolish(pen,options)
    if(t>50.61&&t<62.66)drawComposerPlan(pen,options)
    if(t>=61.31&&t<89.54)drawCollection(pen,options)
    if(t>88.31&&t<105.58)drawUpgrade(pen,options)
    if(t>105.18){
      const land=pop(105.18,106.77)
      layer(cx,cy,(.75+.25*land)*(mobile ? .98:1.44),land,()=>{
        mark(-275,-40,99,true)
        type('taste-mode',-174,0,98,serif,ink,'bold','left',-.053)
      })
      if(live)hit(0,0,W,H,'library')
    }
    return hits
  }
  draw.destroy=()=>specimen?.destroy()
  return draw
}
