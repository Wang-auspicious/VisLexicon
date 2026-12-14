import { iconPaths } from './film-icons.js'

const ink='#172525',teal='#125861',white='#fff',muted='#546467'
const serif='"Anthropic Serif", Georgia, serif'
const mix=(a,b,p)=>a+(b-a)*p
export const skills=[
  ['mode','Taste Mode',38.92,'Refine this composer. Keep it on one line.'],
  ['hunt','Search components',18.6,'Interactive globe'],
  ['reframe','Explore the Atlas',62.88,'Input chip'],
  ['hone','Refine a detail',43.06,'Refine the attachment and send icons.'],
  ['blueprint','Inspect layers',58.27,'Show the layers of this composer.'],
  ['unslop','Edit the page',90.24,'Remove repeated labels from the collection.'],
  ['upgrade','Redesign a page',98.25,'Build an editorial homepage from these references.'],
  ['rea','Study motion',66.65,'Study how the divider reveals the original photo.'],
  ['check','Compare the result',102.63,'Compare the two designs.'],
].map(([key,name,time,prompt])=>({command:'/taste-'+key,name,time,prompt}))

export function rule(pen,x,y,a,b,color,width=1,dashes=[]){
  const c=pen.ctx
  c.save()
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width
  c.setLineDash(dashes);c.strokeStyle=color;c.stroke();c.restore()
}

const paths=new Map()
export function paintIcon(pen,name,x,y,size,progress=1,color=ink,weight=1.72){
  if(progress<=0)return
  if(!paths.has(name))paths.set(name,new Path2D(iconPaths[name]))
  const c=pen.ctx
  c.save()
  c.translate(x-size/2,y-size/2);c.scale(size/24,size/24)
  c.lineCap='round';c.lineJoin='round';c.lineWidth=weight
  c.strokeStyle=color
  if(progress<1){ c.setLineDash([99,99]);c.lineDashOffset=99*(1-progress) }
  c.stroke(paths.get(name));c.restore()
}

export const composerInk='#1c1c1a'
export const composerFace='"Anthropic Sans",Arial,sans-serif'
export const composerScale=mobile=>mobile?1.31:1.82

export function composerPaper(pen,w,h,radius){
  const {ctx,rect,stroke}=pen
  ctx.save()
  const scale=Math.hypot(ctx.getTransform().a,ctx.getTransform().b)
  for(const [y,blur,alpha] of [[11,31,.075],[1,2,.04]]){
    ctx.shadowColor='rgba(28,28,26,'+alpha+')'
    ctx.shadowOffsetY=y*scale
    ctx.shadowBlur=blur*scale
    rect(0,0,w,h,radius,white)
  }
  ctx.restore()
  stroke(.5,.5,w-1,h-1,Math.max(0,radius-.5),'#d8d8d2',1)
}

export function composerButton(pen,icon,x,y,size=40,glyph=20,progress=1){
  pen.dot(x,y,size/2,'#f2f2ee')
  pen.stroke(x-size/2+.5,y-size/2+.5,size-1,size-1,size/2,'#d8d8d2',1)
  paintIcon(pen,icon,x,y,glyph,progress,composerInk,1.65)
}

export function composerSend(pen,x,y,size,radius,icon,settings={},clock=0,voice=0){
  const {rect,layer,ctx}=pen
  rect(x-size/2,y-size/2,size,size,Math.min(size/2,radius),settings.disabled||settings.readOnly?'#93938f':composerInk)
  if(settings.isLoading)layer(x,y,1,1,()=>{
    ctx.lineWidth=1.65
    ctx.beginPath()
    ctx.arc(0,0,icon*.375,0,4.71)
    ctx.strokeStyle=white
    ctx.stroke()
  },clock*7.4)
  else{
    layer(x,y,1-.3*voice,1-voice,()=>paintIcon(pen,'arrow-up',0,0,icon,1,white,1.65))
    layer(x,y,.7+.3*voice,voice,()=>paintIcon(pen,'wave',0,0,icon,1,white,1.8))
  }
}

export function jev(pen,x,y,s=1){
  pen.layer(x,y,s,1,()=>{
    const {ctx,rect}=pen
    rect(-33,-27,66,53,21,'#101817')
    ctx.beginPath()
    ctx.moveTo(-9,23);ctx.lineTo(0,36);ctx.lineTo(9,23);ctx.fill()
    for(const dx of [-10,10])rect(dx-4,-10,8,19,4,'#86d2d4')
  })
}

function guide(pen,o,text,a,b,y,below=false){
  const {step,show,mobile,cx}=o
  const p=show(a,a+.32,b-.27,b)
  const {ctx,layer,type}=pen
  layer(cx,y+(below?-14:14)*(1-p),1,p,()=>{
    const size=mobile?40:56
    ctx.font='italic '+size+'px '+serif
    ctx.letterSpacing=(-size*.016)+'px'
    const width=ctx.measureText(text).width
    const scale=Math.min(1,(mobile?740:1500)/width)
    const sweep=step(a+.07,Math.min(b-.35,a+1.12))
    layer(0,0,scale,1,()=>{
      const label=color=>type(text,0,0,size,serif,color,'italic','center',-.022)
      label('#999996')
      pen.rect(-width/2-5,-size,width*sweep+10,size*2,0)
      ctx.clip()
      label(composerInk)
    })
  })
}

export const attachmentTypes=[['image','Add an image','image/*'],['file','Attach a file',''],['video','Add a video','video/*']]
export const greeting='Good morning.'
export const composerNote='Type to search or add a reference.'
export const composerTime={agent:36.15,start:38.92,live:49.86,plan:51.2}

function drawAgent(pen,o){
  const {cx,cy,step,pop,show,mobile,t,input}=o
  const {layer,type,rect,center,ctx}=pen
  const enter=pop(33.46,34.52)
  const send=step(36.53,37.26)
  const leave=step(37.46,38.62)
  const press=show(36.29,36.5,36.54,36.78)
  const scale=mobile?1.27:1.88
  const x=cx+send*(mobile?36:159),y=cy+10-156*send-225*leave
  guide(pen,o,'Ask your agent to refine a component.',33.51,36.96,cy-(mobile?202:251))
  if(input.editor==='agent')return
  layer(x,y+63*(1-enter),scale*(.94+.06*enter),enter*(1-leave),()=>{
    const w=mix(560,455,send),h=mix(151,69,send)
    const left=-w/2,top=-h/2
    layer(left,top,1,1,()=>{
      composerPaper(pen,w,h,19)
      rect(1,1,w-2,h-2,18,'rgba(219,236,255,'+send+')')
      layer(19,24,1,1-send,()=>{
        jev(pen,12,0,.39)
        type('Design agent',33,0,14,composerFace,composerInk,'600')
        paintIcon(pen,'file',409,0,16,1,'#5b6567')
        type('Composer.tsx',422,0,14,composerFace,'#5b6567')
      })
      const mid=mix(72,34,send)
      const command='/taste-mode'.slice(0,Math.floor(step(34.25,34.85)*11))
      const message=skills[0].prompt.slice(0,Math.floor(step(34.8,35.98)*skills[0].prompt.length))
      type(command,19,mid,16,composerFace,'#087374','600','left',0)
      const dx=command.length===11?128:19
      const length=type(message,dx,mid,16,composerFace,composerInk,'','left',0)
      if(t>34.84&&t<36.15)rect(dx+length+1,mid-9,1.4,18,0,composerInk)
      layer(0,0,1,1-send,()=>{
        paintIcon(pen,'paperclip',30,119,21)
        paintIcon(pen,'at',67,119,19)
        layer(528,119,1-.16*press,1,()=>composerSend(pen,0,0,38,19,23))
        const aim=step(35.73,36.34)
        layer(605-73*aim,176-54*aim,1-.12*press,show(35.72,35.98,36.57,36.84),()=>{
          ctx.beginPath()
          ctx.moveTo(0,0);ctx.lineTo(6,22);ctx.lineTo(11,14);ctx.lineTo(21,12);ctx.closePath()
          ctx.strokeStyle=white;ctx.lineWidth=2.1;ctx.lineJoin='round';ctx.stroke()
          ctx.fillStyle=composerInk;ctx.fill()
        })
      })
    })
  })
  layer(cx-(mobile?0:189),cy+56-125*leave,1,show(36.91,37.37,37.87,38.37),()=>{
    jev(pen,mobile?-256:-363,0,mobile ? .8:1.04)
    center("I'll start with the send button.",mobile?41:53,0,mobile?35:47,ink,composerFace)
  })
}

// Keep the field in one coordinate system through the close-ups and handoff.
function drawPrompt(pen,o){
  const {ctx,layer,rect,stroke,type,center}=pen
  const {t,cx,cy,mobile,step,pop,show,input}=o
  const enter=pop(37.98,39.05)
  const appear=pop(38.67,39.43)
  const icon=step(39.91,40.68)
  const soften=step(40.22,41.37)
  const crowd=show(41.8,42.97,43.5,44.38)
  const merge=step(43.48,44.37)
  const options=show(44.18,44.62,45.45,45.97)
  const voice=step(45.8,46.63)
  const typing=show(46.8,47.65,48.02,48.62)
  const finish=step(48.51,49.32)
  const close=show(38.91,39.83,40.83,41.75)
  const tilt=show(40.72,41.66,42.02,42.94)
  const leftZoom=show(42.92,43.93,45.31,46.16)
  const k=composerScale(mobile)
  const scale=k*(1+(mobile ? .15:.64)*close+(mobile ? .08:.26)*leftZoom)
  const x=cx-220*(scale-k)*close+206*(scale-k)*leftZoom
  const y=cy+17+94*(1-enter)-options*(mobile?95:118)
  const h=56+59*crowd
  const radius=mix(5,input.surfaceRadius??28,soften)
  const w=560
  const face=composerFace
  const size=input.sendSize??40
  const buttonR=input.sendRadius??20
  const toolX=28
  const fieldX=mix(17,input.showAttach===false?17:54,merge)
  const example='Find a photo slider.'
  const preview=example.slice(0,Math.floor(typing*example.length))
  const typed=typing>.01
  const wake=show(41.32,41.82,42.28,42.86)
  guide(pen,o,'Start with a simple text field.',38.04,39.74,cy-226)
  guide(pen,o,'Replace “Send” with an arrow.',39.74,41.68,cy-226)
  guide(pen,o,'Three tools take up a whole row.',41.68,43.66,cy-249)
  guide(pen,o,'Put them behind one button.',43.66,45.97,cy-288)
  guide(pen,o,'Start typing to switch from voice to send.',45.97,48.58,cy-213)
  if(input.editor==='composer')return
  layer(x,y,scale,enter,()=>{
    ctx.translate(-w/2,-h/2)
    if(soften>0)layer(0,0,1,soften,()=>composerPaper(pen,w,h,radius))
    if(soften<1)layer(0,0,1,1-soften,()=>{
      rect(0,0,w,h,radius,white)
      stroke(.5,.5,w-1,h-1,radius,'#a4a4a0',1.1)
    })
    const placeholder=input.placeholder??'Ask anything'
    const fieldSize=input.promptSize??18
    if(!typed)layer(0,0,1,step(40.66,41.31),()=>{
      type(placeholder,fieldX,28,fieldSize,face,'#93938d','','left',0)
    })
    if(t<40.66||typed||wake>.2){
      const len=type(preview,fieldX,28,fieldSize,face,composerInk,'','left',0)
      rect(fieldX+len-1,17,1.25,22,0,composerInk)
    }
    const sendY=h-28
    const buttonX=mix(511,532,icon)
    layer(buttonX,sendY,appear,appear,()=>{
      if(icon<1){
        const width=mix(82,size,icon)
        rect(-width/2,-20,width,40,5+15*icon,composerInk)
        layer(0,0,1,1-step(39.92,40.23),()=>center('Send',0,0,17,white,face,'500'))
        layer(0,0,icon,step(40.25,40.63),()=>paintIcon(pen,'arrow-up',0,0,24,1,white,1.65))
      }else composerSend(pen,0,0,size,buttonR,input.sendIconSize??24,input,o.clock,voice*(1-step(46.72,46.94)+step(48.37,48.63)))
    })
    const tools=attachmentTypes
    tools.forEach(([key],i)=>{
      const p=pop(41.98+i*.21,42.82+i*.21)*(1-merge)
      if(p>0)layer(toolX+i*48*(1-merge),sendY,p,p,()=>composerButton(pen,key,0,0,40,20),-.18*(1-p))
    })
    if(merge>0&&input.showAttach!==false)layer(toolX,sendY,merge,merge,()=>composerButton(pen,'plus',0,0,40,input.attachIconSize??21),-.78*(1-merge))
    if(options>0)layer(8,h+8,options,options,()=>{
      composerPaper(pen,194,119,15)
      tools.forEach(([key,label],i)=>{
        paintIcon(pen,key,23,23+36*i,17)
        type(label,43,23+36*i,15,face,composerInk)
      })
    })
    if(voice>0)layer(486,28,voice,voice,()=>composerButton(pen,'mic',0,0,40,input.micIconSize??20))
    if(finish>0)layer(0,0,1,finish,()=>{
      center(greeting,w/2,-38-16*finish,30,composerInk,face,'600')
      center(composerNote,w/2,h+24,15,'#73736e',face)
    })
  },-Math.PI/60*tilt)
}

export function drawPolish(pen,o){
  const {layer,rect,stroke,title}=pen
  const {t,cy,cx,mobile,pop,step}=o
  const enter=step(33.06,33.86)
  if(t<33.86){
    const appear=pop(30.27,31.41)
    const reveal=step(31.18,32.94)
    const close=step(32.82,33.94)
    layer(cx,cy,.72+.28*appear,appear*(1-enter),()=>{
      const radius=mobile?60:112
      const slots=skills.slice(1)
      slots.forEach(({command},index)=>{
        const angle=-Math.PI/2+index*Math.PI/4
        const f=pop(31.01+index*.083,32.54+index*.083)*(1-close)
        const w=mobile?216:341
        const x=Math.cos(angle)*(mobile?283:641)*f
        const y=Math.sin(angle)*(mobile?418:366)*f
        if(f<=.08)return
        layer(x,y,f,.96*f,()=>{
          const shade=['#ddf0ed','#f0e8df','#e4e6f6','#e6efdf'][index%4]
          rect(-w/2,-35,w,70,13,shade)
          pen.center(command,0,1,mobile?24:35,ink)
        },Math.sin(angle)*.064*(1-f))
        o.hit(cx+x-w/2,cy+y-35,w,70,'skill',index+1)
      })
      const width=mix(248,mobile?485:711,appear)
      const height=radius*1.5
      rect(-width/2,-height/2,width,height,20,'#f5fdfc')
      stroke(-width/2,-height/2,width,height,20,'#bcd8d8',1.4)
      layer(0,0,1,1-step(33.94,34.64),()=>title('Taste Mode',0,0,(mobile?70:109)*(1-.08*reveal)))
    })
  }
  if(t>=33.46&&t<38.65)drawAgent(pen,o)
  if(t>=37.98&&t<composerTime.plan)drawPrompt(pen,o)
}

// Both sides of the comparison use the same source records and crop rules.
export function drawUpgrade(pen,o){
  const {layer,rect,type,center,tile,plate,ctx}=pen
  const {cx,cy,mobile,pop,show,step,input,hit,art,t,live}=o
  const rise=pop(88.98,90.22),leave=step(103.91,105.84)
  const w=mobile?736:1594,h=mobile?947:863
  const left=cx-w/2,top=cy-h/2+20
  const items=[art.works[12],art.works[0],art.works[3],art.works[4]]
  const compare=show(100.21,101.14,103.63,104.42)
  const cut=compare*(input.compare??(live ? .5:.54+.37*Math.cos((t-101.86)*2.17)))
  const grid=step(91.72,94.43),style=step(94.17,96.35)
  const crop=show(96.35,97.94,99.37,100.63)
  const pages=[art.works[12],art.works[4],art.works[3]]
  const current=input.direction??0
  const feature=pages[current]
  const names=['graficai','Glossi','SuperCraft']
  layer(cx,mobile?51:64,1,rise*(1-leave),()=>{
    const cue=compare>.4?'Drag to compare the two layouts.':t<91.72?'Start with the original page.':t<94.8?'Give the images more room.':'Pick a visual direction.'
    center(cue,0,0,mobile?34:41,ink,serif,'italic')
  })
  const header=(a)=>{
    type('taste-mode',mobile?36:62,56,44,serif,ink,'bold','left',-.053)
    type(a?'Curation     Atlas     Skills':'Curation    Sites    All sites',w-53,56,mobile?26:29,serif,ink,'','right')
  }
  function draft(g,s){
    const pad=mix(36,mobile?37:62,g)
    const heroWidth=mobile?w:w*.59
    const heroLeft=w-heroWidth
    const heroTop=mobile?360:117
    rect(0,0,w,h,0,white)
    if(g<1){
      layer(0,0,1,1-g,()=>{
        rect(0,0,w,98,0,'#efefef')
        header(false)
        type('Websites',36,164,44,serif,ink,'bold')
        for(let i=0;i<4;i++){
          const y=204+i*(mobile?184:158)
          rule(pen,36,y,w-36,y,'#b8c4c7',1.5)
          type(items[i].name,mobile?337:369,y+65,33)
          type('Website',mobile?337:369,y+115,25,serif,muted)
          if(!mobile)type('View website',w-47,y+92,26,serif,muted,'','right')
          if(!cut)rule(pen,mobile?337:369,y+114,(mobile?337:369)+106*step(90.51+i*.15,90.96+i*.15),y+114,teal,3)
        }
      })
    }
    if(g>0)layer(0,0,1,g,()=>{
      header(true)
      rule(pen,pad,108,w-pad,108,'#b9c7c7',1.5)
      rect(0,110,w,heroTop-108,0,'#f8fcfb')
      const y=mobile?166:221
      type('Selected websites',pad,y,mobile?27:32,serif,muted)
      const label=names[current]
      const fs=(mobile?111:label.length>7?96:143)*(.72+.28*s)
      type(label,pad,y+(mobile?89:137),fs,serif,ink,'','left',-.06)
      const subtitle=['Botanical illustration','Product photography','Product design'][current]
      type(subtitle,pad,y+(mobile?171:263),mobile?30:38,serif,ink,'italic')
      if(!mobile){
        for(const [i,item] of pages.entries()){
          const u=551+i*92
          rule(pen,pad,u,heroLeft-42,u,'#a9bdbd',1)
          type(item.name,pad,u+47,32,serif,i===current?ink:muted,i===current?'italic':'')
          if(i===current)rule(pen,pad,u+78,pad+91,u+78,ink,2)
          if(t>94&&t<100.2)hit(left+pad,top+u,heroLeft-pad-42,91,'direction',i)
        }
      }
    })
    for(let i=3;i>=0;i--){
      const origin=204+i*(mobile?184:158)
      if(i>0&&g===1)continue
      const x=mix(pad,i?pad+i*145:heroLeft,g)
      const y=mix(origin+18,i?h+72:heroTop,g)
      const wi=mix(mobile?262:280,i?152:heroWidth,g)
      const hi=mix(mobile?149:139,i?84:h-heroTop,g)
      layer(x,y,1,i?1-g:1,()=>{
        ctx.save()
        rect(0,0,wi,hi,0)
        ctx.clip()
        const pic=(i===0&&g>.8)?feature.image:items[i].image
        const mag=1+(i?0:.11*s+.14*crop)
        const rr=(1-s)*Math.min(wi,hi)*.11
        tile(pic,-wi*(mag-1)*.5,-hi*(mag-1)*.5,wi*mag,hi*mag,rr)
        ctx.restore()
      })
    }
    if(s>0){
      const x=heroLeft+heroWidth*.5
      layer(x,h-82,s,s,()=>{
        plate(-183,-45,366,90,45,.94)
        for(const [i,item] of pages.entries()){
          const px=(i-1)*108
          tile(item.image,px-44,-27,88,54,11)
          if(i===current)pen.stroke(px-48,-31,96,62,14,ink,2.3)
          if(t>94&&t<100.2)hit(left+x+px-51,top+h-126,102,90,'direction',i)
        }
      })
    }
  }
  layer(cx,cy+20+88*(1-rise),(.82+.18*rise)*(1-.08*leave),rise*(1-leave),()=>{
    ctx.translate(-w/2,-h/2)
    plate(0,0,w,h,18)
    rect(0,0,w,h,18);ctx.clip()
    draft(grid,style)
    if(compare>0)hit(left,top,w,h,'compare')
    if(cut>0){
      ctx.save();rect(0,0,w*cut,h,0);ctx.clip();draft(0,0);ctx.restore()
      rect(w*cut-2,0,4,h,0,white)
      plate(w*cut-25,h*.5-48,50,96,25,.97)
      for(const d of [-5,5])rule(pen,w*cut+d,h*.5-13,w*cut+d,h*.5+13,ink,2.8)
    }
  })
}
