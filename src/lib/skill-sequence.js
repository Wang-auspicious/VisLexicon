import { iconPaths } from './film-icons.js'

const ink='#172525',teal='#125861',white='#fff',muted='#546467'
const serif='"Anthropic Serif", Georgia, serif'
const mix=(a,b,p)=>a+(b-a)*p
export const skills=[
  ['mode','Taste Mode',32.72,'Help me shape a portfolio.'],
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
export const composerScale=mobile=>mobile?1.25:1.89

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

export function commandChip(pen,x,y,w,h,text,f=1,radius=14){
  const color=composerInk
  pen.rect(x,y,w,h,radius,'#f2f2ee')
  paintIcon(pen,'sparkles',x+16,y+h/2,16,f,color)
  pen.type(text,x+12+17*f,y+h/2,14,composerFace,color,'500','left',0)
  paintIcon(pen,'chevron',x+w-15,y+h/2,14,f,'#686862')
}

export function composerTools(pen,x,y,settings={},reveal=1){
  if(settings.showAttach!==false){
    pen.dot(x,y,20,'#f2f2ee')
    paintIcon(pen,'paperclip',x,y,settings.attachIconSize??23,reveal,composerInk)
  }
  paintIcon(pen,'at',settings.showAttach===false?x:x+48,y,22,reveal,composerInk)
}

export function composerSend(pen,x,y,size,radius,icon,settings={},clock=0){
  pen.rect(x-size/2,y-size/2,size,size,Math.min(size/2,radius),settings.disabled||settings.readOnly?'#93938f':composerInk)
  if(settings.isLoading)pen.layer(x,y,1,1,()=>{
    const {ctx}=pen
    ctx.lineWidth=1.65
    ctx.beginPath()
    ctx.arc(0,0,icon*.375,0,4.71)
    ctx.strokeStyle=white
    ctx.stroke()
  },clock*7.4)
  else paintIcon(pen,'arrow-up',x,y,icon,1,white,1.6)
}

function drawPrompt(pen,o,opacity){
  const {ctx,layer,rect,type,tile}=pen
  const {t,cx,cy,mobile,step,pop,show,art,input}=o
  const typed='/taste-mode'.slice(0,Math.floor(11*step(36.72,38.04)))
  const chip=step(38.16,38.99),open=step(38.29,40.36)
  const tools=step(41.02,42.16),focus=show(40.73,41.88,43.02,44.26)
  const attached=show(44.09,45.24,47.09,48.44)
  const write=step(42.86,44.22)
  const zoom=composerScale(mobile)*(1+(mobile ? .055:.21)*focus)
  const h=54+120*open+81*attached
  const angle=(-3*show(34.08,35.69,37.31,39.67))*Math.PI/180
  const value=skills[0].prompt.slice(0,Math.floor(skills[0].prompt.length*write))
  const radius=input.surfaceRadius??28
  layer(cx,cy-focus*32,zoom,opacity,()=>{
    ctx.translate(-280,-h/2)
    composerPaper(pen,560,h,mix(27,radius,open))
    if(chip<1){
      const label=typed||'Ask anything'
      layer(0,0,1,1-chip,()=>{
        const width=type(label,20,27,18,composerFace,typed?composerInk:'#999992','','left',0)
        if(t>36.41&&Math.cos(t*7)>.06)rect(typed?21+width:17,16,1.2,22,0,composerInk)
      })
    }
    if(chip>0)layer(17,13+4*open,.96+.04*chip,chip,()=>{
      commandChip(pen,0,0,mix(115,143,chip),28,'/taste-mode',chip,input.chipRadius??14)
    })
    if(value){
      const width=type(value,17,69,input.promptSize??19,composerFace,composerInk,'','left',0)
      if(write<1)rect(19+width,58,1.2,22,0,composerInk)
    }
    const y=h-mix(27,37,open)
    if(attached>0)for(const [i,index] of [12,3,4].entries()){
      const p=pop(44.18+i*.19,45.45+i*.19)
      const f=step(44.43,45.3)*p*(1-step(47.04,48.02))
      layer(85+i*147,103+31*attached,.33+.67*f,f,()=>{
        tile(art.works[index].image,-68,-39,136,78,10,7)
      },(i-1)*.17*(1-f))
    }
    layer(37,y,.77+.23*tools,tools,()=>{
      composerTools(pen,0,0,input,tools)
    },-.36*(1-tools))
    const size=mix(34,input.sendSize??40,open)
    const icon=mix(21,input.sendIconSize??24,open)
    composerSend(pen,mix(533,523,open),y,size,mix(17,input.sendRadius??20,open),icon,input,o.clock)
    const caption=show(35.04,35.75,38.04,38.92)
    if(caption>0)layer(66,h+52,1,caption,()=>{
      const first=type('Start with an idea.',0,0,26,serif,composerInk,'italic')
      const light=Math.round(mix(157,28,step(36.45,37.7)))
      type(' Add a skill.',first,0,26,serif,'rgb('+light+','+light+','+light+')','italic')
    })
  },angle)
}

export function drawPolish(pen,o){
  const {layer,rect,stroke,title}=pen
  const {t,cy,cx,mobile,pop,step,input}=o
  const enter=step(34.36,35.34)
  if(t<35.47){
    const appear=pop(30.27,31.41)
    const reveal=step(31.18,32.94)
    const close=step(33.14,34.93)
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
  if(t>=34.05&&t<50.81&&!input.editor)drawPrompt(pen,o,enter)
}

// Both sides of the comparison use the same source records and crop rules.
export function drawUpgrade(pen,o){
  const {layer,rect,type,center,tile,plate,ctx}=pen
  const {cx,cy,mobile,pop,show,step,input,hit,art,t,live}=o
  const rise=pop(88.4,89.93),leave=step(103.91,105.84)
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
    center(compare>.4?'/taste-check':'/taste-upgrade',0,0,mobile?32:38,muted)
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
