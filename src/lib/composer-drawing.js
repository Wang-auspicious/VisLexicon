// The five nodes come from the same 560px composer we mount in the live scene.
// Transform anchors and artwork with the same affine map so callouts stay attached.
import {commandChip} from './skill-sequence.js'
const ink='#10272a', teal='#06676d', subdued='#47646a', white='#fff'
const mono='"Courier New",monospace', sans='Arial,sans-serif'
const mix=(a,b,p)=>a+(b-a)*p
const clamp=n=>Math.max(0,Math.min(n,1))
const command='/taste-blueprint'
export const atlasTerms=[
  {title:'Slash menu', key:'ai/ai-slash-composer', detail:'Type / to choose a command.'},
  {title:'Input chip', key:'gui/m3-input-chip', detail:'Focus a command to change it.'},
  {title:'Tags input', key:'form/tagsinput', detail:'Turn a word into a removable tag.'},
  {title:'Multimodal drop', key:'agent/multimodaldrop', detail:'Attach an image to the prompt.'},
]
export const samplePrompt='Break down this prompt composer into editable layers.'

function guideLine(ctx,from,to,progress,stroke,dash=[],width=1.8) {
  if(progress<=0)return
  ctx.save()
  ctx.setLineDash(dash)
  ctx.lineWidth=width
  ctx.strokeStyle=stroke
  ctx.beginPath()
  ctx.moveTo(...from)
  ctx.lineTo(mix(from[0],to[0],clamp(progress)),mix(from[1],to[1],clamp(progress)))
  ctx.stroke()
  ctx.restore()
}

function clips(pen,x,y) {
  const c=pen.ctx
  pen.dot(x,y,20,'#edf3f3')
  c.save()
  c.translate(x-10,y-10)
  c.scale(20/24,20/24)
  c.lineWidth=1.85
  c.strokeStyle=ink
  c.stroke(new Path2D('M9 13.5 16 6.5a2 2 0 0 1 2.83 2.83l-9 9a4.5 4.5 0 0 1-6.36-6.36l8.5-8.5a6.5 6.5 0 0 1 9.19 9.19L13 20.82'))
  c.restore()
}
function piece(pen,node,progress,phase) {
  const {ctx,rect,dot,type,plate}=pen
  const {x,y,w,h,radius}=node
  const {text,tag,caret,attachment,wire}=phase
  const u=x+w/2, v=y+h/2
  if(node.id==='surface')plate(0,0,w,h,radius,.98)
  if(node.id==='command') {
    commandChip(pen,x,y,w,h,tag)
  }
  if(node.id==='attachment'&&attachment)clips(pen,u,v)
  if(node.id==='send'){
    dot(u,v,20,teal)
    guideLine(ctx,[u,v+8],[u,v-8],1,white,[],1.7)
    for (const sign of [-1,1])guideLine(ctx,[u,v-8],[u+sign*6,v-2],1,white,[],1.7)
  }
  if(node.id==='field'){
    const end=type(text,x,y+12,16,sans,ink,'','left',-.008)
    if(caret)rect(x+end+2,y+1,1.7,21,0,teal)
  }
  if(progress>0&&wire) {
    const length=2*(w+h)+(Math.PI*2-8)*radius
    ctx.save()
    ctx.globalAlpha*=wire
    ctx.setLineDash([length*progress,length+5])
    ctx.lineWidth=1.25
    ctx.strokeStyle=teal
    rect(x,y,w,h,radius)
    ctx.stroke()
    ctx.restore()
  }
}

export function drawComposerPlan(pen,options) {
  const {ctx,layer,rect,stroke,plate,dot,center,type,title,button,tile}=pen
  const {t,mobile,W,H,cx,cy,step,pop,show,hit,aim,input,art,live}=options
  const {nodes,viewport}=art.plan
  const entered=1
  const trace=step(32.54,33.94)
  const unwind=step(42.46,44.35)
  const wire=trace*(1-unwind)
  const atlas=show(43.25,44.3,47.4,48.06)
  const finish=pop(47.75,48.65)
  const exploded=step(36.5,39.94)*(1-step(42.44,44.07))
  const separation=exploded*(input.separation??1)
  const k=mobile?1.24:2.02
  const scale=k*(1-.26*exploded)*(1+.4*(1-entered))
  const topOffset=(mobile?248:156)*atlas
  const x0=cx, y0=cy+14+155*(1-entered)-topOffset
  const fade=1-step(50.18,51.12)
  const prompt=t>47.96?'Shader Lens Blur':samplePrompt
  const text=prompt.slice(0,Math.floor(prompt.length*clamp((t-29.56)/2.09)))
  const tag=t>47.96?'/taste-hunt':command
  const wireData={text,tag,caret:t<31.62,attachment:input.showAttach??(t<48.7||t>49.74),wire}
  const planReady=step(34.72,35.97)
  const axes=nodes.map((n,i)=>{
    const lift=((2-i)*(mobile?114:82)-(i===3?47:0))*separation
    const lean=(input.lean??0)*.16
    const dx=exploded*(mobile ? .32:.48)
    const dy=exploded*(-.232+lean)
    const xy=1-.17*exploded, yy=1-.355*exploded
    const x=x0+scale*((i-2)*7*separation)
    const y=y0+scale*lift+(mobile?15:23)*exploded
    function world(a,b) {
      a-=viewport.w/2; b-=viewport.h/2
      return [x+scale*(a*xy+b*dx),y+scale*(a*dy+b*yy)]
    }
    const origin=world(0,0)
    return {n,world,transform:()=>ctx.transform(xy*scale,dy*scale,dx*scale,yy*scale,...origin)}
  })
  // A four-pixel grid at drawing scale, with longer witness marks every five cells.
  if(wire>0)layer(0,0,1,wire*.62,()=>{
    for(let i=0;i<W;i+=32)guideLine(ctx,[i,0],[i,H],1,i%160?'#dbe9eb':'#bccfd2',[],.85)
    for(let i=0;i<H;i+=32)guideLine(ctx,[0,i],[W,i],1,i%160?'#dbe9eb':'#bccfd2',[],.85)
  })
  const heading=wire>.4?(exploded>.55?'Exploded view':'Blueprint'):atlas>.42?'Visual Atlas':finish>.4?'Prompt Composer':'Taste Mode'
  if(!input.editor)layer(cx,0,1,entered*(1-step(50.12,50.89)),()=>{
    title(heading,0,mobile?90:87,mobile?68:76)
    center(wire>.4?'Cult UI    /    Prompt Composer':atlas>.42?'Input patterns':finish>.4?'Cult UI':'Skills',0,161,mobile?27:26,teal)
  })
  if(input.editor){aim(...input.editor,10);return}
  const back=axes[0],front=axes[4]
  // Vertical registration lines track the corners, even while rotating.
  if(exploded>0)for(const [x,y] of [[6,6],[554,6],[6,168],[554,168]]) {
    guideLine(ctx,back.world(x,y),front.world(x,y),separation,'#548e92',[7,9])
  }
  layer(0,-step(50.18,51.12)*144,1,entered*fade,()=>{
    for(const {n,transform} of axes){
      ctx.save()
      transform()
      if(n.layer>0&&exploded>0) {
        layer(0,0,1,exploded,()=>{
          rect(0,0,560,174,20,'rgba(227,249,249,.32)')
          stroke(0,0,560,174,20,'rgba(26,124,134,.62)',1.1)
          for(const [x,y] of [[14,14],[546,14],[14,160],[546,160]])dot(x,y,1.8,teal)
        })
      }
      piece(pen,n,pop(32.6+n.layer*.4,34+n.layer*.4),wireData)
      ctx.restore()
    }
  })
  const dims=show(33.04,34.4,36.9,38.2)
  if(dims>0)layer(0,0,1,dims,()=>{
    const [x,y]=back.world(0,0),[r,b]=back.world(560,174)
    const a=y-76
    for(const u of [x,r]) {
      guideLine(ctx,[u,y-9],[u,a-18],dims,teal)
      guideLine(ctx,[u-8,a+8],[u+8,a-8],dims,teal)
    }
    guideLine(ctx,[x,a],[cx-77,a],dims,teal)
    guideLine(ctx,[r,a],[cx+77,a],dims,teal)
    center('560 px',cx,a,29,teal,mono)
    if(!mobile) {
      const bot=r+78
      for(const v of [y,b])guideLine(ctx,[r+14,v],[bot+15,v],1,teal)
      guideLine(ctx,[bot,y],[bot,b],1,teal)
      layer(bot,y0,1,1,()=>{
        rect(-72,-21,144,42,7,'#f5fbfb')
        center('174 px',0,1,26,teal,mono)
      },Math.PI/2)
    }
    const bottom=b+71
    center('16 px padding     /     12 px gap     /     20 px radius',cx,bottom,mobile?23:27,teal,mono)
  })
  // Labels anchor to the exact top-left corner or circular control centre.
  const names=['Surface','Text area','Skill chip','Attach','Send']
  const ends=
    [[98,864],[98,545],[98,258],[1550,582],[1550,318]]
  if(wire>0)for(const {n,world} of axes) {
    const i=n.layer
    const visible=step(34.34+i*.31,34.97+i*.31)*(1-unwind)
    const [a,b]=world(n.x+(i>2?n.w/2:4),n.y+(i>2?n.h/2:0))
    if(!visible)continue
    layer(0,0,1,visible,()=>{
      if(mobile) {
        const tx=[60,580,52,52,594][i]
        const ty=mix([965,960,269,853,842][i],[1018,863,312,215,204][i],exploded)
        const elbow=tx+67
        guideLine(ctx,[a,b],[elbow,ty+18],visible,teal,[6,6])
        rect(tx-11,ty-26,183,54,8,'#eef9f9')
        type(names[i],tx+1,ty,29,sans,teal,'bold')
      }else{
        const [tx,ty]=ends[i]
        const left=i<=2
        const edge=left?tx+155:tx
        const turn=left?edge+58:edge-52
        guideLine(ctx,[a,b],[turn,ty],visible,teal,[6,6])
        guideLine(ctx,[turn,ty],[edge,ty],visible,teal)
        const textX=left?tx:tx+15
        type('0'+(i+1),textX,ty-30,23,mono,teal)
        type(names[i],textX,ty+9,30,sans,ink,'bold')
        type(n.w+' × '+n.h,textX,ty+50,24,mono,subdued)
      }
      dot(a,b,6,teal)
    })
  }
  if(atlas>0)layer(cx,cy+204,1,atlas,()=>{
    const active=input.term??Math.min(3,Math.floor(clamp((t-44)/3.4)*4))
    const cols=mobile?2:4
    atlasTerms.forEach((o,i)=>{
      const w=mobile?341:376,h=mobile?171:210
      const x=(i%cols-(cols-1)/2)*(w+21), y=mobile?Math.floor(i/2)*202-116:50
      layer(x,y,1,pop(43.61+i*.115,44.49+i*.115),()=>{
        plate(-w/2,-h/2,w,h,20)
        if(active===i)stroke(-w/2,-h/2,w,h,20,teal,3)
        if(i===0){
          button('/  taste-hunt',-106,-h*.36,212,56,'#e5f5f6',teal,26)
        }else if(i===1){
          rect(-93,-h*.36,186,57,29,'#dcf4f5')
          center('Cult UI    ×',0,-h*.36+30,27,teal)
        }else if(i===2){
          for(const [j,n] of ['UI','React'].entries())button(n,-103+j*110,-h*.36,98,53,'#e2eff2',ink,24)
        }else{
          for(let j=0;j<3;j++)tile(art.works[j+1].image,-101+70*j,-h*.38,62,66,10)
        }
        center(o.title,0,39,mobile?28:30)
        if(!mobile)center('Open Atlas  ↗',0,77,20,teal)
      })
      hit(cx+x-w/2,cy+204+y-h/2,w,h,'atlas',i)
    })
    center(atlasTerms[active].detail,0,mobile?272:252,mobile?28:33,ink)
  })
  if(finish>0&&!live)layer(cx,cy+340,1,finish*fade,()=>{
    const checks=[['showAttach',t<48.7||t>49.74],['autoGrow',t>49.39]]
    for(const [i,[name,value]] of checks.entries()){
      layer((i-.5)*370,0,1,1,()=>{
        type(name,-131,0,32,mono,ink)
        rect(78,-20,76,41,21,value?teal:'#b7c4c6')
        dot(value?133:99,0,15,white)
      })
    }
  })
  const index=input.node??clamp((t-34.6)/6.7)*4
  const anchor=i=>{
    const axis=axes[Math.min(4,i)]
    const {x,y,w,h,layer}=axis.n
    return axis.world(x+(layer>2?w/2:-4),y+(layer>2?h/2:-2))
  }
  const a=anchor(Math.floor(index)),b=anchor(Math.ceil(index))
  const sub=clamp(((index%1)-.6)/.4)
  const fraction=sub*sub*(3-2*sub)
  let x=mix(a[0],b[0],fraction), y=mix(a[1],b[1],fraction)
  if(t<34.5) {
    const progress=step(32.52,34.51)
    const points=[[8,31],[181,31],[0,0],[560,0],[560,174],[0,174],[0,0]]
    const u=t<32.52?step(29,32.44):1+progress*4.99
    const i=Math.floor(u),p=u-i
    ;[x,y]=back.world(mix(points[i][0],points[i+1][0],p),mix(points[i][1],points[i+1][1],p))
  }
  if(t>43.42) {
    const i=input.term??[1,2,3].reduce((v,j)=>v+step(44+.85*j-.18,44+.85*j+.18),0)
    const cols=mobile?2:4
    const col=mobile?1-Math.abs(1-i%2):i
    const u=(col-(cols-1)/2)*(mobile?362:397)
    x=mix(cx+scale*240,cx+u,atlas)
    y=mix(cy+scale*82,cy+204+(mobile?clamp(i-1)*202-203:-58),atlas)
  }
  aim(x,y,10+3*planReady)
}
