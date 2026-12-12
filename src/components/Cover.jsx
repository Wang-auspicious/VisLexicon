import { useEffect, useRef, useState } from 'react'
import { chapters, galleryCamera } from '../lib/gallery-camera.js'
import { createAquaLight } from '../lib/aqua-light.js'
import { opticalSpecimen } from '../lib/optical-specimen.js'
import { skills } from '../lib/skill-sequence.js'
import { atlasTerms } from '../lib/composer-drawing.js'
import PromptComposer from './PromptComposer.jsx'
import gallery from '../assets/film/gallery.json'
import search from '../assets/film/component-index.json'
import plan from '../assets/film/composer-plan.json'
import folder from '../assets/film/folder.webp'
import '../styles/cover.css'

const film = new URL('../assets/film/taste-mode.mp4', import.meta.url).href
const sites = import.meta.glob('../assets/film/gallery/*.webp', { eager:true, import:'default' })
const posters = import.meta.glob('../assets/film/components/*.jpg', { eager:true, import:'default' })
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
    readImage(folder),
    Promise.all(search.rows.map(async row => ({
      ...row, image:await readImage(posters['../assets/film/components/'+row.file]),
    }))),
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
    <video src={film} aria-label="VisLexicon, a taste-mode film with instrumental music" controls autoPlay playsInline />
  </dialog>
}


// The camera follows the scroll position. A separate clock moves only the
// water, the folder and the orbit while the visitor studies a still frame.
function mountStory(host,canvas,works,art,state,jump,update) {
  const ctx=canvas.getContext('2d'), screen=canvas.parentElement
  const draw=galleryCamera(ctx,works,art)
  let size,target=START,time=state.current.paused?START:.3
  let drift=0,lift=0,clock=0,last,frame,visible=false
  let mouse=null,x=0,y=0,drag,selected=0
  let active=-1,hits=[],velocity=0
  const settings={value:opticalSpecimen.defaultValue}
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
    if(!visible||document.hidden||state.current.blocked||!size?.w)return
    const paused=state.current.paused
    const dt=Math.min(.055,(now-(last??now-16))/1000)
    last=now
    const speed=paused?1:1-Math.exp(-dt*6.1)
    if(Math.abs(time-target)<.003)time=target
    else if(time<START&&target===START&&!paused)time=Math.min(START,time+dt*1.22)
    else time+=(target-time)*speed
    const chapter=Math.max(0,chapters.findLastIndex(([at],i)=>time>=(i?(at+chapters[i-1][0])/2:0)))
    if(active!==chapter){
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
      if(time>4.3&&time<9.4&&!drag&&focus!=='feature'){
        drift+=dt*(.077+velocity)
        velocity*=Math.exp(-dt*4.2)
      }
    }
    lift+=((focus==='open'?1:0)-lift)*speed
    const editor=time>=68.32&&time<71.12
    const composer=editor&&screen.querySelector('.prompt-composer')
    const corner=composer&&composer.getBoundingClientRect()
    const anchor=corner&&position({clientX:corner.right-24,clientY:corner.top-9})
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
    hits=draw(time,{live:true,lift,offset:x,vertical:y,drift,mobile,pointer:mouse,selected,clock,editor:editor&&(corner?[anchor.x,anchor.y]:[W*.81,H*.38]),...settings})
    ctx.restore()
    screen.dataset.time=time.toFixed(3)
    host.style.setProperty('--playhead',fraction(time))
    const action=find(mouse)?.action
    canvas.style.cursor=drag?'grabbing':action?'pointer':time<9.5?'grab':'default'
    if((editor&&!composer)||time!==target||(!paused&&(time<9.5||(time>18&&time<30)))||Math.abs(x-mx)+Math.abs(y-my)>.005)request()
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
    if(drag?.target?.action==='compare'){
      const hit=drag.target
      settings.compare=clamp((mouse.x-hit.x)/hit.w)
      state.current.setCompare(settings.compare)
    }
    if(drag&&time>4.25&&time<9.5) {
      drift=drag.drift-(mouse.x-drag.x)*.0032
      velocity=Math.max(-1.25,Math.min(1.25,(drag.prev-mouse.x)*.03))
      drag.prev=mouse.x
    }
    request()
  }
  function up(e) {
    if(!drag)return
    const p=position(e),hit=drag.target
    const tap=Math.hypot(p.x-drag.x,p.y-drag.y)*size.zoom<12
    drag=null
    if(tap&&hit) {
      const i=hit.index
      switch(hit.action){
        case 'feature':settings.subject=null;selected=i;jump(2);break
        case 'source':window.open(works[i].source,'_blank','noopener,noreferrer');break
        case 'component':state.current.showStudy(art.search.rows[i]);break
        case 'skill':state.current.seek(skills[i].time);break
        case 'seek':state.current.seek(i);break
        case 'direction':settings.direction=i;jump(23);break
        case 'compare':settings.compare=clamp((p.x-hit.x)/hit.w);state.current.setCompare(settings.compare);break
        case 'filter':jump(i+4);break
        case 'optical':if(time<25.95)jump(7);break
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
    if(name==='subject')settings.subject=art.search.rows.find(r=>r.id===value)?.image
    if(name==='previous'||name==='next'){
      settings.subject=null
      selected=(selected+works.length+(name==='next'?1:-1))%works.length
    }
    if(['separation','lean','value','compare'].includes(name))settings[name]=value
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
    draw.destroy()
    document.removeEventListener('visibilitychange',scroll)
    window.removeEventListener('scroll',scroll)
    for(const [key,fn] of Object.entries(events))canvas.removeEventListener(key,fn)
  }
}

function ComponentStudy({row,close,inspect}){
  const ref=useRef(null)
  useEffect(()=>{
    const node=ref.current
    node.showModal()
    return ()=>node.close()
  },[])
  return <dialog ref={ref} className="cover-theater component-study" aria-label={row.name} onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <button type="button" aria-label="Close preview" onClick={close}>×</button>
    <img src={posters['../assets/film/components/'+row.file]} alt={row.name}/>
    <div className="study-caption">
      <a href={row.url} target="_blank" rel="noreferrer">{row.name} · {row.library} ↗</a>
      <button type="button" onClick={inspect}>Try lens blur →</button>
    </div>
  </dialog>
}

const commands=skills.map(({command,name,prompt,time})=>[
  command,command==='/taste-hunt'?'Search components':command==='/taste-reframe'?'Search the visual atlas':name,prompt,time,
])

function Composer({seek,control}) {
  const [[command,label,,time],setCommand]=useState(commands[0])
  const [text,setText]=useState(opticalSpecimen.title)
  const [menu,setMenu]=useState('')
  const [reference,setReference]=useState(null)
  const [autoGrow,grow]=useState(true)
  const [showAttach,attach]=useState(true)
  const [copied,copy]=useState('')
  const field=useRef(null)
  const instruction=[command,text.trim(),reference?.source].filter(Boolean).join(' ')
  useEffect(()=>{
    const ro=new ResizeObserver(()=>control('resize'))
    ro.observe(field.current)
    return ()=>ro.disconnect()
  },[control])
  async function copyPrompt(){
    try {
      await navigator.clipboard.writeText(instruction)
      copy(instruction)
    } catch {
      window.prompt('Copy command',instruction)
    }
  }
  function send(){
    if(!['/taste-hunt','/taste-reframe'].includes(command))seek(time)
    else window.location.hash=(command==='/taste-hunt'?'/components':'/atlas')+'?q='+encodeURIComponent(text.trim())
  }
  function choose(row){
    setCommand(row)
    if(!text.trim()||commands.some(c=>c[2]===text.trim()))setText(row[2])
    setMenu('')
    field.current.querySelector('textarea').focus({preventScroll:true})
  }
  return <div className="film-composer" ref={field} onKeyDown={e=>{if(e.key==='Escape')setMenu('')}}>
    <h2>Prompt Composer</h2>
    <PromptComposer value={text} showAttach={showAttach} autoGrow={autoGrow}
      onChange={e=>{
        const value=e.target.value
        if(value==='/'){setMenu('commands');setText('')}
        else {setText(value);setMenu('')}
      }}
      onSend={send} sendLabel={label} attachLabel="Add site reference"
      onAttach={()=>setMenu(menu==='attach'?'':'attach')}>
      <button type="button" className="skill-chip" aria-expanded={menu==='commands'}
        onClick={()=>setMenu(menu==='commands'?'':'commands')}><i aria-hidden="true" />{command}</button>
      {reference&&<button className="skill-reference" type="button" aria-label="Remove reference" onClick={()=>setReference(null)}>
        <img src={sites['../assets/film/gallery/'+reference.file]} alt="" />{reference.name} ×</button>}
    </PromptComposer>
    {menu&&<div className="skill-menu" aria-label={menu==='commands'?'Commands':'Site references'}>
      {menu==='commands'?commands.map(row=><button key={row[0]} type="button" onClick={()=>choose(row)}>
        <code>{row[0]}</code><span>{row[1]}</span>
      </button>):gallery.slice(0,3).map(work=><button key={work.file} type="button" onClick={()=>{setReference(work);setMenu('')}}>
        <img src={sites['../assets/film/gallery/'+work.file]} alt="" />{work.name}
      </button>)}
    </div>}
    <div className="skill-switches">
      <label>showAttach<input type="checkbox" role="switch" checked={showAttach}
        onChange={e=>{attach(e.target.checked);setMenu('')}} /></label>
      <label>autoGrow<input type="checkbox" role="switch" checked={autoGrow} onChange={e=>grow(e.target.checked)} /></label>
      <button type="button" className="story-action" onClick={copyPrompt}>{copied===instruction?'Copied':'Copy command'}</button>
    </div>
    <button type="button" className="skill-destination" onClick={send} disabled={!text.trim()}>{label} ↗</button>
  </div>
}

function SceneActions({chapter,jump,control,compare,setCompare}) {
  const [strength,setStrength]=useState(opticalSpecimen.defaultValue)
  const [layers,setLayers]=useState(1)
  const [lean,setLean]=useState(0)
  if(chapter===0)return <button type="button" className="story-open" onClick={()=>jump(1)}>Open the archive <span aria-hidden="true">↓</span></button>
  if(chapter===1)return <>Drag to spin · Select a site</>
  if(chapter===2)return <>
    <button type="button" aria-label="Previous website" onClick={()=>control('previous')}>←</button>
    <span>Site preview</span>
    <button type="button" aria-label="Next website" onClick={()=>control('next')}>→</button>
  </>
  if(chapter>=4&&chapter<=6)return <>
    {['All','Optics','Lens blur'].map((label,i)=><button type="button" className="story-filter" key={label}
      aria-pressed={chapter===i+4} onClick={()=>jump(i+4)}>{label}</button>)}
    {chapter===6&&<button className="story-action" type="button" onClick={()=>jump(7)}>Try it ↗</button>}
  </>
  if(chapter===7)return <>
    <label>Strength<input aria-label={opticalSpecimen.prop} type="range" min={opticalSpecimen.min}
      max={opticalSpecimen.max} step={opticalSpecimen.step} value={strength}
      onChange={e=>{const v=e.target.valueAsNumber;setStrength(v);control('value',v)}} /></label>
    <output>{strength.toFixed(2)}</output>
    <a href={opticalSpecimen.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a>
  </>
  if(chapter===8)return <button type="button" onClick={()=>jump(9)}>Choose a skill or scroll ↓</button>
  if(chapter===10)return <a href="#/atlas/gui/m3-input-chip">Input chip ↗</a>
  if(chapter===12)return <><a href="#/skills/design/skill-pbakaus-impeccable">Polish ↗</a><a href="#/atlas/svg/dashoffset">Stroke drawing ↗</a><a href="#/atlas/svg/arrowslide">Arrow ↗</a></>
  if(chapter===15)return <button type="button" className="story-action" onClick={()=>jump(16)}>Separate the layers ↓</button>
  if(chapter===16)return <>
    <label>Layers<input aria-label="Layer separation" type="range" min="0" max="1" step=".01" value={layers}
      onChange={e=>{const v=e.target.valueAsNumber;setLayers(v);control('separation',v)}} /></label>
    <label>Tilt<input aria-label="Drawing tilt" type="range" min="-1" max="1" step=".01" value={lean}
      onChange={e=>{const v=e.target.valueAsNumber;setLean(v);control('lean',v)}} /></label>
  </>
  if(chapter===17)return <a href="#/atlas/ai/ai-slash-composer">Explore input patterns ↗</a>
  if(chapter===18)return <a target="_blank" rel="noreferrer" href="https://github.com/nolly-studio/cult-ui/blob/main/apps/www/registry/default/ui/prompt-composer.tsx">Composer source ↗</a>
  if(chapter===21)return <button type="button" onClick={()=>jump(22)}>Select a background or scroll ↓</button>
  if(chapter===24)return <a href="#/atlas/scrolllib/scrolltype">Scroll type scale ↗</a>
  if(chapter===25)return <>
    <label>Before<input aria-label="Compare page designs" type="range" min="0" max="1" step=".01"
      value={compare} onChange={e=>{const v=e.target.valueAsNumber;setCompare(v);control('compare',v)}} />After</label>
    <a href="#/atlas/media/beforeafter">Atlas ↗</a>
  </>
  if(chapter>=9&&chapter<27)return <button type="button" className="story-action" onClick={()=>jump(chapter+1)}>{chapters[chapter+1][1]} ↓</button>
  if(chapter===27)return <button type="button" className="story-action" onClick={()=>jump(0)}>Replay ↑</button>
  return <button type="button" className="story-action" onClick={()=>jump(4)}>Find a component ↓</button>
}

export default function Cover({ obscured }) {
  const host=useRef(null), canvas=useRef(null)
  const [playing,setPlaying]=useState(false)
  const [chapter,setChapter]=useState(0)
  const [status,setStatus]=useState('loading')
  const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [editor,toggleEditor]=useState(false)
  const [compare,setCompare]=useState(.5)
  const [study,showStudy]=useState(null)
  const state=useRef({paused,blocked:false,toggleEditor,seek,setCompare,showStudy})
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
    state.current={paused,blocked:playing||obscured||!!study,toggleEditor,seek,setCompare,showStudy}
    control('resume')
  },[playing,paused,obscured,study])
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setPaused(preference.matches)
    preference.addEventListener('change',change)
    let dispose,dead=false
    loadTextures().then(([works,image,rows])=>{
      if(dead)return
      dispose=mountStory(host.current,canvas.current,works,{works,folder:image,plan,search:{...search,rows}},state,jump,setChapter)
      setStatus('ready')
    }).catch(()=>{if(!dead)setStatus('error')})
    return ()=>{dead=true;dispose?.();preference.removeEventListener('change',change)}
  },[])
  return <section ref={host} className="cover" data-front="true" data-state={status} lang="en" aria-label="Interactive film">
    <div className="story-screen">
      <Light paused={paused||obscured||playing||!!study} />
      <h1 className={status==='ready'?'sr-only':'story-fallback'}>A visual lexicon.</h1>
      <canvas className="story-canvas" ref={canvas} aria-label="Scroll to move through the film. Drag the gallery, filter components and inspect a live composer." />
      {editor&&<Composer seek={seek} control={control} />}
      <div className="story-tools">
        <button type="button" className="cover-watch" onClick={()=>setPlaying(true)}><i aria-hidden="true" /> Watch film <time dateTime="PT100S">1:40</time></button>
        <div className="story-controls">
          <button type="button" aria-label="Previous scene" onClick={()=>jump(chapter-1)} disabled={!chapter}>←</button>
          <span className="story-current">{String(chapter+1).padStart(2,'0')} / {chapters.length}</span>
          <div className="story-index">
            {chapters.map(([,name],i)=><button key={name} type="button" title={name} aria-label={name} aria-current={chapter===i?'step':undefined} onClick={()=>jump(i)} />)}
          </div>
          <button type="button" aria-label="Next scene" onClick={()=>jump(chapter+1)}>→</button>
        </div>
        <button type="button" className="cover-browse" onClick={browse}>Explore library <span aria-hidden="true">↓</span></button>
      </div>
      <div className="story-instruction">
        <button type="button" className="cover-pause" aria-label={paused?'Play motion':'Pause motion'} onClick={()=>setPaused(!paused)}>
          <i className={paused?'cover-resume':''} aria-hidden="true" />
        </button>
        <SceneActions compare={compare} setCompare={setCompare} chapter={chapter} jump={jump} control={control} />
      </div>
      {study&&<ComponentStudy row={study} close={()=>showStudy(null)} inspect={()=>{control('subject',study.id);showStudy(null);jump(7)}} />}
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
