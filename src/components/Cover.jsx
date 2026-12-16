import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../i18n.js'
import { LEGAL_PAGES } from '../data/site-info.js'
import { CURATION_LINK } from '../router.js'
import globe from '../assets/film/globe.json'
import prints from '../assets/home/prints.js'
import { cases, projectPrompt } from '../lib/design-examples.js'
import '../styles/cover.css'

const icp = import.meta.env.VITE_ICP_NUMBER
const skillPage = 'https://github.com/Wang-auspicious/VisLexicon/tree/main/taste-mode'
const packed = import.meta.glob('../assets/film/globe-preview.html', { query: '?raw', import: 'default' })
const globeDocument = packed['../assets/film/globe-preview.html']
const pad = n => String(n).padStart(2, '0')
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

function Glyph({ name, size = 18 }) {
  const paths = {
    search: <><circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/></>,
    copy: <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/></>,
    check: <path d="m4 12 5 5L20 6"/>,
    external: <path d="M6 18 18 6M6.5 6H18v11.5"/>,
    code: <path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Copy({ en, text, children, className = '', glyph = 'copy' }) {
  const [feedback, setFeedback] = useState('')
  useEffect(() => { setFeedback('') }, [text])
  useEffect(() => {
    if (!feedback) return
    const id = window.setTimeout(() => setFeedback(''), 1900)
    return () => clearTimeout(id)
  }, [feedback])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback('ok')
    } catch {
      window.prompt(en ? 'Select and copy the text' : '请选中下方文字复制', text)
    }
  }
  return <button type="button" className={'tm-action ' + className} onClick={copy}>
    <Glyph name={feedback ? 'check' : glyph} />
    <span aria-live="polite">{feedback ? (en ? 'Copied' : '已复制') : children}</span>
  </button>
}

function Rosette() {
  return <svg className="tm-rosette" viewBox="-20 -20 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
    {Array.from({ length: 12 }, (_, i) => <ellipse key={i} ry="18" rx="5" transform={'rotate(' + i * 15 + ')'} />)}
  </svg>
}

function Editions({ en }) {
  const [active, setActive] = useState(0)
  const selected = prints[active]
  const title = en ? selected.titleEn : selected.titleZh
  const href = '#/skills/image/' + selected.id
  const text = en ? selected.promptEn || selected.prompt : selected.prompt
  const controls = useRef(null)
  function step(event) {
    const next = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: prints.length - 1 }[event.key]
    if (typeof next !== 'number') return
    event.preventDefault()
    const index = (next + prints.length) % prints.length
    setActive(index)
    controls.current.children[index].focus({ preventScroll: true })
  }
  return <figure className="tm-editions">
    <div className="tm-portfolio">
      <div className="tm-prints">
        {prints.map((print, i) => {
          const k = (i + prints.length - active) % prints.length
          const slot = k % 2 ? -(k + 1) / 2 : k / 2
          const label = en ? print.titleEn : print.titleZh
          const picture = <img src={print.preview} alt={label} decoding="async" fetchPriority={i === 0 ? 'high' : 'auto'} draggable="false" />
          return <div key={print.id} className="tm-sheet" data-position={slot} style={{ '--slot': slot, '--depth': Math.abs(slot) }}>
            {slot === 0 ? <a href={href} aria-label={(en ? 'Open prompt · ' : '查看提示词 · ') + title}>{picture}</a> :
              <button type="button" tabIndex={-1} aria-label={(en ? 'Show · ' : '切换到 · ') + label} onClick={() => setActive(i)}>{picture}</button>}
          </div>
        })}
      </div>
    </div>
    <figcaption className="tm-caption">
      <a className="tm-edition-title" href={href} aria-live="polite"><span>{pad(active + 1)} / {pad(prints.length)}</span>{title}</a>
      <Copy key={selected.id} en={en} text={text}>{en ? 'Copy prompt' : '复制提示词'}</Copy>
    </figcaption>
    <div className="tm-swatches" role="group" aria-label={en ? 'Image prompts' : '切换生图示例'} ref={controls} onKeyDown={step}>
      {prints.map((p, i) => <button type="button" key={p.id} onClick={() => setActive(i)}
        tabIndex={i === active ? 0 : -1} aria-pressed={i === active} aria-label={en ? p.titleEn : p.titleZh}>
        <img src={p.preview} alt="" draggable="false" />
      </button>)}
    </div>
  </figure>
}

function Opening({ en, onSearch }) {
  return <section data-plane="" className="tm-section tm-opening" aria-labelledby="tm-message">
    <div className="tm-inner">
      <div className="tm-lead">
        <div className="tm-kicker"><Rosette/>{en ? 'A design library for AI' : '给 AI 的设计参考库'}</div>
        <h1 id="tm-message">{en ? <>Show your AI<br/><em>your taste.</em></> : <>让 <em>AI</em> 看见<br/>你的审美<span>。</span></>}</h1>
        <p className="tm-body">{en ? 'Pick a poster, try a component or explore a slide. Give your agent the exact instructions behind the design.' :
          '从一张海报、一段交互到一页 PPT，找到你喜欢的设计，把具体做法交给 AI。'}</p>
        <div className="tm-actions">
          <button type="button" className="tm-action tm-solid" onClick={onSearch}><Glyph name="search" size={20}/>{en ? 'Search the library' : '搜索设计参考'}</button>
          <a className="tm-link" href={CURATION_LINK}>{en ? 'Curated sites' : '浏览网站策展'}<Glyph name="external"/></a>
        </div>
      </div>
      <Editions en={en}/>
    </div>
  </section>
}

const toggles = globe.preview.controls
const base = Object.fromEntries(toggles.map(c => [c.key, c.default]))
const colors = [
  ['#629aff', '#c5dbff', '钴蓝', 'Cobalt'],
  ['#47ccac', '#bdffeb', '薄荷', 'Mint'],
  ['#ff9364', '#ffdbc0', '蜜橙', 'Apricot'],
  ['#d2abff', '#f1d9ff', '藤紫', 'Lilac'],
]

function getGlobeCode(params) {
  const props = Object.entries(params).filter(([key]) => key !== 'markerSize')
    .map(([key, value]) => '  ' + key + '=' + (typeof value === 'number' ? '{' + value + '}' : JSON.stringify(value)))
  return ['// ' + globe.install.replaceAll('\n', '\n// '), '', '<Cobe', '  variant="draggable"','  dark={1}', '  diffuse={1.3}', '  opacity={1}', '  mapBaseBrightness={0}', ...props, '/>'].join('\n')
}

function GlobeView({ en, settings }) {
  const box = useRef(null)
  const frame = useRef(null)
  const [source, setSource] = useState(null)
  const [visible, setVisible] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([{ isIntersecting }]) => { setVisible(isIntersecting) }, { rootMargin: '36% 0px' })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!visible || unavailable) return
    let mounted = true
    function listener({ source, data }) {
      if (source !== frame.current?.contentWindow) return
      if (data?.type === 'vislexicon:ready') setReady(true)
      if (data?.type === 'vislexicon:unavailable') setUnavailable(true)
    }
    window.addEventListener('message', listener)
    if (globeDocument) {
      globeDocument().then(html => { if (mounted) setSource({ srcDoc: html }) })
        .catch(() => { if (mounted) setUnavailable(true) })
    } else setSource({ src: globe.preview.url })
    return () => {
      mounted = false
      window.removeEventListener('message', listener)
      setReady(false)
    }
  }, [visible, unavailable])
  useEffect(() => {
    const el = frame.current
    if (!el || !ready || !visible) return
    function fit() {
      // A zoomed embed can report a different CSS viewport from its host.
      el.contentWindow?.postMessage({
        type: 'vislexicon:viewport', width: el.clientWidth, height: el.clientHeight,
      }, '*')
    }
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    fit()
    return () => observer.disconnect()
  }, [ready, visible])
  useEffect(() => {
    if (!ready || !visible) return
    const id = requestAnimationFrame(() => {
      frame.current?.contentWindow?.postMessage({ type: 'vislexicon:props', values: settings }, '*')
    })
    return () => cancelAnimationFrame(id)
  }, [ready, visible, settings])
  return <div className="tm-world" ref={box}>
    {visible && source && !unavailable && <iframe title={en ? 'Interactive globe' : '可拖动的地球'} sandbox="allow-scripts"
      className={ready ? 'tm-visible' : undefined} {...source} ref={frame} />}
    {unavailable && <div className="tm-no-globe"><p>{en ? 'WebGL is unavailable in this browser. You can still copy your configuration.' : '当前浏览器未启用 WebGL，仍可复制所选参数的代码。'}</p></div>}
    <div className="tm-crosses" aria-hidden="true"><i/><i/><i/><i/></div>
  </div>
}

function Laboratory({ en }) {
  const [settings, setSettings] = useState({ ...base, baseColor: colors[0][0], glowColor: colors[0][1] })
  return <section data-plane="" className="tm-section tm-lab" aria-labelledby="tm-experiment">
    <div className="tm-inner">
      <GlobeView settings={settings} en={en} />
      <div className="tm-console">
        <a className="tm-kicker" href="#/components">{en ? 'Live components' : '交互组件'}<Glyph name="external" size={15}/></a>
        <h2 id="tm-experiment">{en ? 'Try it in motion.' : '动手调一调。'}</h2>
        <p className="tm-body">{en ? 'Drag to spin the globe. Tune the dots and the tilt, then copy the code with your settings.' : '拖动地球，调整倾角和网点密度。复制的代码会保留你选好的参数。'}</p>
        <div className="tm-sliders">
          {toggles.filter(({ key }) => ['theta','mapSamples'].includes(key)).map(({ key, min, max, step, labelEn }) => {
            const label = en ? labelEn : key === 'theta' ? '倾角' : '网点数'
            const value = settings[key]
            return <label key={key}><span>{label}</span>
              <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
                style={{ '--amount': (value - min) / (max - min) * 100 + '%', '--tone': settings.baseColor }}
                onChange={e => setSettings(current => ({ ...current, [key]: Number(e.target.value) }))} />
              <output>{key === 'theta' ? value.toFixed(2) : value.toLocaleString('en-US')}</output>
            </label>
          })}
          <div className="tm-inks" role="group" aria-label={en ? 'Globe color' : '地球颜色'}>
            <span>{en ? 'Color' : '配色'}</span>
            {colors.map(([ink, glow, zh, english]) => <button key={ink} type="button"
              aria-label={en ? english : zh} aria-pressed={settings.baseColor === ink} style={{ '--tone': ink }}
              onClick={() => setSettings(current => ({ ...current, baseColor: ink, glowColor: glow }))}/>)}
          </div>
        </div>
        <div className="tm-actions"><Copy en={en} text={getGlobeCode(settings)} glyph="code" className="tm-solid">{en ? 'Copy code' : '复制代码'}</Copy>
          <a className="tm-link" href="#/components">{en ? 'All components' : '全部组件'}<Glyph name="external"/></a>
        </div>
      </div>
    </div>
  </section>
}

const rowData = [
  ['北岸','North',0,0,66,0], ['书院','College',4,4,28,4],
  ['花市','Market',8,9,26,11], ['灯塔','Lighthouse',13,14,22,9],
  ['渔港','Harbor',19,28,5,55], ['海水浴场','Beach',24,34,21,33],
  ['旧船厂','Shipyard',30,39,7,31], ['白沙湾','Bay',37,46,0,32],
]

function SourceData({ en }) {
  return <table className="tm-sheet-data">
    <caption>{en ? 'Sample route · minutes since departure' : '模拟线路 · 自起点累计分钟数'}</caption>
    <thead><tr>{(en ? ['Stop', 'Plan', 'Actual', 'On', 'Off'] : ['站点','计划','实际','上车','下车']).map(name => <th key={name}>{name}</th>)}</tr></thead>
    <tbody>{rowData.map(([zh, english, ...values]) => <tr key={zh}><th scope="row">{en ? english : zh}</th>{values.map((val, i) => <td key={i}>{val}</td>)}</tr>)}</tbody>
  </table>
}

function Examples({ en, example, choose }) {
  const [original, setOriginal] = useState(false)
  const [label, title, body] = example[en ? 'en' : 'zh']
  const image = original ? example.before : example.after
  const before = en ? 'Original' : '原稿'
  const after = en ? 'Result' : '成品'
  return <section className="tm-section tm-examples" data-plane="" aria-labelledby="tm-application">
    <div className="tm-inner">
      <div className="tm-copy">
        <div className="tm-kicker"><Rosette/>{en ? 'Real projects' : '改稿实例'}</div>
        <h2 id="tm-application">{en ? 'See what changes.' : '看看改了哪里。'}</h2>
        <div className="tm-tabs" role="group" aria-label={en ? 'Project' : '选择改稿实例'}>
          {cases.map(c => <button type="button" key={c.id} aria-pressed={example === c} onClick={() => {
            setOriginal(false)
            choose(c)
          }}>{c[en ? 'en' : 'zh'][0]}</button>)}
        </div>
        <div className="tm-description" aria-live="polite">
          <h3>{title}</h3>
          <p className="tm-body">{body}</p>
          <a className="tm-link" href={example.target}>{en ? 'Explore ' + label.toLowerCase() : '浏览' + label + (example.id === 'site' ? '策展' : '方法')}<Glyph name="external" size={16}/></a>
        </div>
      </div>
      <figure className={'tm-comparison tm-case-' + example.id}>
        <div className="tm-stage" key={example.id}>
          {image ? <img src={image} alt={label + ' · ' + title + ' · ' + (original ? before : after)} loading="lazy" /> : <SourceData en={en}/>}
        </div>
        <figcaption role="group" aria-label={en ? 'Compare versions' : '切换原稿与成品'}>
          <button type="button" aria-pressed={original} onClick={() => setOriginal(true)}>{before}</button>
          <button type="button" aria-pressed={!original} onClick={() => setOriginal(false)}>{after}</button>
        </figcaption>
      </figure>
    </div>
  </section>
}

function Handoff({ en, example, choose }) {
  const prompt = projectPrompt(example, en)
  return <section className="tm-section tm-handoff" data-plane="" aria-labelledby="tm-agent">
    <div className="tm-inner">
      <div className="tm-copy">
        <div className="tm-kicker"><Rosette/>Taste Mode Skill</div>
        <h2 id="tm-agent">{en ? <>Give your agent<br/>a starting point.</> : <>换上你的原稿，<br/>试试这条指令。</>}</h2>
        <p className="tm-body">{en ? 'Install the Taste Mode skill, attach your file in Codex and paste the brief. Your agent can find and combine techniques from the library.' :
          '安装 Taste Mode 技能，在 Codex 附上你的文件，粘贴选好的指令。它会查找设计参考，组合适合这份原稿的做法。'}</p>
        <div className="tm-actions">
          <a className="tm-action tm-solid" href={skillPage} target="_blank" rel="noopener noreferrer">{en ? 'Get the skill' : '获取 Skill'}<Glyph name="external"/></a>
          <a className="tm-link" href="#/skills/design">{en ? 'Design specs' : '设计规范'}<Glyph name="external"/></a>
        </div>
      </div>
      <div className="tm-stationery">
        <div className="tm-letter">
          <div className="tm-letterhead"><span>$taste-mode</span><Rosette/></div>
          <div className="tm-tabs" role="group" aria-label={en ? 'Choose a brief' : '选择任务指令'}>
            {cases.map(c => <button type="button" key={c.id} aria-pressed={example === c} onClick={() => choose(c)}>{c[en ? 'en' : 'zh'][0]}</button>)}
          </div>
          <p aria-live="polite">{prompt}</p>
          <Copy text={prompt} en={en} className="tm-solid">{en ? 'Copy brief' : '复制指令'}</Copy>
        </div>
      </div>
    </div>
    <footer className="tm-footer">
      <a className="tm-signature" href="#/" onClick={() => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>taste-mode</a>
      <a href="#/atlas">{en ? 'Atlas' : '图鉴'}</a>
      <a href="#/playground">Playground</a>
      <a href="#/about">{en ? 'About' : '关于'}</a>
      {Object.entries(LEGAL_PAGES).map(([id, p]) => <a key={id} href={'#/' + id}>{(en ? p.en : p.zh).title}</a>)}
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
    <Examples en={en} example={example} choose={choose}/>
    <Handoff en={en} example={example} choose={choose}/>
  </div>
}
