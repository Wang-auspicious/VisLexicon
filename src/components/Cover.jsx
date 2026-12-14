import { useEffect, useRef, useState } from 'react'
import { chapters, galleryCamera } from '../lib/gallery-camera.js'
import { createAquaLight } from '../lib/aqua-light.js'
import ComponentCodeDetail from './ComponentCodeDetail.jsx'
import globe from '../assets/film/globe.json'
import folderUrl from '../assets/film/pocket.webp'
import { skills,composerScale,composerTime,composerNote,greeting,attachmentTypes } from '../lib/skill-sequence.js'
import { atlasTerms,techniques,techniqueAt } from '../lib/collection-film.js'
import FilmInspector from './FilmInspector.jsx'
import { iconPaths } from '../lib/film-icons.js'
import PromptComposer from './PromptComposer.jsx'
import gallery from '../assets/film/gallery.json'
import search from '../assets/film/component-index.json'
import plan from '../assets/film/composer-plan.json'
import collection from '../assets/film/collection/index.json'
import '../styles/cover.css'

const film = new URL('../assets/film/taste-mode.mp4', import.meta.url).href
const sites = import.meta.glob('../assets/film/gallery/*.webp', { eager:true, import:'default' })
const posters = import.meta.glob('../assets/film/components/*.jpg',{eager:true,import:'default'})
const demoUnit = {
  id:globe.id, nameEn:globe.title, nameZh:globe.title,
  sourceUrl:globe.sourceUrl, codeResource:{initialItem:globe, sourceAvailable:true},
}
const resources = import.meta.glob('../assets/film/collection/*.{jpg,webp}',{eager:true,import:'default'})
const START = chapters[0][0], END = chapters.at(-1)[0]
const clamp = v => Math.max(0, Math.min(1, v))
const fraction = t => clamp((t - START) / (END - START))

async function readImage(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

let textures
function loadTextures() {
  if (!textures) textures = Promise.all([
    Promise.all(gallery.map(async work => ({
      ...work, image:await readImage(sites['../assets/film/gallery/'+work.file]),
    }))),
    Promise.all(collection.map(async row=>({...row,image:await readImage(resources['../assets/film/collection/'+row.file])}))),
    readImage(folderUrl),
    Promise.all(search.rows.map(async row=>({
      ...row,image:await readImage(posters['../assets/film/components/'+row.file]),
    }))),
    document.fonts.load('400 19px "Anthropic Sans"'),
    document.fonts.load('400 36px "Anthropic Serif"'),
    document.fonts.load('italic 400 36px "Anthropic Serif"'),
  ]).catch(error => { textures = null; throw error })
  return textures
}

function Light({ paused=false }) {
  const ref=useRef(null)
  const phase=useRef(0)
  useEffect(()=>{
    const canvas=ref.current
    const draw=createAquaLight()
    const ctx=canvas.getContext('2d',{alpha:false})
    let frame,visible=false,last=-100
    function paint(now){
      if (now-last>=39 || paused) {
        if(!paused)phase.current+=Math.min(.09,(now-last)/1000)
        last=now
        const {clientWidth:w,clientHeight:h}=canvas
        const size=Math.min(1,640/Math.max(w,h,1))
        const width=Math.round(w*size),height=Math.round(h*size)
        if(canvas.width!==width || canvas.height!==height){
          canvas.width=width
          canvas.height=height
        }
        if(width&&height)draw(ctx,width,height,phase.current,.72)
      }
      if(!paused)frame=requestAnimationFrame(paint)
    }
    function resume(){
      cancelAnimationFrame(frame)
      if(visible && !document.hidden)frame=requestAnimationFrame(paint)
    }
    const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()})
    io.observe(canvas)
    const ro=new ResizeObserver(resume)
    ro.observe(canvas)
    document.addEventListener('visibilitychange',resume)
    return ()=>{
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange',resume)
      cancelAnimationFrame(frame)
    }
  },[paused])
  return <canvas ref={ref} className="cover-light" aria-hidden="true" />
}

function Film({ close }) {
  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog className="cover-theater" ref={dialog} aria-label="VisLexicon" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <button type="button" aria-label="Close film" onClick={close} autoFocus>×</button>
    <video src={film} aria-label="Taste Mode, an interactive design collection" controls autoPlay playsInline />
  </dialog>
}


// The camera follows the scroll position. A separate clock moves only the
// water, the prints and the orbit while the visitor studies a still frame.
function mountStory(host,canvas,works,art,state,jump,update) {
  const ctx=canvas.getContext('2d'), screen=canvas.parentElement
  const draw=galleryCamera(ctx,works,art)
  let size,target=START,time=state.current.paused?START:.3
  let drift=0,lift=0,clock=0,last,frame,visible=false
  let mouse=null,x=0,y=0,drag,selected=0
  let active=-1,hits=[],velocity=0
  const settings={}
  function request() {
    if (!frame && !document.hidden && visible)frame=requestAnimationFrame(paint)
  }
  function scroll() {
    const length=host.offsetHeight-screen.offsetHeight
    target=START+(END-START)*clamp(-host.getBoundingClientRect().top/Math.max(1,length))
    request()
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    const scale=Math.min(2,devicePixelRatio,Math.sqrt(2850000/(w*h)))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    const mobile=w/h<1.06
    const W=mobile?820:1920,H=mobile?1160:1080
    size={w,h,scale,mobile,W,H,zoom:Math.min(w/W,h/H)}
    scroll()
  }
  function find(p) {
    return p&&hits.findLast(a=>p.x>=a.x&&p.x<a.x+a.w&&p.y>=a.y&&p.y<a.y+a.h)
  }
  function paint(now) {
    frame=null
    if(!visible||document.hidden||state.current.blocked||!size?.zoom)return
    const paused=state.current.paused
    const dt=Math.min(.055,(now-(last??now-16))/1000)
    last=now
    const speed=paused?1:1-Math.exp(-dt*6.1)
    if(Math.abs(time-target)<.003)time=target
    else if(time<START&&target===START&&!paused)time=Math.min(START,time+dt*1.22)
    else time+=(target-time)*speed
    const chapter=Math.max(0,chapters.findLastIndex(([at],i)=>time>=(i?(at+chapters[i-1][0])/2:0)))
    if(active!==chapter){
      if(chapter!==15&&chapter!==16)state.current.inspect(null)
      active=chapter
      screen.dataset.chapter=String(active)
      update(active)
    }
    const {w,h,scale,mobile,zoom,W,H}=size
    const mx=mouse?clamp(mouse.x/W)*2-1:0,my=mouse?clamp(mouse.y/H)*2-1:0
    x+=(mx-x)*speed
    y+=(my-y)*speed
    const focus=find(mouse)?.action
    if(!paused){
      clock+=dt
      if(time>5.12&&time<7.9&&!drag&&focus!=='feature'){
        drift+=dt*(.077+velocity)
        velocity*=Math.exp(-dt*4.2)
      }
    }
    lift+=((focus==='open'?1:0)-lift)*speed
    const editor=time>=35.96&&time<36.51?'agent':time>=49.32&&time<composerTime.plan?'composer':''
    const detail=time>=25.6&&time<30.22
    if(screen.dataset.detail!==String(detail)){
      screen.dataset.detail=String(detail)
      state.current.setDetail(detail)
    }
    if(editor){
      screen.style.setProperty('--editor-scale',String(zoom*(editor==='agent'?(mobile?1.27:1.88):composerScale(mobile))))
      screen.style.setProperty('--editor-offset',zoom*(editor==='agent'?10:17)+'px')
    }
    if(screen.dataset.editor!==String(editor)){
      screen.dataset.editor=String(editor)
      state.current.toggleEditor(editor)
    }
    ctx.save()
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.translate(w/2,h/2)
    ctx.scale(zoom,zoom)
    ctx.translate(-W/2,-H/2)
    const {values,inspector}=state.current
    hits=draw(time,{live:true,lift,offset:x,vertical:y,drift,mobile,pointer:mouse,selected,clock,editor,
      ...settings,...values,inspector,zoom})
    ctx.restore()
    screen.dataset.time=time.toFixed(3)
    if(chapter===22 && screen.dataset.slide!==String(techniqueAt(time))){
      screen.dataset.slide=String(techniqueAt(time))
      state.current.setSlide(techniqueAt(time))
    }
    const action=find(mouse)?.action
    canvas.style.cursor=drag?'grabbing':action?'pointer':time<7.85?'grab':'default'
    if(time!==target||(!paused&&(time<9.5||(time>16&&time<26)||(time>85&&time<89)||(values.isLoading&&time>50&&time<62)))||Math.abs(x-mx)+Math.abs(y-my)>.005)request()
  }
  function position(e) {
    const b=canvas.getBoundingClientRect()
    return {x:size.W/2+(e.clientX-b.left-b.width/2)/size.zoom,y:size.H/2+(e.clientY-b.top-b.height/2)/size.zoom}
  }
  function down(e) {
    if(!size?.zoom||e.button!==0)return
    mouse=position(e)
    drag={...mouse,prev:mouse.x,target:find(mouse),drift}
    canvas.setPointerCapture(e.pointerId)
    request()
  }
  function move(e) {
    if(!size?.zoom)return
    mouse=position(e)
    if(drag?.target?.action==='atlas'&&drag.target.index===0){
      const h=drag.target
      settings.trace=clamp((mouse.x-h.x)/h.w)
    }
    if(drag?.target?.action==='compare'){
      const hit=drag.target
      settings.compare=clamp((mouse.x-hit.x)/hit.w)
      state.current.setCompare(settings.compare)
    }
    if(drag&&time>4.1&&time<7.95) {
      drift=drag.drift-(mouse.x-drag.x)*.0032
      velocity=Math.max(-1.25,Math.min(1.25,(drag.prev-mouse.x)*.03))
      drag.prev=mouse.x
    }
    request()
  }
  async function openResource(row) {
    if(row.group==='image'){
      const preview=art.collection.find(item=>item.href===row.href)
      if(preview)state.current.setResource(preview)
      return
    }
    if(row.group==='skill'){
      const documents=await import('../data/design-documents.json').then(m=>m.default).catch(()=>[])
      if(!host.isConnected)return
      if(!documents.some(item=>item.id===row.href.split('/').pop())){
        window.location.assign(row.source)
        return
      }
    }
    window.location.hash=row.href
  }
  function up(e) {
    if(!drag)return
    const p=position(e),hit=drag.target
    const tap=Math.hypot(p.x-drag.x,p.y-drag.y)*size.zoom<12
    drag=null
    if(tap&&hit) {
      const i=hit.index
      switch(hit.action){
        case 'feature':selected=i;jump(2);break
        case 'source':window.open(works[i].source,'_blank','noopener,noreferrer');break
        case 'component':jump(art.search.rows[i].featured?8:Math.min(8,active+1));break
        case 'channel':state.current.seek(i);break
        case 'skill':state.current.seek(skills[i].time);break
        case 'direction':settings.direction=i;break
        case 'layer':state.current.inspect(plan.nodes[i].id);break
        case 'resource':void openResource(art.collection[i]);break
        case 'technique':{
          const id=techniques[i][1]
          void import('../data/presentation-resources.json').then(({default:rows})=>{
            if(!host.isConnected||active!==22)return
            if(rows.some(row=>row.id===id))window.location.hash='/ppt/'+id
            else state.current.seek(techniques[(i+1)%techniques.length][2])
          })
          break
        }
        case 'system':void openResource({group:'skill',href:'/skills/design/skill-buildgreatproducts-design-system',source:'https://github.com/BuildGreatProducts/builder-os/blob/fb74cac0fc9d2d0ed920432ae64630b011029f9b/skills/design-system/SKILL.md'});break
        case 'compare':settings.compare=clamp((p.x-hit.x)/hit.w);state.current.setCompare(settings.compare);break
        case 'atlas':window.location.hash='/atlas/'+atlasTerms[i].key;break
        case 'library':jump(chapters.length);break
        default:jump(active+1)
      }
    }
    request()
  }
  function leave(){mouse=null;request()}
  function cancel(){drag=null;leave()}
  function manual(e){
    const {name,value}=e.detail
    if(name==='previous'||name==='next'){
      selected=(selected+works.length+(name==='next'?1:-1))%works.length
    }
    if(name==='compare')settings[name]=value
    request()
  }
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,pointerleave:leave,study:manual}
  for(const [key,fn] of Object.entries(events))canvas.addEventListener(key,fn)
  const io=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    host.dataset.front=String(entry.intersectionRatio>.19)
    if(visible)scroll()
  },{threshold:[0,.18,.2,.95]})
  io.observe(screen)
  const ro=new ResizeObserver(resize)
  ro.observe(canvas)
  document.addEventListener('visibilitychange',scroll)
  window.addEventListener('scroll',scroll,{passive:true})
  resize()
  return ()=>{
    io.disconnect();ro.disconnect();cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',scroll)
    window.removeEventListener('scroll',scroll)
    for(const [key,fn] of Object.entries(events))canvas.removeEventListener(key,fn)
  }
}

function PromptStudy({item,close}){
  const ref=useRef(null)
  const [copied,setCopied]=useState(false)
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} className="prompt-study" onCancel={close}>
    <img src={item.image.src} alt={item.title}/>
    <section><button onClick={close} type="button" aria-label="Close prompt">×</button>
    <h2>{item.title}</h2><p>{item.prompt}</p>
    <button type="button" onClick={async()=>{
      try{await navigator.clipboard.writeText(item.prompt);setCopied(true)}
      catch{window.prompt('Copy prompt',item.prompt)}
    }}>{copied?'Copied':'Copy prompt'}</button>
    <a href={item.source} target="_blank" rel="noreferrer">Original source</a></section>
  </dialog>
}

function AgentRequest({seek}) {
  const [command,setCommand]=useState(skills[0])
  const [text,setText]=useState(skills[0].prompt)
  const [menu,setMenu]=useState('')
  const [reference,setReference]=useState(null)
  const [copied,copy]=useState('')
  const field=useRef(null)
  const instruction=[command?.command,text.trim(),reference?.source].filter(Boolean).join(' ')
  const visible=skills.filter(s=>!text.startsWith('/')||s.command.startsWith(text))
  async function copyPrompt(){
    try{await navigator.clipboard.writeText(instruction);copy(instruction)}
    catch{window.prompt('Copy command',instruction)}
  }
  function send(){
    if(!text.trim())return
    if(command?.command==='/taste-hunt'||command?.command==='/taste-reframe'){
      window.location.hash=(command.command==='/taste-hunt'?'/components':'/atlas')+'?q='+encodeURIComponent(text.trim())
    }else seek(command?.time??composerTime.start)
  }
  function choose(row){
    setCommand(row)
    setText(row.prompt)
    setMenu('')
    field.current.focus({preventScroll:true})
  }
  return <div className="film-composer film-agent" onKeyDown={e=>{if(e.key==='Escape')setMenu('')}}>
    <div className="agent-card">
      <div className="agent-id"><i aria-hidden="true"/>Design agent
        {reference?<button className="skill-reference" type="button" aria-label="Remove reference" onClick={()=>setReference(null)}>
          <img src={sites['../assets/film/gallery/'+reference.file]} alt=""/>{reference.name} ×</button>:
          <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.file}/></svg>Composer.tsx</span>}
      </div>
      <div className="agent-message">
        {command&&<button type="button" className="skill-chip" aria-expanded={menu==='commands'}
          onClick={()=>setMenu(menu==='commands'?'':'commands')}>{command.command}</button>}
        <input ref={field} aria-label="Agent message" value={text} onChange={e=>{
          const next=e.target.value
          setText(next)
          setMenu(next.startsWith('/')?'commands':'')
          if(next.startsWith('/'))setCommand(null)
        }} onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return
          if(e.key==='Enter'){
            e.preventDefault()
            if(menu==='commands'){if(visible.length)choose(visible[0])}
            else if(!e.repeat)send()
          }
          if(e.key==='Backspace'&&!text)setCommand(null)
        }}/>
      </div>
      <div className="agent-actions">
        <button aria-label="Add site reference" type="button" onClick={()=>setMenu(menu==='attach'?'':'attach')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.paperclip}/></svg></button>
        <button aria-label="Choose command" type="button" onClick={()=>setMenu(menu==='commands'?'':'commands')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.at}/></svg></button>
        <button aria-label="Send to agent" type="button" disabled={!text.trim()} onClick={send}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths['arrow-up']}/></svg></button>
      </div>
    </div>
    {menu&&<div className="skill-menu" aria-label={menu==='commands'?'Commands':'Site references'}>
      {menu==='commands'?visible.map(row=><button key={row.command} type="button" onClick={()=>choose(row)}>
        <span>{row.command}</span><span>{row.name}</span>
      </button>):gallery.slice(0,4).map(work=><button key={work.file} type="button" onClick={()=>{setReference(work);setMenu('')}}>
        <img src={sites['../assets/film/gallery/'+work.file]} alt="" />{work.name}
      </button>)}
      {menu==='commands'&&!visible.length&&<button type="button" onClick={()=>setText('/')}>See all commands</button>}
    </div>}
    {instruction&&!menu&&<div className="skill-switches"><button type="button" className="story-action" onClick={copyPrompt}>
      {copied===instruction?'Copied':'Copy command'}</button></div>}
  </div>
}

function Composer({values}) {
  const [text,setText]=useState('')
  const [menu,setMenu]=useState(false)
  const [sample,setSample]=useState('')
  const [attachment,setAttachment]=useState('')
  const field=useRef(null)
  function example(kind){
    setMenu(false)
    setSample(kind==='voice'?'Voice example':'Dictation example')
    setText(kind==='voice'?'Interactive globe':'Image slider')
    field.current.querySelector('textarea').focus({preventScroll:true})
  }
  function attach(accept){
    const input=field.current.querySelector('input[type=file]')
    input.accept=accept
    input.click()
    setMenu(false)
  }
  return <div ref={field} className="film-composer film-finished" onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
    <div className="composer-welcome">{greeting}</div>
    <PromptComposer value={text} {...values} onChange={e=>{setText(e.target.value);setSample('');setMenu(false)}}
      expanded={menu} onVoice={example} onAttach={()=>setMenu(!menu)}
      onSend={()=>{window.location.hash='/components?q='+encodeURIComponent(text.trim())}}/>
    <input type="file" hidden onChange={e=>{
      setAttachment(e.target.files?.[0]?.name||'')
      e.target.value=''
    }}/>
    {menu?<div className="skill-menu composer-menu">
      {attachmentTypes.map(([icon,label,accept])=><button key={icon} type="button" onClick={()=>attach(accept)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths[icon]}/></svg>{label}
      </button>)}
    </div>:<div className="composer-hint" role="status">
      {attachment?<button type="button" aria-label="Remove attachment" onClick={()=>setAttachment('')}>Local preview · {attachment} ×</button>:
        sample?sample+' · Press Enter to search.':text?'Press Enter to search components.':composerNote}
    </div>}
  </div>
}

function SceneActions({chapter,jump,slide,seek,compare,setCompare,inspect,control}) {
  const action=(name,to)=><button type="button" className="story-action" onClick={()=>jump(to)}>{name}</button>
  if(!chapter)return <button type="button" className="story-open" onClick={()=>jump(1)}>Explore</button>
  if(chapter===1)return 'Drag to spin'
  if(chapter===2)return <button type="button" onClick={()=>control('next')}>Next website</button>
  if(chapter>=4&&chapter<=7)return action(chapter===7?'Open component':'Refine search',chapter+1)
  if(chapter===8)return action('Taste Mode',9)
  if(chapter===10)return action('See the redesign',11)
  if(chapter>=11&&chapter<=13)return action(chapter===13?'Try the composer':'Next change',chapter+1)
  if(chapter===14)return action('Inspect layers',15)
  if(chapter===15||chapter===16)return <select aria-label="Inspect a layer" value="" onChange={e=>inspect(e.target.value)}>
    <option disabled value="">Inspect a layer</option>
    {plan.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}
  </select>
  if(chapter===18)return <a href={'#/atlas/'+atlasTerms[0].key}>Open in Atlas</a>
  if(chapter===22)return <select aria-label="Slide technique" value={slide}
    onChange={e=>seek(techniques[Number(e.target.value)][2])}>
    {techniques.map(([name,id],i)=><option value={i} key={id}>{name}</option>)}
  </select>
  if(chapter===27)return <label>Before<input aria-label="Compare page designs" type="range" min="0" max="1" step=".01"
    value={compare} onChange={e=>{const v=e.target.valueAsNumber;setCompare(v);control('compare',v)}} />After</label>
  if(chapter===chapters.length-1)return action('Replay',0)
  return action(chapters[chapter+1][1],chapter+1)
}

export default function Cover({ obscured }) {
  const host=useRef(null), canvas=useRef(null)
  const [playing,setPlaying]=useState(false)
  const [chapter,setChapter]=useState(0)
  const [slide,setSlide]=useState(0)
  const [status,setStatus]=useState('loading')
  const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [editor,toggleEditor]=useState(false)
  const [compare,setCompare]=useState(.5)
  const [resource,setResource]=useState(null)
  const [detail,setDetail]=useState(false)
  const [inspector,inspect]=useState(null)
  const [values,setValues]=useState({})
  const state=useRef({paused,blocked:false,toggleEditor,setCompare,setDetail,setSlide,seek,setResource,inspector,inspect,values})
  function control(name,value) {
    canvas.current?.dispatchEvent(new CustomEvent('study',{detail:{name,value}}))
  }
  function browse() {
    const target=document.getElementById('library')
    target?.focus({preventScroll:true})
    target?.scrollIntoView({behavior:'instant'})
  }
  function jump(i) {
    if(i>=chapters.length) return browse()
    seek(chapters[Math.max(i,0)][0])
  }
  function seek(time) {
    const root=host.current
    const length=root.offsetHeight-root.firstElementChild.offsetHeight
    window.scrollTo({top:window.scrollY+root.getBoundingClientRect().top+length*fraction(time),behavior:'instant'})
  }
  useEffect(()=>{
    state.current={paused,blocked:playing||obscured,toggleEditor,setCompare,setDetail,setSlide,seek,setResource,inspector,inspect,values}
    control('resume')
  },[playing,paused,obscured,inspector,values])
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setPaused(preference.matches)
    preference.addEventListener('change',change)
    let dispose,dead=false
    loadTextures().then(([works,library,pocket,rows])=>{
      if(dead)return
      dispose=mountStory(host.current,canvas.current,works,{works,collection:library,plan,search:{rows},pocket},state,jump,setChapter)
      setStatus('ready')
    }).catch(()=>{if(!dead)setStatus('error')})
    return ()=>{dead=true;dispose?.();preference.removeEventListener('change',change)}
  },[])
  return <section ref={host} className="cover" data-front="true" data-state={status} lang="en" aria-label="Interactive film">
    <div className="story-screen">
      <Light paused={paused||obscured||playing} />
      <h1 className={status==='ready'?'sr-only':'story-fallback'}>Find your next idea.</h1>
      <canvas className="story-canvas" ref={canvas} aria-label="Scroll to move through the film. Drag the gallery, filter components and inspect a live composer." />
      {detail&&<div className="film-detail">
        <ComponentCodeDetail embedded unit={demoUnit} en onClose={()=>jump(7)}/>
      </div>}
      {editor==='agent'&&<AgentRequest seek={seek}/>}
      {editor==='composer'&&<Composer values={values}/>}
      {inspector&&<FilmInspector layer={inspector} values={values}
        onChange={(name,value)=>setValues(previous=>({...previous,[name]:value}))} onClose={()=>inspect(null)} />}
      <div className="story-tools">
        <button type="button" className="cover-watch" onClick={()=>setPlaying(true)}><i aria-hidden="true" /> Watch film <time dateTime="PT115S">1:55</time></button>
        <div className="story-controls">
          <button type="button" aria-label="Previous scene" onClick={()=>jump(chapter-1)} disabled={!chapter}>Back</button>
          <select aria-label="Choose scene" value={chapter} onChange={e=>jump(Number(e.target.value))}>
            {chapters.map(([,name],i)=><option key={name} value={i}>{name}</option>)}
          </select>
          <button type="button" aria-label="Next scene" onClick={()=>jump(chapter+1)}>Next</button>
        </div>
        <button type="button" className="cover-browse" onClick={browse}>Open library</button>
      </div>
      <div className="story-instruction">
        <button type="button" className="cover-pause" aria-label={paused?'Play motion':'Pause motion'} onClick={()=>setPaused(!paused)}>
          <i className={paused?'cover-resume':''} aria-hidden="true" />
        </button>
        <SceneActions slide={slide} seek={seek} inspect={inspect} compare={compare} setCompare={setCompare} chapter={chapter} jump={jump} control={control} />
      </div>
      {resource&&<PromptStudy item={resource} close={()=>setResource(null)}/>}
      {playing&&<Film close={()=>setPlaying(false)}/>}
    </div>
  </section>
}

export function Waterline() {
  const [moving,setMoving]=useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    const observer = new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting) {
        node.dataset.visible = 'true'
        setMoving(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        observer.disconnect()
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} className="waterline" aria-hidden="true">
    <Light paused={!moving} />
    <span>taste-mode</span>
  </div>
}
