import { createAquaLight } from './aqua-light.js'
import { createOpticalSpecimen, opticalSpecimen } from './optical-specimen.js'
import { drawComposerPlan } from './composer-drawing.js'

import { drawSkills, drawPolish, drawUpgrade } from './skill-sequence.js'

export const duration = 100
export const chapters = [
  [2.36,'Archive'],
  [7.2,'Curation'],
  [12.4,'Site preview'],
  [15.97,'Library'],
  [19.94,'Components'],
  [22.4,'Optics'],
  [24.78,'Lens blur'],
  [27.5,'Live effect'],
  [32.14,'Taste Mode'],
  [35.4,'Composer draft'],
  [38.9,'Input chip'],
  [40.73,'Command card'],
  [44.2,'Animated icons'],
  [46.2,'References'],
  [49.69,'Prompt'],
  [56.31,'Blueprint'],
  [61.2,'Exploded view'],
  [66.45,'Visual Atlas'],
  [69.78,'Live composer'],
  [72.85,'Website draft'],
  [74.35,'Unslop'],
  [76.29,'Direction'],
  [79.78,'Grid'],
  [83.52,'Upgrade'],
  [86.18,'Scroll trace'],
  [91.5,'Compare'],
  [94.86,'Website'],
  [98.8,'taste-mode'],
]
const ink='#10272a', teal='#07696f'
const white='#fff', subtle='#506668'
const serif='"Times New Roman", serif', sans='Arial, sans-serif'
const tau=Math.PI*2
const mix=(a,b,k)=>a+(b-a)*k
const clamp=n=>Math.min(1,Math.max(n,0))
const ease=k=>k*k*(3-2*k)
const mono='"Courier New",monospace'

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
  m.fillStyle=ink; m.font='170px '+serif; m.textAlign='center'; m.letterSpacing='-7px'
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
    ctx.letterSpacing=size*spacing+'px'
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
  const pen={ctx,layer,rect,stroke,button,plate,title,type,dot,center,tile}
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
    const intensity=.48+.34*show(13.05,16.92,26.3,31.2)+.23*step(68,78)
    if(!live) water(ctx,W,H,t,intensity)
    if(t<.12) rect(0,0,W,H,0,'rgba(249,252,252,'+(1-step(0,.12))+')')
    let focus
    const aim=(x,y,r)=>{focus={x,y,r}}
    if(t<4.45) {
      ctx.save()
      const heroScale=mobile ? .41 : 1
      ctx.translate(cx-960*heroScale,cy-heroScale*(mobile?655:540))
      ctx.scale(heroScale,heroScale)
      const spring=p=>1-Math.exp(-6*p)*Math.cos(8*p)
      const open=step(2.63,3.83), away=step(3.32,4.23)
      const hovering=live && hit(cx-410,cy-412,820,770,'open')
      const breath=live ? clock*1.05 : t*1.53
      const tilt=Math.sin(breath)*.04+offset*.1
      const size=(mobile?2.02:1.07)*(1-open*.23)
      const dx=960+offset*17, dy=(mobile?540:563)+Math.sin(breath)*12+vertical*15
      const lift=input.lift??(hovering?1:0)
      const flap=Math.cos(.61+lift*.38+open*.75+Math.sin(breath)*.079)
      const text=pop(.7,1.69)*(1-step(2.97,3.5))
      layer(960,540,1,text,()=>{
        if(mobile){
          title('A visual lexicon.',0,997-80*text,159)
        }else{
          title('A visual',-623-105*(1-text),0,118)
          title('lexicon.',611+105*(1-text),0,115,'italic')
        }
      })
      const start=pop(0,.86)
      layer(dx,dy+110*(1-start),size*(.78+.22*start),1-away,()=>{
        ctx.transform(1,tilt*.18,-tilt*.31,1,0,0)
        // The pocket hinges about its bottom. Prints rise independently
        // behind the front face, following the same path in reverse on scroll.
        const shadow=ctx.createRadialGradient(0,0,0,0,0,348)
        shadow.addColorStop(0,'rgba(10,96,97,.22)')
        shadow.addColorStop(1,'rgba(10,96,97,0)')
        ctx.save();ctx.translate(0,305);ctx.scale(1,.125)
        rect(-354,-354,708,708,0,shadow)
        ctx.restore()
        const folder=art.folder
        ctx.save()
        ctx.shadowColor='rgba(14,73,75,.21)';ctx.shadowOffsetY=23;ctx.shadowBlur=40
        ctx.drawImage(folder,-323,-209,646,463)
        ctx.restore()
        const prints=[
          [art.search.rows[0].image,-125,-.24,342,402],
          [work(12).image,105,.25,343,389],
          [art.search.rows[2].image,3,.027,299,352],
        ]
        for(const [i,[pic,cx,angle,w,h]] of prints.entries()) {
          const fan=spring(clamp((t-.22-i*.144)/1.48))
          const depth=i===2?1.12:1
          const shift=Math.sin(breath+i*2.08)*15
          const x=(cx+offset*(22+11*i))*(fan+.49*lift+open*2)
          const y=22-(105+shift+lift*(i===2?147:81))*fan*depth-open*272+vertical*23
          layer(x,y,1,1-step(3.22+i*.08,3.85+i*.07),()=>{
            ctx.shadowColor='rgba(4,37,40,.21)'
            ctx.shadowOffsetY=4;ctx.shadowBlur=17
            rect(-w/2,-h/2,w,h,13,white)
            ctx.shadowColor='transparent'
            tile(pic,-w/2+10,-h/2+10,w-20,h-35,6)
          },angle*fan*(1+lift*.66+open)+tilt*(1+i*.25)+shift*.0034)
        }
        ctx.save()
        ctx.translate(0,252)
        ctx.transform(1+.053*(1-flap),0,-tilt*.24,Math.max(.06,flap),0,0)
        ctx.shadowColor='rgba(12,90,97,.18)';ctx.shadowBlur=14
        ctx.drawImage(folder,-329,-464,658,468)
        ctx.shadowColor='transparent'
        type('taste-mode',-242,-93,64,serif,'#125357','bold','left',-.065)
        mark(189,-114,60,false)
        const sheen=ctx.createLinearGradient(-310,-188,310,-192)
        const spec=.5+.36*Math.sin(breath+offset)
        sheen.addColorStop(0,'rgba(255,255,255,0)')
        sheen.addColorStop(spec,'rgba(255,255,255,.22)')
        sheen.addColorStop(1,'rgba(255,255,255,0)')
        rect(-300,-359,600,316,32,sheen)
        ctx.restore()
      },tilt*.48)
      ctx.restore()
    }
    // A slow orbit, then one selected work travels out of its original slot.
    const outOfFolder=step(3.3,5.2), zoom=step(9.36,11.41), fold=step(13.42,15.23)
    let guideX=cx+(mobile?201:247),guideY=cy+(mobile?88:213)
    if(t<15.32) {
      const count=mobile?6:9
      const angle=(Math.min(10,t)-6)*.081+drift
      const cards=Array.from({length:count},(_,i)=>{
        const arrival=pop(3.47+i*.083,5.5+i*.083)
        const theta=Math.PI*.5+angle+tau*i/count
        const z=Math.sin(theta)
        const dx=(mobile?245:697)*Math.cos(theta)+offset*(17+14*z)
        const dy=(mobile?405:339)*z-.083*dx+vertical*26
        const width=mobile?275+z*35:371+z*59
        const primary=(selected%count)===i
        const select=primary?zoom:0
        const x=cx+dx*arrival*(1-select)
        const y=cy+mix(186,dy,arrival)*(1-select)-select*49-fold*(mobile?480:628)
        const w=mix(width*(.28+.72*arrival),mobile?747:1244,select)
        return {x,y,z,i,w,primary,alpha:arrival*(primary?1-fold:1-zoom),select}
      })
      cards.sort((a,b)=>(+a.primary-+b.primary)*zoom*4+a.z-b.z)
      const target=cards.find(o=>o.primary)
      if(t>=3.3){
        guideX=mix(guideX,target.x-target.w*.5+12,outOfFolder)
        guideY=mix(guideY,target.y+target.w*.281+5,outOfFolder)
      }
      layer(cx,cy,1,show(4.48,5.55,9.23,10.63),()=>{
        title('Curation',0,-18,mobile?105:139)
        center('Curated websites',0,mobile?75:94,mobile?32:34,subtle)
      })
      for(const {i,x,y,w,alpha,select,primary} of cards) {
        if(alpha<.015)continue
        const rowIndex=(i+selected-selected%count)%works.length
        const item=work(rowIndex)
        const hover=live&&alpha>.65&&hit(x-w/2,y-w*.281,w,w*.562,select>.8?'source':'feature',rowIndex)
        layer(x,y,hover&&select<.6?1.055:1,alpha,()=>{
          tile(item.image,-w/2,-w*.281,w,w*.562,15,hover?34:18)
          if(hover&&select<.6)button(item.name,-.44*w,.124*w,w*.88,39,ink,white,Math.min(22,w*1.48/item.name.length))
          if(primary && select>.01)layer(0,0,1,select,()=>{
            type(item.name,-w*.5,w*.281+80,mobile?49:51,serif)
            const domain=new URL(item.source).hostname.replace(/^www\./,'')
            type(domain+'  ↗',w*.5,w*.281+80,mobile?26:29,sans,teal,'','right')
          })
        })
        if(primary&&select>.8)hit(x-w*.5,y+w*.281,w,125,'source',rowIndex)
      }
      if(zoom>0&&fold<1)layer(cx,cy-(mobile?367:469)-fold*250,1,zoom*(1-fold),()=>{
        center('CURATION     /     '+String(selected+1).padStart(2,'0')+'   OF   '+works.length,0,0,24,subtle,mono)
      })
    }

    // Independent glyph particles lift out at the same edge that receives
    // the search field. Both effects are a function of scroll time.
    const barY=mobile?167:154, barW=mobile?738:1140
    const left=cx-barW/2+64
    if(t>13.78&&t<18.72){
      const rise=pop(13.78,15.42), smoke=step(15.36,18.55)
      layer(cx,cy+(1-rise)*740-smoke*306,mobile ? .94:1.14,rise*(1-step(18.12,18.63)),()=>dissolve(ctx,smoke))
    }
    const search=pop(17.31,18.91)
    const choose=step(24.88,26.35)
    const refine=step(20.13,21.49)
    const narrow=step(22.82,24.04)
    const {rows}=art.search
    const current=input.filter??(t<20.82?0:t<23.44?1:2)
    const p1=input.filter==null?refine:+(current>=1)
    const p2=input.filter==null?narrow:+(current===2)
    const galleryScale=mix(1,.925,choose)
    if(t>17.31&&t<29.91){
      const top=barY+mix(242,0,search)
      layer(cx,top,(.81+.19*search)*galleryScale,search*(1-choose),()=>{
        center('Selected components',0,-86,32,ink)
        plate(-barW*.5,-54,barW,108,54,.98)
        const prefix=['All components','Optics','Optics   /   Lens blur'][current]
        type(prefix,-barW*.5+117,3,mobile?36:42)
        type(String(subsets[current].length),barW*.5-47,3,39,mono,teal,'','right')
      })
      if(choose<.25)hit(cx-barW/2,top-54,barW,108,'filter',(current+1)%3)
      function slot(row,stage) {
        const group=subsets[stage]
        const index=group.indexOf(row)
        if(index<0)return null
        const cols=mobile?[3,2,1][stage]:[4,3,1][stage]
        const w=mobile?[228,343,734][stage]:[388,496,977][stage]
        const h=w*(mobile?[.56,.49,.69][stage]:.472)+(mobile?49:56)
        const n=Math.min(cols,group.length)
        const x=cx+(index%cols-(n-1)/2)*(w+(mobile?19:31))
        const y=(mobile?263:258)+Math.floor(index/cols)*(h+21)+h/2+[0,47,64][stage]
        return {x,y,w,h}
      }
      const renderOrder=rows.map((row,i)=>({row,i})).sort((a,b)=>+(a.row.id===opticalSpecimen.id)-+(b.row.id===opticalSpecimen.id))
      for(const {row,i} of renderOrder) {
        const a=slot(row,0),b=slot(row,1)??a,c=slot(row,2)??b
        const value=key=>mix(mix(a[key],b[key],p1),c[key],p2)
        const enter=pop(18.31+i*.081,18.92+i*.081)
        const chosen=row.id===opticalSpecimen.id
        const alpha=enter*(subsets[1].includes(row)?1:(1-p1)**2)*(chosen?1:(1-p2)**2)
        if(alpha<.01)continue
        const x=value('x'),y=value('y')+(1-enter)*129
        const w=value('w'),h=value('h')
        const hover=alpha>.7&&live&&choose<.5&&hit(x-w/2,y-h/2,w,h,chosen?'optical':'component',i)
        const scale=(.72+.28*enter)*(hover&&choose<.1?1.034:1)
        const pw=mix(w,mobile?773:1520,choose)
        const ph=mix(h,mobile?849:864,choose)
        const fade=1-step(28.81,29.86)
        const destY=mix(y,cy-8,choose)
        layer(x,destY,scale*mix(1,.68,1-fade),alpha*fade,()=>{
          const bar=mix(mobile?45:54,90,choose)
          const height=ph-bar
          const origin=-ph/2
          plate(-pw/2,origin,pw,ph,21)
          ctx.save()
          rect(-pw/2,origin,pw,height,18)
          ctx.clip()
          if(chosen){
            rect(-pw/2,origin,pw,height,0,'#070b13')
            const u=pointer?{x:clamp((pointer.x-x)/pw+.5),y:clamp((pointer.y-destY-origin)/height)}:{x:.49+.245*Math.sin((live?clock:t)*1.5),y:.49+.22*Math.cos((live?clock:t)*1.33)}
            const {min,max}=opticalSpecimen
            const val=input.value??mix(min,max,step(25.14,28.57))
            const optic=getOptic()
            if(optic)optic.draw(ctx,-pw/2,origin,pw,height,live?clock:t,val,u,input.subject??work(selected).image)
            else tile(row.image,-pw/2,origin,pw,height,8)
          } else {
            // Crop only the sandbox gutters. The original visual stays at its aspect ratio.
            const focus=['Apple Watch Ultra','Liquid Glass Card','Flight Status Card','Liquid Orb','Anatomy Spot Plate Figure','Stacked Pages Variant','Marbled Paper'].includes(row.name)
            const pad=focus?0:.19
            const factor=focus?Math.min(pw/row.image.width,height/row.image.height):Math.max(pw/row.image.width,height/row.image.height)
            const iw=row.image.width*factor*(1+pad),ih=row.image.height*factor*(1+pad)
            if(focus)ctx.drawImage(row.image,0,0,1,1,-pw/2,origin,pw,height)
            ctx.drawImage(row.image,-iw/2,origin+(height-ih)/2,iw,ih)
          }
          ctx.restore()
          const labelSize=mobile?23:24
          const caption=row.name.replace('Anatomy Spot Plate Figure','Spot Plate').replace('Stacked Pages Variant','Stacked Pages')
          type(caption,-pw/2+13,ph/2-bar*.48,mix(labelSize,38,choose),sans,ink,'500')
          if(!mobile||pw>470)type(row.library.replace('wheresryan22/anatomy','Anatomy').replace('Codecademy/gamut','Gamut'),pw/2-20,ph/2-bar*.48,mix(21,31,choose),sans,subtle,'','right')
          if(hover&&choose<.5)stroke(-pw/2,origin,pw,ph,21,teal,3)
          if(choose>0&&!live)layer(0,ph/2-45,1,choose,()=>{
            const q=step(25.14,28.57)
            type('Hover strength',-190,1,25,sans,teal,'','right')
            rect(-149,-4,340,8,4,'#ccdfe0')
            rect(-149,-4,Math.max(6,q*340),8,4,teal)
            type(q.toFixed(2),229,1,24,mono,teal)
          })
        })
      }
    }
    const options={t,clock,mobile,W,H,cx,cy,step,pop,show,hit,aim,input,art,live,pointer}
    if(t>=28.72&&t<34.82)drawSkills(pen,options)
    if(t>=34.04&&t<50)drawPolish(pen,options)
    if(t>=50&&t<71.97)drawComposerPlan(pen,{
      ...options,t:t-20,
      step:(a,b)=>step(a+20,b+20),pop:(a,b)=>pop(a+20,b+20),show:(a,b,c,d)=>show(a+20,b+20,c+20,d+20),
    })
    if(t>=70.9&&t<97.16)drawUpgrade(pen,options)
    if(t>96.14){
      const land=pop(96.14,98.15)
      layer(cx,cy,land*(mobile ? .98:1.35),land,()=>{
        mark(-268,-39,98,false)
        type('taste-mode',-165,-5,99,serif,ink,'bold','left',-.055)
        center('VisLexicon',0,96,34,teal)
      })
      if(live)hit(0,0,W,H,'library')
    }

    // A single piece of aqua glass carries focus between scenes. Use a
    // continuous path, including the join from the lens into the CAD pen.
    const path=[
      [0,guideX,guideY,8],[13.56,guideX,guideY,10],
      [14.88,cx+218,cy+135,15],[16.65,cx+241,cy-190,19],
      [18.84,left,barY,24],[22.8,left,barY,24],
      [24.13,mobile?cx+315:cx+418,mobile?840:756,16],
      [25.3,mobile?cx+315:cx+418,mobile?840:756,16],
      [26.23,cx-149,cy+379,11],[28.57,cx+191,cy+379,11],
      [95.45,cx+202,cy+70,12],
      [98.15,cx-189.6*(mobile ? .98:1.35),cy+14*(mobile ? .98:1.35),11],
    ]
    let [,gx,gy,gr]=path[0]
    for(let i=1;i<path.length;i++){
      const [at,px,py,radius]=path[i]
      const p=step(path[i-1][0],at)
      gx=mix(gx,px,p);gy=mix(gy,py,p)-4*p*(1-p)*Math.min(84,Math.abs(gy-py)*.36)
      gr=mix(gr,radius,p)
      if(p<1)break
    }
    if(focus){
      const follow=show(28.72,30.01,95.39,97.25)
      gx=mix(gx,focus.x,follow);gy=mix(gy,focus.y,follow);gr=mix(gr,focus.r,follow)
    }
    const lens=show(16.61,18.21,22.82,23.74)
    layer(gx,gy,1,step(.35,1.02),()=>{
      const size=gr*(1+.042*Math.sin(clock*2.1))
      ctx.lineWidth=5;ctx.lineCap='round';ctx.strokeStyle=teal
      ctx.beginPath();ctx.arc(0,0,size,0,tau);ctx.stroke()
      if(lens>.01){
        ctx.beginPath();ctx.moveTo(size*.74,size*.74);ctx.lineTo(size*(.74+.61*lens),size*(.74+.61*lens));ctx.stroke()
      }
      if(lens<1){
        const gloss=ctx.createRadialGradient(-size*.42,-size*.45,0,0,0,size)
        gloss.addColorStop(0,white);gloss.addColorStop(.41,'#84cfd2');gloss.addColorStop(1,teal)
        dot(0,0,size*(1-lens),gloss)
      }
    })
    return hits
  }
  draw.destroy=()=>specimen?.destroy()
  return draw
}
