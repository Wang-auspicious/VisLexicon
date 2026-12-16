import {useState, useMemo, useEffect, useRef} from 'react'
import {encodeLoop} from './video.js'
import videoEngine from './video.js?raw'
import {render} from './render.js'
import engine from './render.js?raw'
import series from './series.js'
import {promptFor} from './catalog.js'
import './workshop.css'

function save(blob,name){
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function offline(recipe,v,letters,t,duration) {
  const args=JSON.stringify([recipe.key,v,letters,t,duration,recipe.motion,recipe.more?.length || 0]).replaceAll('<','\\u003c')
  const html=`<!doctype html><meta charset=utf-8><title>Offline · ${recipe.en}</title>
<style>body{max-width:840px;margin:4% auto;font:16px system-ui;background:#f7f5f0;color:#25231f}canvas{display:block;max-width:100%;max-height:72vh;margin:24px auto}button{padding:8px 16px}</style><h2>${recipe.title} / ${recipe.en}</h2>
<label>主图 <input type=file id=file accept="image/png,image/webp,image/jpeg"></label>
${recipe.more ? '<label>'+(recipe.more.length===1?'第二张图':'其余相片（最多七张）')+' <input type=file id=other accept="image/png,image/webp,image/jpeg" '+(recipe.more.length>1?'multiple':'')+'></label>' : ''}
<p><button id=png disabled>PNG ↓</button> <button id=play hidden>播放 / 暂停</button> <button id=webm hidden>WebM ↓</button> <span id=status role=status></span></p><canvas></canvas>
<script>
${engine.replace('export function render','function render')}
const makeLoop=(()=>{${videoEngine.replace('export async function encodeLoop','async function encodeLoop')}
return encodeLoop})()
const [id,v,text,t,duration,motion,amount]=${args}
const c=document.querySelector('canvas'),input=document.querySelector('#file'),extra=document.querySelector('#other')
const button=document.querySelector('#png'),pause=document.querySelector('#play'),movie=document.querySelector('#webm'),message=document.querySelector('#status')
let raf=0,start=0,pos=t,playing=false,src,photos=[],request=0
function paint(progress){render(c,src,id,v[0],v[1],text,progress,v.slice(2),photos)}
function draw(now){if(playing)pos=((now-start)/(duration*1000))%1;paint(pos);if(playing)raf=requestAnimationFrame(draw)}
async function decode(file){
  const image=new Image(),url=URL.createObjectURL(file)
  try{image.src=url;await image.decode();return image}finally{URL.revokeObjectURL(url)}
}
async function load(){
  const current=++request
  cancelAnimationFrame(raf);playing=false;button.disabled=true;pause.hidden=movie.hidden=true
  message.textContent=''
  if(!input.files[0] || (amount&&!extra.files.length)){message.textContent='请选择所有需要的照片。';return}
  if(extra && extra.files.length>amount){message.textContent='请减少所选照片。';return}
  try{
    const images=await Promise.all([input.files[0],...Array.from(extra?.files||[])].map(decode))
    if(request!==current)return
    src=images[0];photos=images.slice(1)
    const k=Math.min(1,2048/Math.max(src.width,src.height))
    c.width=Math.max(1,Math.round(src.width*k));c.height=Math.max(1,Math.round(src.height*k))
    draw(0);button.disabled=false;pause.hidden=!motion
    movie.hidden=!motion||!globalThis.VideoEncoder||!globalThis.VideoFrame
  }catch{if(request===current)message.textContent='读取失败，请选择有效的照片。'}
}
input.onchange=load
if(extra)extra.onchange=load
pause.onclick=()=>{playing=!playing;cancelAnimationFrame(raf);if(playing){start=performance.now()-duration*1000*pos;raf=requestAnimationFrame(draw)}}
function download(blob,ext){
  if(!blob)return
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=id+ext;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
button.onclick=()=>c.toBlob(blob=>download(blob,'.png'))
movie.onclick=async()=>{
  cancelAnimationFrame(raf);playing=false
  const controls=[input,button,pause,movie,extra].filter(Boolean)
  controls.forEach(el=>el.disabled=true)
  try{
    const film=await makeLoop(c,duration,paint,new AbortController().signal,n=>message.textContent=n+' / '+duration*24)
    download(film,'.webm');message.textContent=''
  }catch{message.textContent='视频编码失败，请用支持 WebCodecs 的浏览器重试。'}
  finally{controls.forEach(el=>el.disabled=false);paint(pos)}
}
</script>`
  save(new Blob([html],{type:'text/html;charset=utf-8'}),recipe.key+'.html')
}
const initial=r=>r.controls.map(c=>c[3])
const limit=(image,max)=>{
  const k=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight))
  return [Math.max(1,Math.round(image.naturalWidth*k)),Math.max(1,Math.round(image.naturalHeight*k))]
}
const sampleNames=[['罂粟','Poppy'],['侧光人像','Portrait'],['山湖','Lake'],['香水瓶','Bottle'],['苹果','Apple'],['建筑','Facade'],['红衣侧影','Profile'],['海浪','Wave'],['金属','Chrome'],['玉兰','Magnolia'],['夜车','Tram'],['花瓣','Petals'],['柠檬','Lemons']]
// The sample edition may include a photo used only as a carousel insert.
const photosByPath=import.meta.glob('./media/source-*.webp',{ eager:true, query:'?url', import:'default' })
const sources=sampleNames.map((_,j)=>photosByPath['./media/source-'+j+'.webp'])

export default function Workshop({item,en,back}){
  const [r,setR]=useState(item.recipe)
  const [input,setInput]=useState(r.source)
  const [files,setFiles]=useState(null)
  const [otherImages,setOtherImages]=useState(null)
  const photos=r.more ? otherImages?.key===r.key && otherImages.files===files ? otherImages.photos : null : []
  const [img,setImg]=useState(null)
  const ready=Boolean(img && photos)
  const [v,setV]=useState(()=>initial(r))
  const [text,setText]=useState('FORMA')
  const [show,setShow]=useState(false)
  const [playing,setPlaying]=useState(false)
  const [t,setT]=useState(.28)
  const [seconds,setSeconds]=useState(4)
  const [notice,notify]=useState('')
  const [busy,setBusy]=useState(0)
  const frame=useRef(null),time=useRef(.28),recording=useRef(null)
  const say=(zh,other)=>en?other:zh
  const prompt=promptFor(r,v,text.trim()||'FORMA',en,seconds)
  const related=useMemo(()=>{
    const technique=r.key.split('-')[0]
    const variants=series.filter(n=>n.key.split('-')[0]===technique)
    return [...variants,...series.filter(n=>n.group===r.group&&!variants.includes(n))].slice(0,12)
  },[r])
  const chosen=text.trim()||'FORMA'
  const [w,h]=img?limit(img,720):[620,620]
  const [ow,oh]=img?limit(img,2048):[0,0]
  function reset(next=r){
    setR(next);setV(initial(next));notify('');setShow(false)
    setPlaying(false);time.current=.28;setT(.28);setSeconds(4)
    if(next!==r)setFiles(null)
    if(next===r)setText('FORMA')
  }
  useEffect(()=>{
    let active=true
    setImg(null)
    const photo=new Image()
    photo.onload=()=>{if(active)setImg(photo)}
    photo.onerror=()=>{if(active)notify(say('无法读取图片，请换一张 PNG、JPG 或 WebP。','Choose a valid PNG, JPG or WebP.'))}
    photo.src=input
    return ()=>{active=false;if(input.startsWith('blob:'))URL.revokeObjectURL(input)}
  },[input])
  useEffect(()=>{
    setOtherImages(null)
    if(!r.more)return
    let active=true
    const urls=files ? files.map(file=>URL.createObjectURL(file)) : r.more.map(i=>sources[i])
    Promise.all(urls.map(async url=>{
      const photo=new Image()
      photo.src=url
      await photo.decode()
      return photo
    })).then(images=>{
      if(active)setOtherImages({key:r.key,files,photos:images})
    }).catch(()=>{
      if(active){
        notify(say('无法读取附图，请重新选择。','Unable to read an additional photo.'))
        if(files)setFiles(null)
      }
    }).finally(()=>{if(files)urls.forEach(url=>URL.revokeObjectURL(url))})
    return ()=>{active=false}
  },[r,files,en])
  useEffect(()=>()=>{recording.current?.abort()},[])
  useEffect(()=>{
    if(!ready||busy)return
    const c=frame.current
    let handle
    const start=performance.now()-time.current*seconds*1000
    function paint(now){
      if(playing)time.current=((now-start)/(1000*seconds))%1
      if(show){
        const ctx=c.getContext('2d')
        ctx.resetTransform()
        ctx.clearRect(0,0,c.width,c.height)
        ctx.drawImage(img,0,0,c.width,c.height)
      }
      else render(c,img,r.key,v[0],v[1],chosen,time.current,v.slice(2),photos)
      if(playing){setT(time.current);handle=requestAnimationFrame(paint)}
    }
    paint(performance.now())
    return ()=>cancelAnimationFrame(handle)
  },[r,img,v,chosen,playing,show,seconds,busy,ready,otherImages,playing ? -1 : t])
  function switchInput(url){
    notify('');setShow(false);setPlaying(false);setInput(url)
  }
  function upload(e){
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>30*1024*1024){notify(say('请选择 30 MB 内的 PNG、JPG 或 WebP。','Choose a PNG, JPG or WebP up to 30 MB.'));return}
    switchInput(URL.createObjectURL(f))
  }
  function uploadMore(e){
    const next=Array.from(e.target.files)
    e.target.value=''
    if(!next.length)return
    if(next.length>r.more.length || next.some(f=>!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>30*1024*1024)){
      notify(en?'Choose up to '+r.more.length+' photos, each under 30 MB.':'最多选 '+r.more.length+' 张图片，每张不超过 30 MB。')
      return
    }
    notify('');setShow(false);setPlaying(false);setFiles(next)
  }
  function png(){
    const c=document.createElement('canvas')
    c.width=ow;c.height=oh
    render(c,img,r.key,v[0],v[1],chosen,time.current,v.slice(2),photos)
    c.toBlob(blob=>blob?save(blob,r.key+'.png'):notify('PNG export failed'))
  }
  async function video(){
    const controller=new AbortController()
    recording.current=controller
    setPlaying(false);setBusy(1);notify('')
    try{
      const c=frame.current
      const movie=await encodeLoop(c,seconds,phase=>render(c,img,r.key,v[0],v[1],chosen,phase,v.slice(2),photos),controller.signal,setBusy)
      if(!controller.signal.aborted)save(movie,r.key+'.webm')
    }catch{
      if(!controller.signal.aborted)notify(say('无法编码 WebM，请尝试新版 Edge 或 Chrome。','WebM encoding failed. Try a recent version of Edge or Chrome.'))
    }finally{
      recording.current=null
      if(!controller.signal.aborted)setBusy(0)
    }
  }
  const playToggle=()=>{setShow(false);setPlaying(value=>!value)}
  const knob=(label,min,max,value,change,unit='')=><label className="fx-slider" key={label}>
    <span>{label}</span><input type="range" aria-label={label} min={min} max={max} value={value} onChange={e=>{setShow(false);change(+e.target.value)}}/><output>{value}{unit}</output>
  </label>
  const canRecord=typeof VideoEncoder!=='undefined'&&typeof VideoFrame!=='undefined'
  return <article className="fx" data-effect={r.key}>
    <div className="rl-breadcrumb"><button type="button" onClick={back}>{say('← 返回图像处理','← All effects')}</button><span>{en?r.groupEn:r.group}</span></div>
    <div className="fx-work">
      <div className="fx-left">
        <div className="fx-canvas"><canvas ref={frame} width={w} height={h} aria-label={en?r.en:r.title}/></div>
        <fieldset disabled={busy}>
          <div className="fx-row">
            <label className="fx-pick">{say('换自己的图','Use my photo')}<input type="file" aria-label={say('上传图片','Choose image')} accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
            {r.more&&<label className="fx-pick">{r.more.length===1?say('换第二张图','Second photo'):say('换其余照片','More photos')}
              <input type="file" aria-label={say('上传附图','Add photos')} multiple={r.more.length>1} accept="image/png,image/jpeg,image/webp" onChange={uploadMore}/>
            </label>}
            {sources.map((url,i)=>url&&<button type="button" key={url} className="fx-sample" title={sampleNames[i][en?1:0]} aria-pressed={input===url} onClick={()=>switchInput(url)}><img src={url} alt={sampleNames[i][en?1:0]}/></button>)}
            <button className="fx-compare" type="button" aria-pressed={show} disabled={!ready} onClick={()=>{setPlaying(false);setShow(!show)}}>{show?say('看效果','Result'):say('看原图','Original')}</button>
          </div>
          <small>{say('图片只在当前浏览器处理。','Processed locally in this browser.')}
            {r.more&&ready&&say('当前共 '+(1+photos.length)+' 张，可分别更换主图和附图。',(1+photos.length)+' photos. Replace the cover or other photos separately.')}
          </small>
        </fieldset>
      </div>
      <section className="fx-settings">
        <h2>{en?r.en:r.title}</h2>
        <p>{en?r.methodEn:r.method+'。'}</p>
        <fieldset disabled={busy}>
          {r.letter&&<input type="text" className="fx-word" aria-label={say('文字','Text')} maxLength={24} value={text} placeholder="FORMA" onChange={e=>{setShow(false);setText(e.target.value)}}/>}
          {r.controls.map(([name,min,max,,unit,eng],i)=>knob(en?eng:name,min,max,v[i],val=>{notify('');setV(v.map((n,j)=>i===j?val:n))},unit))}
          {r.motion&&<>
            {knob(say('时长','Duration'),2,8,seconds,setSeconds,'s')}
            {knob(say('进度','Position'),0,100,Math.round(t*100),val=>{setPlaying(false);time.current=val/100;setT(val/100)},'%')}
          </>}
          <div className="fx-row">
            {r.motion&&<button type="button" disabled={!ready} onClick={playToggle}>{playing?say('暂停','Pause'):say('播放','Play')}</button>}
            <button type="button" onClick={()=>reset()}>{say('重置参数','Reset')}</button>
            <button type="button" onClick={png} disabled={!ready||show}>PNG ↓</button>
            {r.motion&&canRecord&&<button type="button" onClick={video} disabled={!ready||show}>WebM ↓</button>}
          </div>
          <small>{img?'PNG '+ow+' × '+oh:''}{r.motion&&canRecord?'  ·  WebM '+w+' × '+h+' · 24 fps':''}</small>
        </fieldset>
        {r.motion&&!canRecord&&<small>{say('视频导出需支持 WebCodecs 的浏览器。','Video export requires WebCodecs.')}</small>}
        <div role="status">{busy?say('正在导出第 ','Encoding frame ')+busy+' / '+seconds*24:notice}</div>
        <div className="fx-row">
          <button type="button" className="fx-primary" onClick={async()=>{try{await navigator.clipboard.writeText(prompt);notify(say('已复制当前参数','Copied current settings'))}catch{notify(say('展开下方提示词手动复制','Select the prompt below to copy'))}}}>{say('复制 AI 提示词','Copy AI prompt')}</button>
          <button type="button" onClick={()=>offline(r,v,chosen,t,seconds)}>{say('离线代码 ↓','Offline code ↓')}</button>
        </div>
        <details open><summary>{say('操作与调整','Method and tuning')}</summary>
          <p>{en?'Choose a photo, then compare the original at the same scale. '+r.methodEn:r.manual+'。'}</p>
          {!en&&r.controls.length===2&&<p>先把{r.controls[1][0]}固定在 {r.controls[1][3]}{r.controls[1][4]}，对比{r.controls[0][0]}从 {r.controls[0][1]} 到 {r.controls[0][2]}{r.controls[0][4]} 的变化。{r.motion?'暂停后拖动进度，检查起点、中点和循环接缝。':''}</p>}
          {!en&&r.controls.length>2&&<p>{r.motion?'暂停后把进度拖到 50%，检查完整效果，再回到 25% 调整显影范围。':'先在下方同图比较里看第一步单独的效果，再回到本例微调第二步。'}</p>}
          <p>{en?'Start at '+r.controls.map(c=>c[5]+' '+c[3]+c[4]).join(', ')+'. Compare one setting at a time at full size.':r.fix+'。'}</p>
          <small>{say('像素值按长边 640 px 换算。离线文件可用浏览器打开，重新选图即可执行。','Pixels scale from a 640 px long edge. Open the HTML locally and choose a photo.')}</small>
        </details>
        <details><summary>{say('查看当前提示词','Current prompt')}</summary><p className="fx-prompt">{prompt}</p></details>
      </section>
    </div>
    <fieldset disabled={busy} className="fx-series">
      <legend>{say('同图比较','Compare on this photo')} · {related.length}</legend>
      <div>{related.map(opt=><button type="button" aria-pressed={opt===r} key={opt.key} onClick={()=>{const url=location.href.replace(/gfx-halftone-dot-screen-024|print-lab-[a-z0-9-]+/,'print-lab-'+opt.key);history.replaceState(history.state,'',url);reset(opt);frame.current.scrollIntoView({block:'center'})}}>{en?opt.en:opt.title}</button>)}</div>
    </fieldset>
  </article>
}
