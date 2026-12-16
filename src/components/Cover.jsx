import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocale } from '../i18n.js'
import { LEGAL_PAGES } from '../data/site-info.js'
import { cases, projectPrompt } from '../lib/design-examples.js'
import { Artwork, Journey } from './DesignExamples.jsx'
import boat from '../assets/film/collection/origami.webp'
import collection from '../assets/film/collection/index.json'
import geo from '../assets/film/gallery/unovis.webp'
import green from '../assets/film/gallery/acorns.webp'
import metal from '../assets/film/gallery/ebury.webp'
import studio from '../assets/film/gallery/eleven.webp'
import art from '../assets/film/gallery/graficai.webp'
import stripe from '../assets/film/gallery/stripe.webp'
import gallery from '../assets/film/gallery.json'
const referenceImages = import.meta.glob('../assets/film/components/{bars,layers}.jpg', {query:'?inline',import:'default'})
import '../styles/cover.css'

const Detail = lazy(() => import('./ComponentCodeDetail.jsx'))
const icp = import.meta.env.VITE_ICP_NUMBER
const skillPage = 'https://github.com/Wang-auspicious/VisLexicon/tree/main/taste-mode'
const range = n => Math.min(1, Math.max(-1, n))

// Only the artwork follows a damped position. Native scrolling, focus and browser history stay intact.
function useDepth(container) {
  useEffect(() => {
    const sections = Array.from(container.current.children).filter(node => node.hasAttribute('data-plane'))
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let current = window.scrollY, frame = 0, time = 0, bounds = []
    function draw(now) {
      const dt = Math.min(64, Math.max(1, now - time))
      time = now
      const target = window.scrollY
      current += (target - current) * (1 - Math.exp(-dt / 115))
      if (Math.abs(current - target) < 0.2) current = target
      const drift = range((target - current) / window.innerHeight)
      for (const { node, center, height } of bounds) {
        const position = range((current - center) / height)
        node.style.setProperty('--shift', position.toFixed(4))
        node.style.setProperty('--trail', drift.toFixed(4))
      }
      frame = current === target ? 0 : requestAnimationFrame(draw)
    }
    function request() {
      if (frame || reduce.matches) return
      time = performance.now() - 16
      frame = requestAnimationFrame(draw)
    }
    function measure() {
      cancelAnimationFrame(frame)
      frame = 0
      current = window.scrollY
      bounds = sections.map(node => {
        const box = node.getBoundingClientRect()
        const center = box.top + current + (box.height - innerHeight) / 2
        return { node, center, height: Math.max(box.height, innerHeight) }
      })
      if (reduce.matches) {
        for (const node of sections) {
          node.style.removeProperty('--shift')
          node.style.removeProperty('--trail')
        }
      } else request()
    }
    const observer = new ResizeObserver(measure)
    sections.forEach(node => observer.observe(node))
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('resize', measure)
    reduce.addEventListener('change', measure)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', request)
      window.removeEventListener('resize', measure)
      reduce.removeEventListener('change', measure)
    }
  }, [container])
}

// Keep offscreen demos out of the initial network queue. Mount once so
// scrolling away never discards a user's edits or the selected slide.
function useNearSection(ref) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNear(true)
      observer.disconnect()
    }, {rootMargin:'180px 0px'})
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return near
}

function usePlayback(section, frames, interval, initial = 0) {
  const [visible, setVisible] = useState(false)
  const [frame, setFrame] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches ? initial : 0)
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let onscreen = false
    const sync = () => setVisible(onscreen && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting && entry.intersectionRatio >= .32
      sync()
    }, { threshold: [0, .32] })
    const reduce = () => { if (media.matches) { pause(true); setFrame(initial) } }
    observer.observe(section.current)
    document.addEventListener('visibilitychange', sync)
    media.addEventListener('change', reduce)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      media.removeEventListener('change', reduce)
    }
  }, [initial, section])
  useEffect(() => {
    if (!visible || paused) return
    const timer = setInterval(() => setFrame(n => (n+1)%frames), interval)
    return () => clearInterval(timer)
  }, [visible, paused, interval, frames])
  const seek = n => { pause(true); setFrame(n) }
  return { visible, frame, paused, pause, seek, setFrame }
}

function Playback({ player, en }) {
  const label = player.paused ? (en ? 'Play' : '播放') : (en ? 'Pause' : '暂停')
  return <button className="tm-play" aria-label={label} title={label} onClick={() => player.pause(!player.paused)}>
    <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d={player.paused ? 'M5 3 17 10 5 17Z' : 'M5 4h3v12H5zM12 4h3v12h-3z'}/></svg>
  </button>
}

function Copy({ text, en, children }) {
  const [copied, setCopied] = useState('')
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(''), 1800)
    return () => clearTimeout(timer)
  }, [copied])
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(text) }
    catch { window.prompt(en ? 'Copy the text' : '选中文字复制', text) }
  }
  return <button className="tm-copy" onClick={copy}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 6V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/></svg>
    <span aria-live="polite">{copied === text ? (en ? 'Copied' : '已复制') : children}</span></button>
}

function Lens() {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
}

function Opening({ en, onSearch }) {
  const section = useRef(null)
  const player = usePlayback(section, 5, 6700)
  const titles = en ? ['Web','UI','Chart','Image','Slides'] : ['网页','组件','图表','生图','PPT']

  const move = e => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const node = e.currentTarget, box = node.getBoundingClientRect()
    node.style.setProperty('--mx', (e.clientX-box.left)/box.width-.5)
    node.style.setProperty('--my', (e.clientY-box.top)/box.height-.5)
  }
  const pictures = [
    <Journey en={en} poster key="site"/>,
    <div className="tm-record" key="component"><em>Taste FM</em><div/><b>Side A　 /　 33⅓</b></div>,
    <div className="tm-wave" key="chart"><strong>Frequency</strong><div>{[36,56,77,64,41,38,52,76,92,79,69,53,36,51,72,86,71,49,30,39,57,70,59,31].map((n,i) => <i key={i} style={{height:n+'%',animationDelay:-i*.18+'s'}}/>)}</div><small>20 Hz <span/> 20 kHz</small></div>,
    <img src={boat} key="prompt" alt=""/>,
    <Artwork example={cases[1]} key="deck" en={en} step={3}/>,
  ]
  return <section ref={section} className="tm-section tm-opening" data-plane="" onPointerMove={move}>
    <div className="tm-hero">
      <div className="tm-intro">
        <h1>{en ? <>Give AI<br/>your taste</> : <>让 AI 看见<br/>你的审美</>}</h1>
        <p>{en ? 'Explore real designs. Give your agent a reference it can use.' : '挑一段交互、一套版式，让 AI 照着改你的作品'}</p>
        <button className="tm-search" onClick={onSearch}><Lens/>{en ? 'Find design references' : '搜索设计参考'}<kbd>⌘ K</kbd></button>
      </div>
      <div className="tm-display">
        <div className="tm-orbit" data-playing={player.visible && !player.paused}>
          {pictures.map((content,i) => <button key={i} className="tm-object" data-kind={i}
            data-slot={(i-player.frame+5)%5} aria-label={titles[i]} aria-pressed={player.frame === i}
            onClick={() => player.seek(i === player.frame ? (i+1)%5 : i)}><div>{content}</div></button>)}
        </div>
        <div className="tm-dock tm-glass">
          {titles.map((t,i) => <button key={t} onClick={() => player.seek(i)} aria-pressed={player.frame === i}>{t}</button>)}
          <Playback player={player} en={en}/>
        </div>
        {player.frame === 3 && player.paused && <div className="tm-boat-copy"><Copy text={collection.find(c => c.file === 'origami.webp').prompt} en={en}>{en ? 'Copy image prompt' : '复制生图提示词'}</Copy></div>}
      </div>
    </div>
  </section>
}

const samples = [
  ['seed-stacked-bars', '堆叠柱状图', 'Stacked bars', {days:12, radius:9}, {stacked:false}],
  ['seed-flickering-grid', '闪烁方格', 'Flickering grid', {squareSize:12,gridGap:3}, {color:'#168ed4',maxOpacity:.8}],
  ['seed-dock', '放大坞', 'Magnifying dock', {iconSize:54,iconMagnification:95}, {iconDistance:280}],
]

function Laboratory({ en }) {
  const section = useRef(null)
  const player = usePlayback(section, samples.length*6, 1800, 2)
  const { pause } = player
  const index = Math.floor(player.frame/6), phase = player.frame%6
  const [id, zh, english, first, second] = samples[index]
  const [items, setItems] = useState({})
  const [failed, fail] = useState('')
  const [retry, reload] = useState(0)
  const item = items[id]
  const query = en ? english : zh
  useEffect(() => {
    if (!player.visible || item) return
    let active = true
    void import('./ComponentCodeDetail.jsx').catch(() => {})
    import('../lib/component-code-details.js').then(({readComponentDetail}) =>
      readComponentDetail('/data/component-code/items/'+id+'.json')).then(data => {
      if (active) setItems(all => ({...all,[id]:data}))
    }).catch(() => { if (active) fail(id) })
    return () => { active = false }
  }, [id, player.visible, item, retry])
  useEffect(() => {
    const handoff = () => { if (section.current?.contains(document.activeElement) && document.activeElement.tagName === 'IFRAME') pause(true) }
    window.addEventListener('blur', handoff)
    return () => window.removeEventListener('blur', handoff)
  }, [pause])
  const stop = () => pause(true)
  return <section className="tm-section tm-lab" data-plane="" ref={section}>
    <div className="tm-lab-wrap">
      <div className="tm-lab-head">
        <h2>{en ? 'Find it. Try it.' : '搜到就能试'}</h2>
        <div className="tm-query tm-glass"><Lens/><span key={id}>{query}</span><Playback en={en} player={player}/></div>
        <div className="tm-demo-list">{samples.map(([key,c,e],i) => <button key={key} aria-pressed={i === index} onClick={() => player.seek(i*6+2)}>{en ? e : c}</button>)}</div>
      </div>
      <div className="tm-inspect" onPointerDownCapture={stop} onFocusCapture={stop} onWheelCapture={e => { if (e.target.closest('.dtl-ctls')) stop() }}>
        {phase === 0 ? <div className="tm-results">{samples.map(([key,c,e],i) =>
          <button key={key} aria-pressed={i === index} onClick={() => player.seek(i*6+2)}>
            <img src={'/component-bench/posters/'+key.slice(5)+'.webp'} alt=""/>{en ? e : c}</button>)}</div> :
          item ? <Suspense fallback={<span>{query}…</span>}><Detail key={id} en={en} embedded
            unit={{id,codeResource:{id,initialItem:item}}} onClose={() => player.seek(index*6)}
            demonstration={phase === 3 ? first : phase >= 4 ? second : null}/></Suspense> :
            failed === id ? <button onClick={() => { fail(''); reload(n => n+1) }}>{en ? 'Retry' : '重新加载'}</button> : <span>{query}…</span>}
      </div>
    </div>
  </section>
}
function Tabs({ en, example, choose }) {
  return <div className="tm-tabs tm-glass">{cases.map(c => <button key={c.id} aria-pressed={example === c} onClick={() => choose(c)}>{c[en?'en':'zh'][0]}</button>)}</div>
}

function Composer({ en, example, choose }) {
  const section = useRef(null)
  const near = useNearSection(section)
  const player = usePlayback(section, 9, 1850, 5)
  const step = Math.min(5,player.frame)
  const labels = example[en ? 'en' : 'zh']
  const [photos, setPhotos] = useState({})
  useEffect(() => {
    const name = { report:'layers', rail:'bars' }[example.id]
    if (!name || photos[name]) return
    referenceImages['../assets/film/components/'+name+'.jpg']().then(src => setPhotos(old => ({...old,[name]:src}))).catch(() => {})
  }, [example.id, photos])
  const reference = { site:[studio,stripe], report:[art,photos.layers || geo], rail:[photos.bars || geo,stripe], glass:[boat,studio] }[example.id]
  const progress = [en ? 'Original' : '原稿',en ? 'Send brief' : '发送指令',...labels.slice(2,5),en ? 'Result' : '成品']
  const select = c => {
    choose(c)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    player.setFrame(reduce ? 5 : 0)
    player.pause(reduce)
  }
  return <section className="tm-section tm-compose" ref={section} data-plane="">
    <div className="tm-workspace">
      <div className="tm-work-head"><h2>{en ? 'Watch the edit' : '看 AI 一步步改稿'}</h2><Tabs {...{en,example}} choose={select}/></div>
      <div className="tm-mac tm-glass" data-visible={player.visible} data-phase={step}>
        <div className="tm-titlebar"><i/><i/><i/><b>Composer</b><small>{en ? 'Demo' : '演示'}</small></div>
        <div className="tm-canvas" key={example.id} onPointerDownCapture={() => player.pause(true)} onFocusCapture={() => player.pause(true)}>
          {near && <Artwork {...{example, en, step}} preview={Math.max(0,player.frame-5) % 3}/>}
          {step === 1 && <div className="tm-matches">
            <b>{en ? 'References' : '设计参考'}</b>
            {reference.map(src => <img key={src} src={src} alt=""/>)}
          </div>}
        </div>
        <div className="tm-message" key={example.id+step}>
          <div>{step < 2 ? <><b>$taste-mode</b> <span>{labels[1]}</span></> : <><b>{step === 5 ? '✓' : '0'+(step-1)}</b> {labels[step]}</>}</div>
          {step < 2 && <button aria-label={progress[1]} onClick={() => {player.setFrame(step+1);player.pause(false)}}><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10h14M11 4l6 6-6 6"/></svg></button>}
        </div>
      </div>
      <div className="tm-steps"><Playback en={en} player={player}/>{progress.map((t,i) => <button key={t} aria-label={t} aria-pressed={step === i} data-past={step > i} onClick={() => player.seek(i)}><span>{t}</span><small>{(en ? ['Start','Brief','Base','Style','Detail','Try'] : ['原稿','发送','构图','样式','细节','成品'])[i]}</small></button>)}</div>
    </div>
  </section>
}

const references = [
  [art,'graficai.webp','插画留白','让枝叶沿画面边缘生长，把中间留给标题','Negative space','Frame the headline with foliage and leave the centre open.'],
  [geo,'unovis.webp','几何叠色','用斜穿画面的色块，串起左上标题和右下图形','Overlapping shapes','Carry the eye from type to geometry with diagonal planes.'],
  [studio,'eleven.webp','材质对比','让四种材质共用同一种球体，直接比较光泽和透明度','Material studies','Keep the shape constant to compare gloss and translucency.'],
  [stripe,'stripe.webp','渐变层次','让光带穿过图层背后，左侧文字仍然落在浅底上','Layered gradients','Run a ribbon of light behind the interface and leave the text clear.'],
  [green,'acorns.webp','悬浮分层','让卡面沿对角线错开，露出每一层的余额和变化','Depth cues','Offset each layer so individual balances remain visible.'],
  [metal,'ebury.webp','立体分解','把模型沿纵轴拆开，让人看清内部结构','Exploded view','Pull the model apart vertically to reveal its structure.'],
]
function Showcase({ en }) {
  const section = useRef(null)
  const near = useNearSection(section)
  const player = usePlayback(section, references.length, 5400, 2)
  const current = references[player.frame]
  const site = gallery.find(item => item.file === current[1])
  return <section ref={section} className="tm-section tm-showcase" data-plane="">
    <div className="tm-shelf">
      <div className="tm-work-head">
        <h2>{en ? 'A closer look at the web' : '拆开看，设计好在哪'}</h2>
        <div className="tm-count"><Playback en={en} player={player}/>{en ? 'Curation + Atlas' : '网站策展 × 设计图鉴'}　0{player.frame+1} / 0{references.length}</div>
      </div>
      <div className="tm-accordion">
        {references.map(([src,key,zh,,english],i) => <button key={key} aria-pressed={player.frame === i}
          aria-label={en ? english : zh} onClick={() => player.seek(i === player.frame ? (i+1)%references.length : i)}
          style={{'--order':i}}>
          {near && <img src={src} alt=""/>}
          <span>{en ? english : zh}</span>
        </button>)}
      </div>
      <div className="tm-caption" key={site.name}><strong>{site.name}</strong><span>{current[en ? 4 : 2]}</span>{current[en ? 5 : 3]}</div>
    </div>
  </section>
}

function Handoff({ en, example, choose }) {
  const section = useRef(null)
  const near = useNearSection(section)
  const prompt = projectPrompt(example,en)
  return <section ref={section} className="tm-section tm-handoff" data-plane="">
    <div className="tm-outro">
      <div className="tm-invite">
        <h2>{en ? 'Start with your file' : '试试你的原稿'}</h2>
        <Tabs {...{en,example,choose}}/>
        <div className="tm-brief tm-glass">
          <p key={example.id}>{prompt}</p>
          <div><a href={skillPage} target="_blank" rel="noopener noreferrer">{en ? 'Get Taste Mode' : '获取 Taste Mode'}</a><Copy text={prompt} en={en}>{en ? 'Copy brief' : '复制指令'}</Copy></div>
        </div>
      </div>
      <div className="tm-proof" key={example.id}>{near && <Artwork example={example} en={en} step={5}/>}</div>
    </div>
    <footer className="tm-footer">
      <strong>taste-mode</strong>
      <a href="#/about">{en ? 'About' : '关于'}</a>
      {Object.entries(LEGAL_PAGES).filter(([id]) => !id.includes('refund')).map(([id,p]) => <a key={id} href={'#/'+id}>{(en ? p.en : p.zh).title}</a>)}
      {icp && <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{icp}</a>}
    </footer>
  </section>
}

export default function Cover({ onSearch }) {
  const home = useRef(null)
  const [example, choose] = useState(cases[0])
  const en = useLocale() === 'en'
  useDepth(home)
  return <div className="cover" data-state="ready" lang={en ? 'en' : 'zh-CN'} ref={home}>
    <Opening en={en} onSearch={onSearch}/>
    <Laboratory en={en}/>
    <Composer {...{en,example,choose}}/>
    <Showcase en={en}/>
    <Handoff {...{en,example,choose}}/>
  </div>
}
