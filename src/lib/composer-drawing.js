import {composerButton,composerFace,composerInk,composerPaper,composerScale,composerSend,composerNote,greeting,rule} from './skill-sequence.js'

const ink='#143638',blue='#2d747a',line='#66989b'
const serif='"Anthropic Serif",Georgia,serif'
const mix=(a,b,k)=>a+(b-a)*k

function contour(pen,node,p,col,width=1){
  if(p<=0)return
  const {x,y,w,h,radius}=node
  const c=pen.ctx
  const n=2*(w+h)+(Math.PI*2-8)*radius
  c.save()
  c.setLineDash([n*p,n+1])
  pen.stroke(x,y,w,h,radius,col,width)
  c.restore()
}

// Each minor division represents four CSS pixels on the measured surface.
function ruler(pen,viewport,t){
  const {w,h}=viewport
  const {center,layer}=pen
  const b=24
  for(const [span,offset,axis] of [[w,h,0],[h,w,1]]){
    const mark=(a,v,c,d,weight)=>axis?rule(pen,v,a,d,c,line,weight):rule(pen,a,v,c,d,line,weight)
    for(const edge of [-b,offset+b]){
      const length=t*span
      mark(0,edge,length,edge,.65)
      for(let n=0;n<=length;n+=4){
        const l=n%40===0?9:n%20===0?6:3
        mark(n,edge,n,edge+(edge<0?1:-1)*l,.52)
      }
      for(const n of [0,span])mark(n,edge-5,n,edge+5,.95)
    }
    const x=axis?w+44:span/2,y=axis?span/2:-45
    layer(x,y,1,t,()=>center(span+' px',0,0,15,blue,serif),axis?Math.PI/2:0)
  }
  for(const x of [-b,w+b]) for(const y of [-b,h+b]){
    rule(pen,x-5,y,x+5,y,ink,.8); rule(pen,x,y-5,x,y+5,ink,.8)
  }
}

export function drawComposerPlan(pen,o){
  const {ctx,layer,rect,stroke,plate,type,title,center,dot}=pen
  const {cx,cy,mobile,step,pop,show,input,art,hit,live}=o
  const {viewport}=art.plan
  const {w,h}=viewport
  const opacity=1-step(61.24,62.43)
  if(!opacity||input.editor)return
  const open=step(54.41,57.5)
  const filmSelect=show(58.18,59.06,60.52,61.5)
  const amount=input.separation??1
  const size=input.sendSize??(live?40:Math.round(40+8*step(58.6,59.23)))
  const radius=Math.min(size/2,input.sendRadius??Math.round(20-(live?0:13)*step(59.2,59.81)))
  const iconSize=input.sendIconSize??Math.round(24-(live?0:6)*step(59.9,60.46))
  const nodes=art.plan.nodes.map(n=>{
    if(n.id==='send')return {...n,x:n.x+(n.w-size)/2,y:n.y+(n.h-size)/2,w:size,h:size,radius}
    if(n.id==='surface')return {...n,radius:input.surfaceRadius??n.radius}
    return n
  })
  const spread=open*amount
  const selected=live?input.inspector:filmSelect>.5?'send':null
  const shift=live?(input.inspector?1:0):filmSelect
  const k=mix(composerScale(mobile)-step(51.55,52.72)*(mobile ? .163:0),mobile?1.06:1.53,open)*(1-shift*(mobile ? .2:.18))
  const x0=cx-(mobile?0:240)*shift,y0=cy+17+(mobile?23:20)*open-(mobile?178:0)*shift
  const tilt=input.tilt??0
  const planes=nodes.map((n,i)=>{
    const a=(1-.182*open)*k,b=(-.205+.126*tilt)*open*k,c=.455*open*k,d=(1-.345*open)*k
    const dx=x0+8*(i-2)*spread
    const dy=y0+((2-i)*(mobile?145:110))*spread*k
    const point=(u,v)=>[dx+a*(u-w/2)+c*(v-h/2),dy+b*(u-w/2)+d*(v-h/2)]
    return {n,point,apply:()=>ctx.transform(a,b,c,d,...point(0,0))}
  })
  layer(0,0,1,opacity,()=>{
    const intro=1-step(51.21,51.95)
    if(intro>0)layer(x0,y0,k,intro,()=>{
      center(greeting,0,-82,30,composerInk,composerFace,'600')
      center(composerNote,0,52,15,'#73736e',composerFace)
    })
    if(!mobile||!shift)layer(x0,mobile?89:76,1,step(51.32,52.06),()=>{
      title(open>.5?'Adjust the send button.':'Inspect the finished composer.',0,0,mobile?43:55,'italic')
    })
    const guides=step(51.86,53.16)
    if(guides>0)layer(0,0,1,(1-open)*guides,()=>{
      planes[0].apply()
      ruler(pen,viewport,guides)
      if(!mobile)center('8 px inset         6 px gap         '+nodes[0].radius+' px corners',w/2,h+58,16,blue)
    })
    if(spread>0){
      for(const [u,v] of [[6,6],[w-6,6],[w-6,h-6],[6,h-6]]){
        rule(pen,...planes[0].point(u,v),...planes[4].point(u,v),line,1.25,[4,6])
      }
    }
    for(const {n,apply,point} of planes){
      const {x,y,w:nw,h:nh,id}=n
      const [u,v]=point(x+nw/2,y+nh/2)
      const area=n.layer>1?Math.max(80,nw*k*.93):nw*k
      const height=n.layer>1?82:nh*k
      const hover=hit(u-area/2,v-height/2,area,height,'layer',n.layer)
      const active=selected===id||hover
      ctx.save()
      apply()
      if(!n.layer)composerPaper(pen,w,h,n.radius)
      else if(open>0)layer(0,0,1,open,()=>{
        rect(0,0,w,h,12,active?'rgba(197,243,246,.56)':'rgba(217,245,247,.23)')
        stroke(0,0,w,h,12,active?blue:'#7eabad',active?1.65:.7)
        for(const a of [12,w-12])for(const b of [12,h-12]){
          rule(pen,a-3,b,a+3,b,blue,.66)
          rule(pen,a,b-3,a,b+3,blue,.66)
        }
      })
      if(id==='field'){
        const value=input.placeholder??'Ask anything'
        ctx.save()
        rect(x,y,nw,nh,0)
        ctx.clip()
        type(value,x,y+14,input.promptSize??18,composerFace,'#93938d','','left',0)
        ctx.restore()
      }
      if(id==='attachment'&&input.showAttach!==false)composerButton(pen,'plus',x+20,y+20,40,input.attachIconSize??21)
      if(id==='mic')composerButton(pen,'mic',x+20,y+20,40,input.micIconSize??20)
      if(id==='send')composerSend(pen,x+nw/2,y+nh/2,size,radius,iconSize,input,o.clock,1-step(52.14,52.81))
      contour(pen,n,pop(51.19+.36*n.layer,52.88+.36*n.layer),active?ink:blue,active?2:.82)
      ctx.restore()
    }
    const labels=step(52.78,54.12)
    if(labels>0)for(const {n,point} of planes){
      const i=n.layer
      const left=i<3&&!(mobile&&i===1)
      const [x,y]=point(n.x+(left?0:n.w),n.y+n.h*.5)
      const xx=mobile?mix([106,405,114,446,700][i],[118,711,105,334,694][i],open):x0+(left?-767:749)*(1-.3*shift)
      const yy=mobile?mix([845,344,288,865,333][i],[1063,766,506,210,161][i],open)-shift*128:
        mix([827,379,562,740,387][i],[876,631,449,486,244][i],open)
      const end=mobile?xx:xx+(left?88:-88)
      const leg=mobile?end:end+(left?52:-52)
      const hover=hit(xx-81,yy-47,162,92,'layer',i)
      layer(0,0,1,labels,()=>{
        rule(pen,x,y,leg,yy,blue,1.3,[4,5])
        rule(pen,leg,yy,end,yy,blue,1.2)
        dot(x,y,4,blue)
        rect(xx-93,yy-38,186,76,2,'rgba(243,251,251,.96)')
        center(n.label,xx,yy-13,27,selected===n.id||hover?blue:ink,serif,'bold')
        center(n.w+' × '+n.h,xx,yy+20,21,blue)
      })
    }
    if(!live&&filmSelect>0)layer(1580+258*(1-filmSelect),cy,1.5,filmSelect,()=>{
      plate(-150,-159,300,318,28,.97)
      type('Send',-126,-123,20)
      const levels=[['Button size',size,32,48],['Corner radius',radius,0,24],['Icon size',iconSize,12,28]]
      for(const [i,[label,value,min,max]] of levels.entries()){
        const y=-81+i*69
        rect(-131,y,262,49,10,'#edf0f0')
        rect(-131,y,262*(value-min)/(max-min),49,10,'#cfdede')
        type(label,-118,y+24,16)
        type(value+' px',118,y+24,15,serif,ink,'','right')
      }
    })
  })
}
