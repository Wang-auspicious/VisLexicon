import { useEffect, useMemo, useRef, useState } from 'react'
import { renderChart, chartProgram, chartPrompt } from './plate.js'
import './chart.css'

function save(name, blob) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.download = name
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

const figureUrl = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

function useFigure(item) {
  return useMemo(() => {
    const svg = renderChart(item)
    return { svg, url: figureUrl(svg) }
  }, [item])
}

async function png(blobUrl, width, height) {
  const image = new Image()
  image.src = blobUrl
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width * 3
  canvas.height = height * 3
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG'))))
}

function Copy({item, en, compact = false, onFailure}) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(chartPrompt(item, en))
      setDone(true)
      setTimeout(() => setDone(false), 2200)
    } catch {
      onFailure()
    }
  }
  return <button type="button" className="chart-copy" onClick={copy} aria-live="polite">
    {done ? en ? 'Copied' : '已复制' : compact ? en ? 'Copy prompt' : '复制指令' : en ? 'Copy prompt and code' : '复制指令与绘图代码'}
  </button>
}

// A data-URL SVG is parsed immediately even with loading="lazy". Build
// distant drawings only as their reserved image boxes approach the screen.
function GalleryFigure({item, priority}) {
  const image = useRef(null)
  const [nearby, setNearby] = useState(() => !globalThis.IntersectionObserver)
  useEffect(() => {
    if (priority || nearby) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect()
        setNearby(true)
      }
    }, { rootMargin: '700px 0px' })
    observer.observe(image.current)
    return () => observer.disconnect()
  }, [priority, nearby])
  const visible = priority || nearby
  const url = useMemo(() => visible ? figureUrl(renderChart(item)) : undefined, [visible, item])
  return <img ref={image} alt={item.spec.title} src={url} decoding="async" width={item.spec.width} height={item.spec.height}/>
}

export function ChartCard({item, en, open, priority}) {
  const name = en ? item.en : item.zh
  return <article className="rl-study chart-card">
    <button type="button" className="chart-open" onClick={open}>
      <GalleryFigure item={item} priority={priority}/>
      <h2>{name}</h2>
      <p>{en ? item.de : item.dz}</p>
    </button>
    <div className="chart-foot"><span>{en ? item.styleEn : item.styleZh}</span>
      <Copy compact item={item} en={en} onFailure={open}/>
    </div>
  </article>
}

export function ChartDetail({item, en, back}) {
  const {svg, url} = useFigure(item)
  const [notice,setNotice] = useState('')
  const [zoom,setZoom] = useState(false)
  const full = useRef(null)
  const text = useRef(null)
  const program = useMemo(() => chartProgram(item), [item])
  const t = (zh,english) => en ? english : zh
  const name = t(item.zh,item.en)
  const download = async extension => {
    try {
      const blob = extension === 'pptx' ? await (await import('./editable.js')).chartPptx(item)
        : extension === 'png' ? await png(url,item.spec.width,item.spec.height)
        : extension === 'svg' ? new Blob([svg],{type:'image/svg+xml;charset=utf-8'})
        : extension === 'json' ? new Blob([JSON.stringify(item.data,null,2)],{type:'application/json'})
        : new Blob([program],{type:'text/javascript;charset=utf-8'})
      save(item.id+'.'+extension,blob)
      setNotice('')
    } catch {setNotice(t('导出未完成，请重试或下载矢量图。','Export failed. Retry or save the SVG.'))}
  }
  const selectText = () => {
    text.current.open = true
    const range = document.createRange()
    range.selectNodeContents(text.current.querySelector('pre'))
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    text.current.scrollIntoView({block:'start'})
    setNotice(t('已选中完整指令，按复制快捷键即可。','The prompt is selected. Use your copy shortcut.'))
  }
  return <article className="chart-detail">
    <div className="rl-breadcrumb"><button type="button" onClick={back}>{t('← 返回列表','← Back')}</button>　{t(item.groupZh,item.groupEn)}　/　{t(item.styleZh,item.styleEn)}</div>
    <h2>{name}</h2>
    <p>{t(item.dz,item.de)}</p>
    <div className="chart-desk">
      <div>
        <button className="chart-art" type="button" aria-label={t('放大查看图表','Enlarge chart')} onClick={()=>{setZoom(false);full.current.showModal()}}>
          <img src={url} alt={item.spec.title} width={item.spec.width} height={item.spec.height}/>
        </button>
        <div className="chart-meta">
          <span>{t('示例数据','Example data')} · {item.spec.width} × {item.spec.height}</span>
          <button type="button" onClick={()=>{setZoom(false);full.current.showModal()}}>{t('放大查看 ↗','Enlarge ↗')}</button>
        </div>
      </div>
      <aside>
        <Copy item={item} en={en} onFailure={selectText}/>
        <div className="chart-files">
          <button type="button" onClick={()=>download('svg')}>{t('矢量图','Vector')} SVG ↓</button>
          <button type="button" onClick={()=>download('png')}>{t('高清图','3×')} PNG ↓</button>
          <button type="button" onClick={()=>download('json')}>{t('数据','Data')} JSON ↓</button>
          <button type="button" onClick={()=>download('mjs')}>{t('脚本','Script')} MJS ↓</button>
          <button type="button" className="chart-deck" onClick={()=>download('pptx')}>{t('可编辑文字与形状','Editable shapes')} PPTX ↓</button>
        </div>
        {notice&&<p role="status">{notice}</p>}
        <h3>{t('图形怎么读','Reading the chart')}</h3>
        <p>{item.method}</p>
        <h3>{t('换数据后检查','After changing the data')}</h3>
        <p>{item.check}</p>
        <p className="chart-runtime">{t('下载脚本后在文件目录运行','Run in the download folder')} <code>node {item.id}.mjs</code>{t('，可生成同款 SVG。修改脚本内的 data 和对应标注即可换数据。',' to generate the SVG. Edit data and labels inside the script.')}</p>
      </aside>
    </div>
    <details ref={text}><summary>{t('完整指令与可运行源码','Full prompt and runnable source')}</summary><pre>{chartPrompt(item,en)}</pre></details>
    <dialog ref={full} className="chart-lightbox" aria-label={name} onClick={event=>{if(event.target===full.current)full.current.close()}}>
      <div className="chart-meta">
        <button type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?t('适合窗口','Fit'):t('查看细节','Zoom in')}</button>
        <button type="button" onClick={()=>full.current.close()}>{t('关闭 ×','Close ×')}</button>
      </div>
      <div className="chart-zoom" data-zoom={zoom}><img onClick={()=>setZoom(!zoom)} alt={item.spec.title} src={url}/></div>
    </dialog>
  </article>
}
