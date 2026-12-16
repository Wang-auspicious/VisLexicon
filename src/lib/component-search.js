import {paintIcon} from './skill-sequence.js'

const ink='#15282b'
const mix=(a,b,k)=>a+(b-a)*k
const phrases=['Show me UI components',' for a dashboard',' that visualize data',' on a globe.']
const sans='"Anthropic Sans",Arial,sans-serif'

export function filterSelection(rows,level){
  return rows.filter(row=>
    (level<1||row.dashboard)&&(level<2||row.visualization)&&(level<3||row.featured))
}

function queryLines(ctx,query,maxWidth,size){
  ctx.font=size+'px "Anthropic Serif",Georgia,serif'
  ctx.letterSpacing='0px'
  const lines=['']
  for(const word of query.split(' ')){
    const next=(lines.at(-1)+' '+word).trim()
    if(ctx.measureText(next).width>maxWidth)lines.push(word)
    else lines[lines.length-1]=next
  }
  return lines
}

function poster(pen,row,w,h,hover,detail){
  const {ctx,rect,plate,type,layer}=pen
  const r=detail?22:12
  plate(-w/2,-h/2,w,h,r)
  rect(-w/2,-h/2,w,h,r)
  ctx.clip()
  // Contain each original frame, extending its own backdrop in taller slots.
  const img=row.image
  const scale=Math.min(w/img.width,h/img.height)
  const width=scale*img.width,height=scale*img.height
  const col=(w-width)/2,bar=(h-height)/2
  if(col>.01){
    ctx.drawImage(img,0,0,1,img.height,-w/2,-h/2,col+1,h)
    ctx.drawImage(img,img.width-1,0,1,img.height,width/2-1,-h/2,col+1,h)
  }
  if(bar>.01){
    ctx.drawImage(img,0,0,img.width,1,-w/2,-h/2,w,bar+1)
    ctx.drawImage(img,0,img.height-1,img.width,1,-w/2,height/2-1,w,bar+1)
  }
  ctx.drawImage(img,-width/2,-height/2,width,height)
  if(hover&&!detail){
    layer(0,h/2-23,Math.min(1,w/260),1,()=>{
      ctx.font='500 20px '+sans
      const width=32+ctx.measureText(row.title).width
      rect(-width/2,-18,width,36,18,'#102125')
      type(row.title,0,0,20,sans,'white','500','center')
    })
  }
}

export function drawSearch(pen,o,groups){
  const {t,cx,cy,mobile,step,pop,hit,art}=o
  const {layer,plate,type,ctx,rect,center}=pen
  const progress=[step(15.04,16.55),step(18.16,19.31),step(20.61,21.89),step(22.8,23.81)]
  const query=phrases.map((line,i)=>line.slice(0,Math.floor(line.length*progress[i]))).join('')
  const reveal=pop(14.91,16.07),focus=step(24.91,26.25)
  const steps=[step(18.72,19.95),step(21.06,22.15),step(23.05,24.18)]
  const level=steps.filter(k=>k>.45).length
  const count=groups[level].length
  const bar=mobile?768:1650
  const top=(mobile?138:127)+116*(1-reveal)
  layer(cx,top,1,reveal*(1-step(24.91,25.59)),()=>{
    const height=mobile?181:110
    plate(-bar/2,-height/2,bar,height,40)
    paintIcon(pen,'search',-bar/2+49,0,mobile?36:44)
    const size=mobile?32:39
    const lines=queryLines(ctx,query,bar-(mobile?206:344),size)
    lines.forEach((line,i)=>{
      const x=-bar/2+89,y=(i-(lines.length-1)/2)*43
      const end=x+type(line,x,y,size)
      if(i===lines.length-1&&progress.some(k=>k>0&&k<1))
        rect(end+3,y-size*.5,2,size,1,ink)
    })
    const right=bar/2-(mobile?58:105)
    if(t>16.16)layer(right,0,1,step(16.16,16.7),()=>{
      center(mobile?String(count):count+(count===1?' match':' matches'),0,0,mobile?30:27,'#326366',sans)
    })
  })
  const cols=mobile?[4,3,2,1]:[5,3,3,1]
  const widths=mobile?[180,236,352,752]:[315,421,505,1032]
  function slot(row,i){
    const index=groups[i].indexOf(row)
    if(index<0)return null
    const w=widths[i],h=w*(mobile?[.81,.89,.72,.78][i]:[.59,.59,.625,.625][i])
    const n=cols[i],rows=Math.ceil(groups[i].length/n)
    const x=cx+(index%n-(n-1)/2)*(w+(mobile?12:22))
    const y=(mobile?675:609)+(Math.floor(index/n)-(rows-1)/2)*(h+18)
    return {x,y,w,h}
  }
  for(const row of groups[0]){
    let {x,y,w,h}=slot(row,0)
    let visible=1
    for(const [i,phase] of steps.entries()){
      const progress=Math.max(0,(phase-.14)/.86)
      const next=slot(row,i+1)
      if(!next){visible=(1-phase)**5;break}
      x=mix(x,next.x,progress);y=mix(y,next.y,progress)
      w=mix(w,next.w,progress);h=mix(h,next.h,progress)
    }
    const start=pop(16.1+y*.00036,17.7+y*.00036)
    if(visible*start<.01||focus===1||(!o.live&&focus>0))continue
    const over=visible>.8&&hit(x-w/2,y-h/2,w,h,'component',art.search.rows.indexOf(row))
    layer(x,y+250*(1-start),(over?1.028:1)*(.84+.16*visible),visible*start*(1-focus),()=>{
      poster(pen,row,w,h,over,steps[2]>.5)
    })
  }
  if(!o.live&&focus>0){
    const last=art.detail.length-2
    const clip=Math.min(1,Math.max(0,(t-26.03)/2.48))*last
    const index=Math.floor(clip)
    const showCode=step(28.44,28.78)
    // The globe stays registered as the 1000 px preview expands into the captured panel.
    const w=mix(widths[3],1650,focus),h=mix(widths[3]*.625,1056,focus)
    const x=cx-(.5-.346)*w*focus,y=mix(609,cy,focus)
    const controls=step(25.45,26.22)
    layer(cx,y,1,1-step(29.94,30.86),()=>{
      rect(-w/2,-h/2,w,h,mix(22,0,focus))
      ctx.clip()
      if(controls<1){
        rect(-w/2,-h/2,w,h,0,'#f6f8fb')
        ctx.drawImage(groups[3][0].image,x-cx-w/2,-w*.3125,w,w*.625)
      }
      layer(x-cx,0,1,controls,()=>{
        ctx.drawImage(art.detail[index],-.346*w,-h/2,w,h)
        const opacity=ctx.globalAlpha
        if(index<last){
          ctx.globalAlpha=opacity*(clip-index)
          ctx.drawImage(art.detail[index+1],-.346*w,-h/2,w,h)
        }
        if(showCode>0){
          ctx.globalAlpha=opacity*showCode
          ctx.drawImage(art.detail[last+1],-.346*w,-h/2,w,h)
        }
      })
    })
  }
}
