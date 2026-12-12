// Times in this module are film seconds. Each transition can be scrubbed backwards.
const ink='#10272a',teal='#05696f',white='#fff',muted='#48636a'
const sans='Arial,sans-serif',mono='"Courier New",monospace',serif='"Times New Roman",serif'
const mix=(a,b,t)=>a+(b-a)*t
export const skills=[
  ['hunt','Find references',19.94,'Shader Lens Blur'],
  ['reframe','Name a pattern',38.9,'Input chip'],
  ['hone','Refine a detail',44.2,'Refine this composer’s attachment and send icons.'],
  ['blueprint','Inspect the layers',56.3,'Break down this prompt composer into editable layers.'],
  ['unslop','Cut the clutter',74.8,'Remove repeated labels from this curation page.'],
  ['upgrade','Redesign the page',82.6,'Give the collection an editorial layout.'],
  ['rea','Trace the motion',86.2,'Trace the gallery’s scroll response.'],
  ['check','Compare the result',91.5,'Compare the draft and the revised collection.'],
].map(([key,name,time,prompt])=>({command:'/taste-'+key,name,time,prompt}))

function rule(pen,a,b,c,d,color,width=1){
  const {ctx}=pen
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineWidth=width
  ctx.strokeStyle=color;ctx.stroke()
}

export function drawSkills(pen,o){
  const {cx,cy,mobile,step,pop,t,hit,aim,pointer}=o
  const {layer,type,title,rect,plate}=pen
  const appear=pop(29.02,30.24),end=step(33.36,34.84)
  const space=mobile?104:87
  const w=mobile?724:1050
  const top=cy-3.5*space+68
  const index=Math.min(7,Math.floor(Math.max(0,t-30.53)*2.8))
  const moving=Math.max(0,Math.min(7,(t-30.53)*2.8))
  let selected=index
  layer(cx,mobile?94:115,1,appear*(1-end),()=>{
    title('/taste-mode',0,0,mobile?86:107)
  })
  for(const [i,item] of skills.entries()){
    const y=top+i*space
    const over=hit(cx-w/2,y-space/2,w,space,'skill',i)
    if(over)selected=i
    const start=pop(29.26+.136*i,30.22+.136*i)
    const finish=step(33.35+(7-i)*.048,34.44+(7-i)*.048)
    layer(cx+104*(1-start),y-finish*62,1,start*(1-finish),()=>{
      if(i===selected||over)plate(-w/2,-space*.46,w,space*.92,14)
      else rule(pen,-w/2,space*.49,w/2,space*.49,'#a9cacc')
      type(item.command,-w/2+58,2,mobile?30:39,mono,i===selected?teal:ink,'bold')
      type(item.name,w/2-28,1,mobile?28:34,sans,muted,'','right')
      if(i===selected)rect(-w/2+21,-5,10,10,5,teal)
    })
  }
  const active=pointer&&selected!==index?selected:moving
  aim(cx-w/2+26,top+active*space,11)
}

function processLabel(pen,o,id,text,alpha){
  const {cx,mobile}=o
  pen.layer(cx,0,1,alpha,()=>{
    pen.center(id===-1?'/impeccable polish':skills[id].command,0,mobile?66:64,mobile?33:30,teal,mono,'bold')
    pen.title(text,0,mobile?145:141,mobile?55:62)
  })
}

export function commandChip(pen,x,y,w,h,tag,t=1){
  const {rect,type,stroke}=pen
  rect(x,y,w,h,14-10*t,'#d8f3f4')
  if(t>.01){
    pen.layer(x+15,y+h/2,t,t,()=>{
      for(let j=0;j<3;j++)rect(-7,-6+j*4.5,14-j*3,2.4,1,teal)
      pen.dot(5,4,1.75,teal)
      stroke(-15,-14,w,h,4,'#acdfe0',.75)
    })
  }
  type(tag,x+mix(14,30,t),y+h*.54,14,mono,'#045c62','bold')
}

function icon(pen,x,y,kind,p){
  const {ctx,layer}=pen
  const d=[
    'M6 12L13 5A3 3 0 0 1 17 9L9 17A5 5 0 0 1 2 10L11 1A7 7 0 0 1 21 11L12 20',
    'M18 11A6 6 0 1 0 12 17Q17 17 17 10L17 15Q18 19 21 15A10 10 0 1 0 16 21',
    'M12 20V4M5 11L12 4L19 11',
  ][kind]
  layer(x,y,1,p,()=>{
    ctx.translate(-12,-12);ctx.lineCap='round';ctx.lineJoin='round'
    ctx.lineWidth=1.85;ctx.strokeStyle=kind===2?white:ink
    ctx.setLineDash([110,110]);ctx.lineDashOffset=110*(1-p)
    ctx.stroke(new Path2D(d))
  },(p-1)*.44)
}

export function drawPolish(pen,o){
  const {cx,cy,mobile,t,step,pop,show,art,aim,hit}=o
  const {layer,rect,stroke,plate,type,center,tile,ctx}=pen
  const enter=pop(34.04,35.1)
  const pad=step(35.84,37.12),chip=step(37.82,38.84),card=step(39.2,40.55)
  const text=step(40.91,42.05),icons=step(42.65,44.08)
  const media=show(44.46,45.37,46.9,47.73)
  const finish=step(47.36,49.55)
  const k=mobile?1.24:2.02
  const zoom=k*(.86+.14*enter+(mobile ? .025:.215)*show(37,38,46.68,49.58))
  const y=cy+14+(1-enter)*170-media*24
  const phase=[35.6,37.7,39.2,40.9,42.6,44.46,47.42].filter(at=>t>=at).length
  const labels=['Composer draft','Surface & spacing','Slash text to input chip','A compact command','Prompt & placeholder','Icons in motion','Attach references','Prompt Composer']
  processLabel(pen,o,[5,5,1,2,2,-1,0,3][phase],labels[phase],enter)
  const height=174+media*68
  layer(cx,y,zoom,enter,()=>{
    ctx.translate(-280,-height/2)
    rect(0,0,560,height,2+pad*18,white)
    stroke(0,0,560,height,2+pad*18,'#526364',1-pad*.9)
    layer(0,0,1,pad,()=>plate(0,0,560,height,20))
    layer(0,0,1,1-chip,()=>{
      type('/taste-blueprint',10+7*pad,17+14*pad,16,mono,ink)
      type('Write a prompt...',10+7*pad,43+14*pad,16,mono,ink)
    })
    layer(0,0,1,chip,()=>{
      commandChip(pen,17,17,168,28,'/taste-blueprint',card)
      layer(0,0,1,1-text,()=>type('Write a prompt...',17,70,16,mono,ink))
      layer(0,0,1,text,()=>{
        if(t<=47.49)type('Describe a change or type / for commands',17,70,16,sans,'#607378')
        else {
          const str=skills[3].prompt.slice(0,Math.floor(skills[3].prompt.length*finish))
          const w=type(str,17,70,16,sans,ink,'','left',-.008)
          rect(w+19,59,1.5,21,0,teal)
        }
      })
    })
    if(media>0){
      for(let i=0;i<4;i++){
        const a=pop(44.6+i*.2,45.37+i*.2)
        layer(56+i*87,119+21*(1-a),a,media*a,()=>{
          tile(art.search.rows[[0,2,6,8][i]].image,-39,-25,78,50,6,5)
        })
      }
    }
    layer(0,0,1,1-icons,()=>{
      for(const [x,w,label] of [[10,64,'Attach'],[83,38,'@'],[489,60,'Send']]){
        rect(x,height-40,w,29,2,'#eee')
        stroke(x,height-40,w,29,2,'#737373',1)
        center(label,x+w/2,height-25,15,ink)
      }
    })
    layer(0,0,1,icons,()=>{
      const y=height-37
      rect(17,y-20,40,40,20,'#edf3f3')
      rect(503,y-20,40,40,20,teal)
      const growth=show(43.85,44.45,46.44,47.12)
      icon(pen,37,y,0,step(42.72,43.7))
      layer(0,0,1,1-finish,()=>icon(pen,84,y,1,step(42.9,44)))
      for(let i=0;i<7;i++){
        const h=(3+growth*(4+11*Math.cos(t*6.2+i)**2))*(1-finish)
        rect(449+i*6,y-h/2,2.4,h,1.2,teal)
      }
      icon(pen,523,y-4*growth,2,step(43.05,44.12))
    })
  })
  const names=['Plain text','Input chip','Command card','Animated icons']
  const stops=[35.41,38.9,40.72,44.2]
  const gap=mobile?185:337
  for(let i=0;i<4;i++){
    const x=cx+(i-1.5)*gap,bottom=mobile?976:903
    const on=i===Math.max(0,stops.findLastIndex(a=>t>=a-.56))
    layer(x,bottom,1,enter*(1-finish),()=>{
      if(i!==3)rule(pen,0,-48,gap,-48,'#9ec3c4',1.8)
      pen.dot(0,-48,on?10:5,on?teal:'#759496')
      center(names[i],0,0,mobile?24:29,on?ink:muted,sans,on?'bold':'')
    })
    hit(x-gap/2,bottom-88,gap,121,'seek',stops[i])
  }
  let x=1+5*pad+chip*181,fy=16+15*pad
  x=mix(x,6,text);fy=mix(fy,76,text)
  const u=step(42.1,43),v=step(43,44.26)
  x=mix(x,37+486*v,u);fy=mix(fy,height-12,u)
  x=mix(x,8,finish);fy=mix(fy,31,finish)
  aim(cx+(x-280)*zoom,y+(fy-height/2)*zoom,12)
}

function collection(pen,o,progress,width,height){
  const {ctx,rect,tile,type,center,stroke,layer}=pen
  const {art,mobile,hit,cx,cy,t}=o
  const {grid,edit,photo,material,depth,scroll}=progress
  const w=width,h=height,left=mobile?40:66,right=w-left
  const header=mobile?84:85
  const works=[art.works[0],art.works[3],art.works[4],art.works[12]]
  const cols=mobile?2:3
  const cardW=(w-2*left-(cols-1)*24)/cols
  const imageHeight=cardW*.562
  const base=mobile?160:166,stageH=mobile?303:322
  const cy0=mix(base,header+stageH+92,grid)
  const bodyY=-scroll*(mobile?358:281)
  ctx.save()
  rect(0,0,w,h,18,white);ctx.clip()
  layer(0,bodyY,1,1,()=>{
    rect(0,0,w,h+500,12,white)
    layer(0,0,1,1-edit,()=>{
      rect(0,0,w,71,0,'#ebebeb')
      type('taste-mode',22,37,29,mono,ink,'bold')
      type('Curation   Components   Atlas',w-22,37,mobile?22:24,sans,ink,'','right')
      type('Curation',22,base-40,32,sans,ink,'bold')
      if(!mobile)type('All websites   /   Website collection   /   Curation',right,base-39,23,sans,muted,'','right')
    })
    layer(0,0,1,edit,()=>{
      rect(0,0,w,header,0,white)
      type('taste-mode',left,header/2,42,serif,ink,'bold','left',-.066)
      type(mobile?'Curation     Atlas':'Curation        Components        Atlas        Skills',right,header/2,26,sans,ink,'','right')
      rule(pen,left,header-1,right,header-1,'#c1dadd')
      const hero=mix(92,stageH,grid)
      rect(0,header,w,hero,0,'#e3f5f5')
      ctx.save()
      rect(0,header,w,hero,0);ctx.clip()
      if(photo>0){
        layer(w*.65+(1-photo)*w*.37,header+hero/2,1,photo,()=>{
          const flare=art.search.rows[o.input.direction??2].image
          const iw=w*1.63
          const ih=iw*flare.height/flare.width
          ctx.drawImage(flare,-iw*.52-120*depth,-ih*.5+34*depth,iw,ih)
        })
        const veil=ctx.createLinearGradient(0,0,w,0)
        veil.addColorStop(0,'rgba(234,251,251,.93)')
        veil.addColorStop(.43,o.input.direction!=null&&o.input.direction!==2?'rgba(234,251,251,.88)':'rgba(234,251,251,.51)')
        veil.addColorStop(1,'rgba(234,251,251,0)')
        rect(0,header,w,hero,0,veil)
      }
      type('Curation',left,header+hero*.49,mix(46,mobile?129:192,grid),serif,ink,'','left',-.068)
      if(grid>.1)layer(left+3,header+hero*.80,1,grid,()=>{
        type('Selected websites from VisLexicon',0,0,mobile?29:33,sans,ink)
      })
      if(material>0)layer(w-(mobile?91:124),header+hero-99,material,material,()=>{
        pen.plate(-41,-41,82,82,41,.91)
        center('↓',0,3+depth*5,47,ink)
      })
      ctx.restore()
      layer(0,cy0-55,1,grid,()=>{
        type('Selected work',left,0,39,serif,ink)
        type('View all  ↗',right,0,25,sans,teal,'','right')
      })
    })
    for(const [i,work] of works.entries()){
      const x=left+(i%cols)*(cardW+24),y=cy0+Math.floor(i/cols)*(imageHeight+98)
      const oldY=base+i*(mobile?162:155)+edit*(1-grid)*26
      const oldW=mobile?206:239
      const tx=mix(30,x,grid),ty=mix(oldY,y,grid)
      const tw=mix(oldW,cardW,grid),th=mix(oldW*.56,imageHeight,grid)
      if(edit<1)layer(0,oldY,1,1-edit,()=>{
        stroke(16,-7,w-32,oldW*.56+14,0,'#a1a7a8',1.4)
        if(!mobile)type('View website',w-44,59,23,sans,ink,'','right')
        type('Website',oldW+58,89,20,sans,muted)
      })
      ctx.save()
      if(i===3&&!mobile)ctx.globalAlpha*=1-grid
      const rise=material*(i===1?-16*depth:0)
      tile(work.image,tx,ty+rise,tw,th,material*12,material*17)
      type(work.name,mix(oldW+58,x,grid),mix(oldY+44,y+th+39,grid)+rise,28,sans,ink,'500')
      if(grid>.1)layer(x+cardW-15,y+th+39+rise,1,grid,()=>center('↗',0,0,27,ink))
      ctx.restore()
      const screenY=cy-h/2+ty+bodyY
      if(t>79&&t<88&&screenY>=cy-h/2&&screenY<cy+h/2)
        hit(cx-w/2+tx,screenY,tw,th,'source',art.works.indexOf(work))
    }
    if(grid>.1)layer(0,cy0+(mobile?2:1)*(imageHeight+98),1,grid,()=>{
      rule(pen,left,0,right,0,'#adcbcb')
      type('taste-mode',left,101,mobile?104:145,serif,ink,'bold','left',-.067)
      type('Back to top ↑',right,107,25,sans,teal,'','right')
    })
  })
  ctx.restore()
}

export function drawUpgrade(pen,o){
  const {t,cy,cx,mobile,step,show,pop,aim,input,hit}=o
  const {layer,rect,plate,ctx,center}=pen
  const enter=pop(71.12,72.45),fade=1-step(95.48,97.16)
  const w=mobile?748:1536,h=mobile?838:784
  const review=show(88.19,88.93,93.38,94.4)
  const setup=show(74.45,75.31,76.77,77.54)
  const grid=step(77.52,79.72),edit=step(76.81,77.6),photo=step(79.8,81.96)
  const material=step(82.16,83.45),depth=show(83.45,84.36,86.64,87.64)
  const scroll=show(84.03,86.3,86.36,88.1)
  const animation=o.live ? .5 : .5+.465*Math.sin((t-88.25)*1.89)
  const pct=mix(0,input.compare??animation,review)
  const offset=cy+29+(1-enter)*160
  const headings=['Curation draft','Remove duplicate labels','Choose a visual direction','Set the type','Rebuild the grid','Bring in Color Bends','Light & depth','Trace the scroll','Before & after','Curation']
  const phase=[73.42,74.87,76.93,77.73,80,82.2,83.97,88.19,94.08].filter(at=>t>=at).length
  processLabel(pen,o,[5,4,0,5,5,5,5,6,7,5][phase],headings[phase],enter*fade)
  const baseline={edit:0,grid:0,photo:0,material:0,depth:0,scroll:0}
  const p={edit,grid,photo,material,depth,scroll}
  layer(cx,offset,(.84+.16*enter)*(1-.27*setup)*(1-.16*(1-fade)),enter*fade,()=>{
    ctx.translate(-w/2,-h/2)
    plate(0,0,w,h,18)
    collection(pen,o,p,w,h)
    if(t>73.42&&t<77.25){
      const remove=show(73.42,74.21,76.81,77.25)
      for(let j=0;j<4;j++)rule(pen,mobile?261:295,(mobile?249:255)+j*(mobile?162:155),(mobile?261:295)+80*remove,(mobile?249:255)+j*(mobile?162:155),teal,4)
      if(!mobile)rule(pen,w-510,127,w-510+445*remove,127,teal,4)
    }
    if(review>0){
      ctx.save()
      rect(0,0,w*pct,h,0);ctx.clip()
      collection(pen,o,baseline,w,h)
      ctx.restore()
      const x=w*pct
      const y=h*.5
      rect(x-2.5,0,5,h,0,teal)
      plate(x-37,y-37,74,74,37)
      center('↔',x,y+1,40,teal)
      hit(cx-w/2,offset-h/2,w,h,'compare')
    }
  })
  if(setup>0)layer(cx,cy+162,1,setup,()=>{
    const cols=mobile?204:389
    for(const [j,i] of [0,2,8].entries()){
      const selected=i===(input.direction??2)?step(75.6,76.14):0
      hit(cx+(j-1)*cols-cols*.5,cy+162-55*selected-113,cols,226,'direction',i)
      const row=o.art.search.rows[i]
      layer((j-1)*cols,100*(1-setup)-55*selected,1+.16*selected,1,()=>{
        const width=cols-16
        plate(-width/2,-113,width,226,16)
        pen.tile(row.image,-width/2,-113,width,160,15)
        center(row.name,0,81,mobile?24:31,ink)
        if(selected>0)pen.stroke(-width/2,-113,width,226,16,teal,selected*4)
      })
    }
  })
  if(t>84&&t<88.2){
    layer(cx, mobile?1082:1016,1,show(84,84.55,87.63,88.2),()=>{
      const range=mobile?263:462
      rule(pen,-range,0,range,0,'#a1c1c3',2)
      rule(pen,-range,0,range*(2*scroll-1),0,teal,5)
      center('Scroll',-range-61,1,23,teal,mono)
    })
  }
  const focusX=mix(cx+74,cx+(mobile?263:462)*(2*scroll-1),show(83.65,84.5,87.6,88.2))
  const target=mix(offset+h*.5-98,offset-160,setup)
  const focusY=mix(target,mobile?1082:1016,show(83.65,84.5,87.6,88.2))
  aim(mix(focusX,cx+w*(pct-.5),review),mix(focusY,offset-57,review),12)
}
