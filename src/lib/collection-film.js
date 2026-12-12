import {paintIcon,rule} from './skill-sequence.js'

const ink='#172726',teal='#155f62',serif='"Anthropic Serif", Georgia, serif'
const mix=(a,b,p)=>a+(b-a)*p
const tau=Math.PI*2
export const atlasTerms=[
  {name:'Stroke drawing',key:'svg/dashoffset'},
  {name:'Scroll type scale',key:'scrolllib/scrolltype'},
  {name:'Input chip',key:'gui/m3-input-chip'},
  {name:'Before and after',key:'media/beforeafter'},
]

export function drawCollection(pen,o){
  const {layer,title,center,ctx,tile}=pen
  const {cx,cy,mobile,t,step,pop,show,input,art,hit}=o
  const images=art.collection.filter(row=>row.group==='image')
  const slides=art.collection.filter(row=>row.group==='slide')
  const docs=art.collection.filter(row=>row.group==='skill')
  const m=mobile
  if(t<68.34){
    const p=pop(61.59,63.24)
    const spin=step(63.52,65.14)
    const shine=show(61.52,62.94,67.14,68.31)
    const r=(m?304:398)*p
    const x=mix(cx,m?cx:cx-263,spin), y=mix(cy,m?cy-82:cy,spin)
    layer(x,y,1,shine,()=>{
      ctx.save()
      ctx.beginPath()
      ctx.arc(0,0,r,-.65*Math.PI,-.65*Math.PI+tau*p)
      ctx.strokeStyle=teal;ctx.lineWidth=1.7;ctx.stroke()
      ctx.restore()
      for(let i=0;i<60;i++){
        const a=i*tau/60+.41*spin
        const l=i%5===0?20:6
        rule(pen,Math.sin(a)*(r+6),Math.cos(a)*(r+6),Math.sin(a)*(r+6+l),Math.cos(a)*(r+6+l),'#60868a',1.5)
      }
      if(spin<1)layer(0,0,.82+.18*p,p*(1-spin),()=>{
        title('Visual Atlas',0,0,m?86:117)
      })
      if(spin>0)layer(0,0,spin,spin,()=>{
        const progress=input.trace??step(64.15,66.86)
        paintIcon(pen,'paperclip',0,0,m?425:586,progress,ink,1)
        const a=progress*tau-.65*Math.PI
        const px=Math.cos(a)*r,py=Math.sin(a)*r
        pen.dot(px,py,10,ink)
        rule(pen,px-17,py,px+17,py,ink,1.4)
        rule(pen,px,py-17,px,py+17,ink,1.4)
      })
    })
    layer(m?cx:cx+490,m?cy+356:cy,1,show(64.29,65.47,67.33,68.07),()=>{
      title('Stroke drawing',0,-27,m?55:71)
      center('Dash offset',0,50,m?31:35,teal)
    })
    if(t>64.2)hit(x-r,y-r,2*r,2*r,'atlas',0)
  }
  if(t>67.19&&t<73.42){
    const p=step(67.53,70.99),away=step(70.97,73.4)
    const phrase='Scale'
    const size=(m?291:639)*(.24+.76*p)
    const x=cx, y=cy-48
    layer(x,y,1,show(67.29,68.44,71.4,73.42),()=>{
      ctx.save()
      ctx.font=size+'px '+serif;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.letterSpacing=(-.016-.028*p)*size+'px'
      const w=ctx.measureText(phrase).width
      ctx.fillStyle=ink;ctx.fillText(phrase,0,0)
      rule(pen,-w/2,.323*size,w/2,.323*size,'#437d84',1.5)
      const guide=mix(-w/2,w/2,p)
      rule(pen,guide,-size*.47,guide,size*.33,'#437d84',2)
      ctx.restore()
      center('Scroll type scale',0,.323*size+72,35,teal)
    })
    if(t<71.7)hit(0,0,cx*2,cy*2,'atlas',1)
    if(away>0){
      const radius=(m?294:416)*away
      layer(cx,cy,1,1-step(72.64,73.37),()=>{
        tile(images[0].image,-radius,-radius,radius*2,radius*2,radius)
      })
    }
  }
  if(t>72.43&&t<80.59){
    const showArt=show(72.43,73.49,79.38,80.58)
    const present=step(75.03,76.72)
    const focus=images[0]
    const x=mix(m?cx:cx+332,cx,present)
    const y=mix(m?cy+103:cy,cy,present)
    const height=mix(m?743:886,m?796:890,present)
    const width=height*focus.image.width/focus.image.height
    layer(m?cx:cx-405,m?177:cy,1,showArt*(1-present),()=>{
      title('Image prompts',0,-48,m?74:90)
      center('Architectural watercolor',0,m?28:59,m?34:39,teal)
    })
    for(let i=2;i>=1;i--){
      const row=images[i]
      const p=pop(75.34+i*.2,76.98+i*.2)
      const off=[0,-1,1,2][i]
      const w=m?274:365,h=m?435:596
      const xx=cx+off*p*(m?243:476)
      layer(xx,cy+56*(1-p),.79+.21*p,showArt*p,()=>{
        tile(row.image,-w/2,-h/2,w,h,5,25)
      },off*p*.105)
      hit(xx-w/2,cy-h/2,w,h,'resource',art.collection.indexOf(row))
    }
    layer(x,y,1,showArt,()=>{
      tile(focus.image,-width/2,-height/2,width,height,5,29)
    })
    hit(x-width/2,y-height/2,width,height,'resource',art.collection.indexOf(focus))
  }
  if(t>79.38&&t<85.88){
    const slide= Math.min(slides.length-1,Math.floor(Math.max(0,t-80.28)/1.13))
    const frame=show(79.39,80.42,84.82,85.83)
    layer(cx,m?210:100,1,frame,()=>title('Slides',0,0,m?94:83))
    const w=m?734:1344,h=w*9/16
    ctx.save()
    ctx.beginPath();ctx.rect(0,cy+50-h/2-21,cx*2,h+58);ctx.clip()
    for(let i=0;i<slides.length;i++){
      const item=slides[i]
      const p=pop(i?80.13+i*1.13:79.42,i?81.19+i*1.13:80.83)
      const out=step(80.49+(i+1)*1.13,81.42+(i+1)*1.13)
      if(p<=0||out>=1)continue
      layer(cx+w*(1-p)*1.22,cy+50-h*.44*out,(.88+.12*p)*(1-.12*out),frame*(1-out),()=>{
        tile(item.image,-w/2,-h/2,w,h,7,44)
      },(1-p)*.16-out*.1)
    }
    ctx.restore()
    if(slides[slide])hit(cx-w/2,cy+50-h/2,w,h,'resource',art.collection.indexOf(slides[slide]))
  }
  if(t>84.76){
    const frame=show(84.78,85.58,88.27,89.51)
    const each=m?178:385
    const all=docs.slice(0,4)
    for(const [i,row] of all.entries()){
      const p=pop(84.87+.16*i,86.45+.16*i)
      const w=each*(m?1.82:.97),h=m?262:443
      const x=cx+((i%(m?2:4))-(m ? .5:1.5))*(m?355:each+13)
      const y=m?cy+Math.floor(i/2)*292-117:cy+74
      const active=Boolean(o.pointer&&Math.abs(o.pointer.x-x)<w*.5&&Math.abs(o.pointer.y-y)<h*.5)
      layer(x,y+150*(1-p)+(active?-23:10*Math.sin(t*1.36+i)),active?1.07:1,frame*p,()=>{
        tile(row.image,-w/2,-h/2,w,h,7,14)
        center(['Plasma','Aurora','Bayer dither','Halftone'][i],0,h/2+33,m?23:28,ink)
      },(i-1.5)*(1-p)*.17)
      hit(x-w/2,y-h/2,w,h,'resource',art.collection.indexOf(row))
    }
    layer(cx,m?177:171,1,frame,()=>title('Design skills',0,0,m?77:103))
  }
}
