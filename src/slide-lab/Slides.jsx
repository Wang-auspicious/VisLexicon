import {useEffect,useId,useMemo,useRef,useState} from 'react'
import {pagesFor,brief} from './catalog.js'
import './slides.css'

const pictures=[
 new URL('../process/media/source-0.webp',import.meta.url).href,
 new URL('../process/media/source-1.webp',import.meta.url).href,
 new URL('../process/media/source-2.webp',import.meta.url).href,
 new URL('../process/media/source-3.webp',import.meta.url).href,
 new URL('../process/media/source-4.webp',import.meta.url).href,
 null,
 new URL('../process/media/source-6.webp',import.meta.url).href,
 new URL('../process/media/source-7.webp',import.meta.url).href,
 null,
 new URL('../process/media/source-9.webp',import.meta.url).href,
 null,
 null,
 null,
]
async function getImage(index){
 const img=new Image()
 img.src=pictures[index]
 await img.decode()
 const c=document.createElement('canvas')
 c.width=img.naturalWidth;c.height=img.naturalHeight
 c.getContext('2d').drawImage(img,0,0)
 const blob=await new Promise(resolve=>c.toBlob(resolve))
 return new Uint8Array(await blob.arrayBuffer())
}
const mix=(a,b,u)=>a+(b-a)*u
function between(a,b,u){
 const o={...(u<.5?a:b)}
 for(const key of ['x','y','w','h','size','turn'])if(a[key]!=null&&b[key]!=null)o[key]=mix(a[key],b[key],u)
 if(a.crop)o.crop=a.crop.map((x,i)=>mix(x,b.crop[i],u))
 return o
}
function ObjectView({o,uid}){
 const {x,y,w,h}=o,cx=x+w/2,cy=y+h/2
 const fill=o.fill||'none'
 const style={fill,stroke:o.stroke||'none',strokeWidth:o.line||1}
 const contour=o.paths?<path d={o.paths.map(path=>'M'+path.map(([u,v])=>(x+w*u)+','+(y+h*v)).join('L')+(o.open?'':'Z')).join(' ')} fillRule="evenodd" clipRule="evenodd" strokeLinejoin="round" strokeLinecap="round" {...style}/>:o.kind==='ellipse'?<ellipse cx={cx} cy={cy} rx={w/2} ry={h/2} {...style}/>:
   o.points?<polygon points={o.points.map(([u,v])=>(x+w*u)+','+(y+h*v)).join(' ')} {...style}/>:
   <rect x={x} y={y} width={w} height={h} rx={o.kind==='roundRect'?Math.min(w,h)/6:0} {...style}/>
 let image
 if(o.src!=null){
   const [l,t,r,b]=o.crop,iw=w/(1-l-r),ih=h/(1-t-b)
   image=<><clipPath id={uid}>{contour}</clipPath><image clipPath={'url(#'+uid+')'} href={pictures[o.src]} preserveAspectRatio="none" x={x-iw*l} y={y-ih*t} width={iw} height={ih}/></>
 }
 return <g opacity={o.alpha??1} transform={[(o.turn?'rotate('+o.turn+' '+cx+' '+cy+')':''),(o.flipX?'translate('+(2*cx)+' 0) scale(-1 1)':'')].filter(Boolean).join(' ')||undefined}>
  {image}{contour}
  {o.text&&<text x={o.left?x:o.right?x+w:cx} y={cy} fill={o.ink} textAnchor={o.left?'start':o.right?'end':'middle'} dy=".34em" fontSize={o.size} fontWeight={o.bold?700:400} fontFamily={o.serif?"Georgia, Source Han Serif SC, SimSun, serif":"Arial, Microsoft YaHei, sans-serif"}>{o.text}</text>}
 </g>
}
function guides(nodes,axis){
 const side=axis==='x'?'w':'h',max=axis==='x'?960:540
 const edges=nodes.flatMap(o=>[o[axis],o[axis]+o[side]]).filter(v=>v>14&&v<max-14)
 const groups=[]
 for(const edge of edges){
   const current=groups.find(g=>Math.abs(edge-g.value)<7)
   if(current)current.weight++
   else groups.push({value:edge,weight:1})
 }
 return groups.sort((a,b)=>b.weight-a.weight).slice(0,5).map(g=>g.value)
}
function Layout({page,label,view}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'')
 const shapes=view==='structure',guiding=view==='alignment'
 const nodes=page.nodes
 return <svg className="slide-stage" viewBox="0 0 960 540" role="img" aria-label={label} style={{background:shapes?'#f2f1ed':page.bg}}>
   {nodes.map((node,i)=>{
     if(!shapes)return <ObjectView key={node.id} uid={id+'-node-'+i} o={node}/>
     if(node.text){
       const width=Math.min(node.w,[...node.text].reduce((a,ch)=>a+node.size*(ch.charCodeAt(0)>255?1:.59),0))
       return <rect key={node.id} x={node.left?node.x:node.x+(node.w-width)/2} y={node.y+(node.h-node.size*.8)/2} width={width} height={node.size*.8} fill={node.size>=32?'#212123':'#686968'} stroke="#f2f1ed" strokeWidth="1"/>
     }
     const {src,fill,stroke,...s}=node
     return <ObjectView key={node.id} uid={id+i} o={{...s,fill:src!=null?'#a5a6a5':fill?'#d2d0ca':null,stroke:src!=null?'#efede7':stroke?'#777574':null}}/>
   })}
   {guiding&&<g stroke="#fd4917" strokeWidth="2" strokeDasharray="8 5">
     {guides(nodes,'x').map(x=><line key={'x'+x} x1={x} x2={x} y1="0" y2="540"/>)}
     {guides(nodes,'y').map(y=><line key={'y'+y} x1="0" x2="960" y1={y} y2={y}/>)}
   </g>}
 </svg>
}
function Stage({pages,pos,label}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'')
 const index=Math.min(1,Math.floor(pos)),u=pos-index
 return <svg className="slide-stage" viewBox="0 0 960 540" aria-label={label} role="img" style={{backgroundColor:pages[index].bg}}>
  {pages[index].nodes.map((a,j)=><ObjectView key={a.id} uid={uid+'-pic-'+j} o={between(a,pages[index+1].nodes[j],u)}/>)}
 </svg>
}
function usePlay(ms,start=0){
 const [pos,at]=useState(start),[playing,set]=useState(false)
 const raf=useRef(null)
 const stop=()=>{cancelAnimationFrame(raf.current);set(false)}
 const seek=value=>{stop();at(value)}
 function play(from=0,to=2){
  stop()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){at(to);return}
  at(from);set(true)
  const start=performance.now(),dir=to>=from?1:-1
  function frame(now){
   const raw=Math.max(0,(now-start)/ms)
   if(raw>=Math.abs(to-from)){at(to);set(false);return}
   const n=Math.floor(raw),u=raw-n
   at(from+dir*(n+u*u*(3-2*u)))
   raf.current=requestAnimationFrame(frame)
  }
  raf.current=requestAnimationFrame(frame)
 }
 useEffect(()=>()=>cancelAnimationFrame(raf.current),[])
 return {pos,seek,play,stop,playing}
}
export function SlideCover({item,en}){
 const pages=useMemo(()=>pagesFor(item,en),[item,en])
 const title=en?item.en:item.zh
 return item.lesson.sheet?<Layout page={item.lesson.sheet} label={title}/>:<Stage pages={pages} pos={item.lesson.base==='edgeflip'?0:1} label={title}/>
}
export function SlideCard({item,en,open}){
 const pages=useMemo(()=>pagesFor(item,en),[item,en])
 const sheet=item.lesson.sheet
 const still=item.lesson.base==='edgeflip'?0:1
 const {pos,play,seek}=usePlay(770,still)
 const hover=()=>{if(!sheet)play()}
 const [copied,setCopied]=useState('')
 const title=en?item.en:item.zh
 return <article className="rl-study rl-card slide-card" onMouseEnter={hover} onMouseLeave={()=>seek(still)}>
   <button className="slide-open" onClick={open} onFocus={hover} onBlur={()=>seek(still)}>
     {sheet?<Layout page={sheet} label={title}/>:<Stage pages={pages} pos={pos} label={title}/>}
     <h2>{title}</h2>
     <p>{en?item.de:item.dz}</p>
   </button>
   <div className="slide-foot"><span>{sheet?(en?'Layout':'单页版式'):(en?'Morph':'平滑动效')}</span>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(brief(item,en));setCopied(en?'Copied':'已复制')}catch{open()}}}>{copied||(en?'Copy prompt':'复制指令')}</button>
   </div>
 </article>
}
export function SlideDetail({item,en,back}){
 const [ms,setMs]=useState(item.lesson.ms),[message,tell]=useState('')
 const {pos,seek,play,stop,playing}=usePlay(ms)
 const [view,setView]=useState('finished')
 const sheet=item.lesson.sheet
 const pages=useMemo(()=>pagesFor(item,en),[item,en])
 const prompt=useMemo(()=>brief(item,en,ms),[item,en,ms])
 const title=en?item.en:item.zh
 const say=(zh,other)=>en?other:zh
 const instructions=useRef(null)
 const step=n=>play(Math.round(pos),Math.max(0,Math.min(2,Math.round(pos)+n)))
 async function download(){
   tell(say('正在生成小样…','Building the file…'))
   try{
     const {toPptx}=await import('./package.js')
     const file=await toPptx(pages,ms,getImage)
     const url=URL.createObjectURL(file)
     const link=document.createElement('a')
     link.href=url;link.download=title+'.pptx';link.click()
     setTimeout(()=>URL.revokeObjectURL(url),30000)
     tell('')
   }catch{tell(say('生成失败，请检查图片能否加载后重试。','Check the example images and try again.'))}
 }
 return <article className="slide-detail">
   <div className="rl-breadcrumb"><button onClick={back}>{say('← 返回列表','← Back')}</button>　{en?item.groupEn:item.groupZh}</div>
   <h2>{title}</h2><p>{en?item.de:item.dz+'。'}</p>
   <div className="slide-work"><div>
    {sheet?<><div className="slide-player"><Layout page={sheet} label={title} view={view}/></div>
     <div className="layout-toggle">{[['finished','成品','Slide'],['structure','版式骨架','Structure'],['alignment','对齐线','Guides']].map(([key,zh,english])=><button key={key} aria-pressed={view===key} onClick={()=>setView(key)}>{say(zh,english)}</button>)}</div>
     <small>{view==='structure'?say('深色表示文字层级，中灰表示图片，浅灰表示图形。','Dark bars indicate type, medium grey marks images, light grey marks shapes.'):view==='alignment'?say('虚线标出主要对象边缘，不会写入下载的文件。','Dashed guides are for inspection only.'):say('查看骨架，可以先看比例和留白。','Inspect structure to compare scale and spacing.')}</small>
    </>:<><div className="slide-player" tabIndex={0} onKeyDown={e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
    }}><Stage pages={pages} pos={pos} label={title}/></div>
    <div className="slide-play">
     <button onClick={()=>playing?stop():play(pos>=1.999?0:pos)}>{playing?say('暂停','Pause'):say('播放','Play')}</button>
     <input type="range" min={0} max={2} step={.01} aria-label={say('预览进度','Position')} value={pos} onChange={e=>seek(+e.target.value)}/>
     <button aria-label={say('上一步','Back one step')} disabled={pos<.5} onClick={()=>step(-1)}>←</button>
     <button aria-label={say('下一步','Next step')} disabled={pos>=1.5} onClick={()=>step(1)}>→</button>
     <output>{Math.round(pos)+1} / 3</output>
    </div>
    <div className="slide-frames">{pages.map((_,i)=><button key={i} aria-pressed={Math.round(pos)===i} onClick={()=>seek(i)}><Stage pages={pages} pos={i} label={title+' '+(i+1)}/></button>)}</div></>}
   </div>
   <div className="slide-tools">
     {!sheet&&<label>{say('每次平滑','Duration')}<input type="range" min="400" max="2400" step="100" value={ms} onChange={e=>{stop();tell('');setMs(+e.target.value)}}/><output>{(ms/1000).toFixed(1)} s</output></label>}
     <button className="slide-copy" onClick={async()=>{try{await navigator.clipboard.writeText(prompt);tell(sheet?say('已复制单页排版指令','Copied layout instructions'):say('已复制三页对象和切换指令','Copied all three states'))}catch{instructions.current.open=true;tell(say('请在下方选中指令复制','Select the instructions below'))}}}>{say('复制给 Agent','Copy for agent')}</button>
     <button className="slide-down" onClick={download}>{sheet?say('下载可编辑单页','Download slide'):say('下载可编辑小样','Download editable slides')} ↓</button>
     <small role="status">{message}</small>
     {sheet?<><h3>{say('为什么这样排','Layout notes')}</h3><p>{sheet.tip}。</p><p>{say('替换为自己的内容时先保留主次和留白。图表与表格使用独立形状和文本，数字为排版示例。','Preserve the hierarchy and spacing. Charts and tables are editable shapes and text with illustrative numbers.')}</p></>:<>
     {item.lesson.tip&&<p>{item.lesson.tip}。</p>}
     <h3>{say('在演示文稿里复用','Reuse in PowerPoint')}</h3>
     <p>{say('把三页一起复制到演示文稿，保留源格式。按顺序替换文字和图片，保留选择窗格里的同名对象。','Copy all three slides with source formatting. Replace content without renaming matched objects.')}</p>
     <p>{say('放映时单击或滚动翻页。第 2、3 页使用对象平滑，不支持时退为淡化。网页演示运动路径，实际节奏以放映为准。','Advance by click or wheel. Slides 2 and 3 use Morph with a Fade fallback. Browser timing is illustrative.')}</p></>}
   </div></div>
   <details ref={instructions}><summary>{say('查看完整指令与坐标','View prompt and coordinates')}</summary><pre>{prompt}</pre></details>
 </article>
}
