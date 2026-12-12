import { useEffect, useRef, useState } from 'react'
import { createSurface } from '../lib/water-surface.js'
import { chapters, galleryCamera } from '../lib/gallery-camera.js'
import gallery from '../assets/film/gallery.json'
import splash from '../assets/film/splash.webp'
import pool from '../assets/film/pool.webp'
import folder from '../assets/film/folder.webp'
import poppy from '../assets/film/poppy.webp'
import iris from '../assets/film/iris.webp'
import '../styles/cover.css'

const film = new URL('../assets/film/taste-mode.mp4', import.meta.url).href

const previews = import.meta.glob('../assets/film/gallery/*.webp', { eager:true, import:'default' })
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
      ...work, image:await readImage(previews['../assets/film/gallery/'+work.file]),
    }))),
    Promise.all([splash, pool, iris, folder, poppy].map(readImage)),
  ]).catch(error => { textures = null; throw error })
  return textures
}

function Water({ src, paused }) {
  const photo = useRef(null)
  const canvas = useRef(null)
  useEffect(() => {
    const image = photo.current, el = canvas.current
    const host = el.parentElement
    let surface, frame, last, observer, disposed = false
    let seconds = 0, wake = -1, visible = false
    const resize = new ResizeObserver(() => {
      const w = host.clientWidth, h = host.clientHeight
      const scale = Math.min(window.devicePixelRatio, Math.sqrt(840000 / Math.max(1, w*h)))
      el.width = Math.round(w * scale)
      el.height = Math.round(h * scale)
    })

    function animate(now) {
      if (last) seconds += Math.min(.05, (now-last)/1000)
      last = now
      surface.draw(seconds, host.clientWidth, host.clientHeight)
      el.dataset.ready = 'true'
      frame = requestAnimationFrame(animate)
    }
    function resume() {
      cancelAnimationFrame(frame)
      last = null
      if (visible && !document.hidden && surface) frame = requestAnimationFrame(animate)
    }
    function drop(event) {
      const click = event.type === 'pointerdown'
      if (!surface || (!click && seconds - wake < .11)) return
      const rect = host.getBoundingClientRect()
      surface.drop(event.clientX-rect.left, event.clientY-rect.top, seconds, click ? 1.7 : .38)
      wake = seconds
    }
    function lost() {
      cancelAnimationFrame(frame)
      el.dataset.ready = 'false'
      surface = null
    }
    if (!paused) {
      image.decode().then(() => {
        if (disposed) return
        surface = createSurface(el, image)
        if (!surface) return
        resize.observe(host)
        observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume() })
        observer.observe(host)
        host.addEventListener('pointerdown', drop)
        host.addEventListener('pointermove', drop)
        document.addEventListener('visibilitychange', resume)
        el.addEventListener('webglcontextlost', lost)
      }).catch(lost)
    }
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', resume)
      host.removeEventListener('pointerdown', drop)
      host.removeEventListener('pointermove', drop)
      el.removeEventListener('webglcontextlost', lost)
      resize.disconnect()
      observer?.disconnect()
      surface?.destroy()
      el.dataset.ready = 'false'
    }
  }, [paused, src])
  return <>
    <img ref={photo} className="cover-photo" src={src} alt="" fetchPriority="low" />
    <canvas ref={canvas} className="cover-light" aria-hidden="true" />
  </>
}

function Film({ close }) {
  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog className="cover-theater" ref={dialog} aria-label="Design in motion" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <button type="button" aria-label="Close film" onClick={close} autoFocus>×</button>
    <video src={film} aria-label="Design in motion, a taste-mode film with instrumental music" controls autoPlay playsInline />
  </dialog>
}


// Follow native scroll without capturing the wheel or interfering with history.
function mountStory(host, canvas, works, images, state, jump, update) {
  const ctx=canvas.getContext('2d'), screen=canvas.parentElement
  const draw=galleryCamera(ctx, works, images)
  let size, target=START, time=state.current.paused ? START : .25
  let drift=0, lift=0, last, frame, visible=false
  let mouse=null, x=0, y=0, drag, spin=0, sun, spread, selected=0
  let active=-1, hits=[], velocity=0
  function request() {
    if (!frame && !document.hidden && visible) frame=requestAnimationFrame(paint)
  }
  function scroll() {
    const length=host.offsetHeight-screen.offsetHeight
    target=START+(END-START)*clamp(-host.getBoundingClientRect().top/Math.max(1,length))
    request()
  }
  function resize() {
    const w=canvas.clientWidth, h=canvas.clientHeight
    const scale=Math.min(2,devicePixelRatio,Math.sqrt(3100000/(w*h)))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    size={w,h,scale,mobile:w/h<.92,zoom:Math.min(w/1920,h/1080)}
    scroll()
  }
  function find(p) {
    return p && hits.findLast(a=>p.x>=a.x && p.x<a.x+a.w && p.y>=a.y && p.y<a.y+a.h)
  }
  function paint(now) {
    frame=null
    if (!visible || document.hidden || state.current.blocked || !size?.w) return
    const dt=Math.min(.055,(now-(last??now-16))/1000)
    last=now
    const paused=state.current.paused
    const speed=paused ? 1 : 1-Math.exp(-dt*7.2)
    if(Math.abs(time-target)<.003) time=target
    else if(time<START && target===START && !paused) time=Math.min(START,time+dt*1.38)
    else time+=(target-time)*speed
    const chapter=Math.max(0,chapters.findLastIndex(([at],i)=>time>=(i?(at+chapters[i-1][0])/2:0)))
    if(active!==chapter) {
      active=chapter
      screen.dataset.chapter=String(active)
      update(active)
    }
    const mx=mouse ? mouse.x/960-1 : 0, my=mouse ? mouse.y/540-1 : 0
    x+=(mx-x)*speed; y+=(my-y)*speed
    const rotating=time<7.4 && !paused
    if(rotating && !drag && (time===START || (time>=4.8 && time<6.8))) {
      drift+=dt*((find(mouse)?.action==='feature' ? .045 : .51)+velocity)
      velocity*=Math.exp(-dt*3.8)
    }
    lift+=((find(mouse)?.action==='open' ? 1 : 0)-lift)*speed
    const {w,h,scale,mobile,zoom}=size
    ctx.save()
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.translate(w/2,h/2)
    ctx.scale(zoom,zoom)
    ctx.translate(-960,-540)
    if(time>=7.7) {
      ctx.beginPath()
      ctx.roundRect(0,0,1920,1080,30)
      ctx.clip()
    }
    hits=draw(time,{live:true,lift,offset:x,vertical:y,drift,mobile,pointer:mouse,spin,sun,spread,selected})
    ctx.restore()
    screen.dataset.time=time.toFixed(3)
    host.style.setProperty('--playhead',fraction(time))
    const action=find(mouse)?.action
    canvas.style.cursor=drag?'grabbing':action==='rotate'?'ew-resize':action?'pointer':time<7.7?'grab':'default'
    if(time!==target || rotating || Math.abs(x-mx)+Math.abs(y-my)>.005) request()
  }
  function position(e) {
    const b=canvas.getBoundingClientRect()
    return {x:960+(e.clientX-b.left-b.width/2)/size.zoom,y:540+(e.clientY-b.top-b.height/2)/size.zoom}
  }
  function down(e) {
    if(!size?.zoom||e.button!==0)return
    mouse=position(e)
    drag={...mouse,prev:mouse.x,target:find(mouse),spin,drift}
    canvas.setPointerCapture(e.pointerId)
    request()
  }
  function move(e) {
    if(!size?.zoom)return
    mouse=position(e)
    if(drag) {
      const dx=mouse.x-drag.x
      if(time<7.7) {
        drift=drag.drift-dx*.003
        velocity=Math.max(-4,Math.min(4,(drag.prev-mouse.x)*.085))
      } else if(time>=31.92 && time<47.65) {
        if(drag.x<420 && drag.y<276) sun=clamp((mouse.x-46)/328)
        else spin=drag.spin+dx*.003
      }
      drag.prev=mouse.x
    }
    request()
  }
  function up(e) {
    if(!drag)return
    const p=position(e), hit=drag.target
    const tap=Math.hypot(p.x-drag.x,p.y-drag.y)<21
    drag=null
    if(tap&&hit) {
      if(hit.action==='feature') {
        selected=(selected+hit.index+works.length-1)%works.length
        jump(2)
      } else if(hit.action==='source') {
        const {source}=works[hit.index%works.length]
        window.open(source,'_blank','noopener,noreferrer')
      } else if(hit.action==='left'||hit.action==='right') {
        selected=(selected+works.length+(hit.action==='left'?-1:1))%works.length
      } else if(hit.action==='rotate') {
        if(p.x<423&&p.y<236) sun=clamp((p.x-46)/328)
        else if(time<34.5) spread=spread?0:1
        else sun=(sun??1)>.5 ? .25 : 1
      } else jump(active+1)
    }
    request()
  }
  function leave(){mouse=null;request()}
  function cancel(){drag=null;leave()}
  function manual(e) {
    const {name,value}=e.detail
    if(name==='sun')sun=Number(value)
    if(name==='spin')spin=Number(value)
    if(name==='spread')spread=Number(value)
    request()
  }
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,pointerleave:leave,study:manual}
  for(const [key,fn] of Object.entries(events)) canvas.addEventListener(key,fn)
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

export default function Cover({ obscured }) {
  const host=useRef(null), canvas=useRef(null)
  const [playing,setPlaying]=useState(false)
  const [chapter,setChapter]=useState(0)
  const [status,setStatus]=useState('loading')
  const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const state=useRef({paused,blocked:false})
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
    const time=chapters[Math.max(i,0)][0]
    const root=host.current
    const length=root.offsetHeight-root.firstElementChild.offsetHeight
    window.scrollTo({top:window.scrollY+root.getBoundingClientRect().top+length*fraction(time),behavior:'instant'})
  }
  useEffect(()=>{
    state.current={paused,blocked:playing||obscured}
    control('resume')
  },[playing,paused,obscured])
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setPaused(preference.matches)
    preference.addEventListener('change',change)
    let dispose,dead=false
    loadTextures().then(([works,images])=>{
      if(dead)return
      dispose=mountStory(host.current,canvas.current,works,images,state,jump,setChapter)
      setStatus('ready')
    }).catch(()=>{if(!dead)setStatus('error')})
    return ()=>{dead=true;dispose?.();preference.removeEventListener('change',change)}
  },[])
  return <section ref={host} className="cover" data-front="true" data-state={status} lang="en" aria-label="Interactive film">
    <div className="story-screen">
      <h1 className={status==='ready'?'sr-only':'story-fallback'}>Explore</h1>
      <canvas className="story-canvas" ref={canvas} aria-label="Scroll to move through the film. Drag to turn the gallery or rotate the office. Select an image to open it." />
      <div className="story-tools">
        <button type="button" className="cover-watch" onClick={()=>setPlaying(true)}><i aria-hidden="true" /> Watch film <time dateTime="PT56.458S">0:56</time></button>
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
        {chapter<=1 && <button type="button" className="cover-pause" aria-label={paused?'Play motion':'Pause motion'} onClick={()=>setPaused(!paused)}>
          <i className={paused?'cover-resume':''} aria-hidden="true" />
        </button>}
        {chapter===0?<button type="button" className="story-open" onClick={()=>jump(1)}>Open the archive <span aria-hidden="true">↓</span></button>:chapter===1?'Drag to spin':chapters[chapter][1]}
        {chapter>=7&&chapter<=9&&<>
          <label>{chapter===7?'Floors':'Sun'}<input aria-label={chapter===7?'Floor separation':'Sun position'} type="range" min="0" max="1" step=".01" key={chapter} defaultValue={chapter===7?0:1} onChange={e=>control(chapter===7?'spread':'sun',e.target.value)} /></label>
          <label>Rotate<input aria-label="Rotate studio" type="range" min="-2" max="2" step=".01" defaultValue="0" onChange={e=>control('spin',e.target.value)} /></label>
        </>}
      </div>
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
    <Water src={pool} paused={!moving} />
    <span>taste-mode</span>
  </div>
}
