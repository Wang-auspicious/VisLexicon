import {commandChip,paintIcon,rule} from './skill-sequence.js'

const ink='#143638',blue='#2d747a',line='#66989b',white='#fff'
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
  const {cx,cy,mobile,t,step,pop,show,input,art,hit,live}=o
  const {viewport,nodes}=art.plan
  const {w,h}=viewport
  const opacity=step(50.61,51.36)*(1-step(61.24,62.64))
  if(!opacity||input.editor)return
  const open=step(54.41,57.5)
  const filmSelect=show(58.18,59.06,60.52,61.5)
  const amount=input.separation??(1-.27*show(59.5,60.44,60.66,61.55))
  const spread=open*amount
  const selected=live?input.inspector:filmSelect>.5?'send':null
  const shift=live?(input.inspector?1:0):filmSelect
  const k=(mobile?1.08:1.89)*(1-(mobile ? .1:.245)*open)*(1-shift*(mobile ? .2:.18))
  const x0=cx-(mobile?0:240)*shift,y0=cy+(mobile?23:20)-(mobile?178:0)*shift
  const tilt=input.tilt??0
  const planes=nodes.map((n,i)=>{
    const a=(1-.182*open)*k,b=(-.205+.126*tilt)*open*k,c=.455*open*k,d=(1-.345*open)*k
    const dx=x0+8*(i-2)*spread
    const dy=y0+((2-i)*(mobile?125:88)-(i===3?48:0))*spread*k
    const point=(u,v)=>[dx+a*(u-w/2)+c*(v-h/2),dy+b*(u-w/2)+d*(v-h/2)]
    return {n,point,apply:()=>ctx.transform(a,b,c,d,...point(0,0))}
  })
  layer(0,0,1,opacity,()=>{
    if(!mobile||!shift)title('/taste-blueprint',x0,mobile?95:74,mobile?59:57)
    const guides=step(51.08,53.16)
    if(guides>0)layer(0,0,1,(1-open)*guides,()=>{
      planes[0].apply()
      ruler(pen,viewport,guides)
      if(!mobile)center('16 px padding         12 px gap         20 px corners',w/2,h+58,16,blue)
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
      if(!n.layer)plate(0,0,w,h,20,.96)
      else if(open>0)layer(0,0,1,open,()=>{
        rect(0,0,w,h,12,active?'rgba(197,243,246,.56)':'rgba(217,245,247,.23)')
        stroke(0,0,w,h,12,active?blue:'#7eabad',active?1.65:.7)
        for(const a of [12,w-12])for(const b of [12,h-12]){
          rule(pen,a-3,b,a+3,b,blue,.66)
          rule(pen,a,b-3,a,b+3,blue,.66)
        }
      })
      if(id==='field'){
        const value=input.placeholder||'Help me shape a portfolio.'
        type(value.slice(0,46),x+3,y+16,19,serif,ink)
      }
      if(id==='command')commandChip(pen,x,y,nw,nh,input.command||'/taste-mode')
      if(id==='attachment'&&input.showAttach!==false){
        dot(x+20,y+20,20,'#edf4f4')
        paintIcon(pen,'paperclip',x+20,y+20,23)
        paintIcon(pen,'at',x+65,y+20,22)
      }
      if(id==='send'){
        const busy=input.isLoading??(filmSelect>.82&&t<60.14)
        dot(x+20,y+20,20,input.disabled?'#b3c3c4':ink)
        if(busy)layer(x+20,y+20,1,1,()=>{
          ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,9,0,4.71);ctx.strokeStyle=white;ctx.stroke()
        },o.clock*5)
        else paintIcon(pen,'arrow-up',x+20,y+20,24,1,white,2)
      }
      contour(pen,n,pop(51.19+.36*n.layer,52.88+.36*n.layer),active?ink:blue,active?2:.82)
      ctx.restore()
    }
    const labels=step(52.78,54.12)
    if(labels>0)for(const {n,point} of planes){
      const i=n.layer
      const left=i<3
      const [x,y]=point(n.x+(left?0:n.w),n.y+n.h*.5)
      const xx=mobile?[95,644,135,281,670][i]:x0+(left?-767:749)*(1-.3*shift)
      const yy=mobile?mix([973,955,230,981,902][i],[1045,901,319,212,213][i],open)-shift*128:
        mix([823,535,291,743,371][i],[850,566,299,567,287][i],open)
      const end=mobile?xx:xx+(left?88:-88)
      const leg=mobile?end:end+(left?52:-52)
      const hover=hit(xx-81,yy-47,162,92,'layer',i)
      layer(0,0,1,labels,()=>{
        rule(pen,x,y,leg,yy,blue,1.3,[4,5])
        rule(pen,leg,yy,end,yy,blue,1.2)
        dot(x,y,4,blue)
        rect(xx-85,yy-38,170,76,2,'rgba(243,251,251,.96)')
        center(n.label,xx,yy-13,27,selected===n.id||hover?blue:ink,serif,'bold')
        center(n.w+' × '+n.h,xx,yy+20,21,blue)
      })
    }
    if(!live&&filmSelect>0)layer(1580+258*(1-filmSelect),cy,1.5,filmSelect,()=>{
      plate(-150,-159,300,318,28,.97)
      type('Send',-126,-123,20)
      for(const [i,label] of ['Loading','Disabled'].entries()){
        const y=-63+i*54
        const on=i===0&&t<60.14
        type(label,-129,y,16)
        rect(81,y-15,50,30,15,on?ink:'#e2e6e6')
        dot(on?116:96,y,12,white)
      }
      type('Drawing',-129,44,16)
      rect(-131,71,262,44,10,'#edf0f0')
      rect(-131,71,262*amount,44,10,'#d3dddd')
      type('Separation',-118,93,15);type(amount.toFixed(2),118,93,14,serif,ink,'','right')
    })
  })
}
