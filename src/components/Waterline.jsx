import { useEffect, useRef, useState } from 'react'
import { createAquaLight } from '../lib/aqua-light.js'
import '../styles/waterline.css'

export function Light({ paused=false }) {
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
