import { useState } from 'react'
import { routes } from '../lib/design-examples.js'

export function Journey({ en, step = 5, poster = false, preview = 0 }) {
  const [choice, select] = useState(null)
  const selected = choice ?? preview
  const trip = routes[selected]
  return <div className="tm-trip">
    {(poster ? routes.slice(0,1) : routes).map((r, i) => <img key={r.en} src={r.photo} alt="" className={selected === i ? 'is-active' : ''}
      fetchPriority={poster && !i ? 'high' : 'low'} draggable="false"/>)}
    <div className="tm-mast"><svg viewBox="0 0 40 24" width="34" fill="none" stroke="currentColor" strokeWidth="3"><path d="M1 22 14 3l12 19M17 22 27 7l12 15"/></svg> YANTU <span>TRAVEL JOURNAL</span></div>
    {step >= 3 && <div key={trip.en} className="tm-trip-title">
      <small>0{selected + 1}　/　03</small>
      <strong>{trip.en}</strong>
      <span>{en ? 'Departure' : trip.zh}　 ·　{trip.start}　 /　{trip.km} km　 /　¥{trip.price}</span>
    </div>}
    {step >= 4 && !poster && <div className="tm-routes">{routes.map((r, i) => <button key={r.en} onClick={() => select(i)} aria-pressed={i === selected} style={{backgroundImage: 'url('+r.photo+')'}}>{en ? r.en : r.zh}</button>)}</div>}
  </div>
}

function Deck({ step, en, preview = 0 }) {
  const [choice, setSlide] = useState(null)
  const slide = choice ?? preview
  const labels = en ? ['Cover','Contents','Chapter'] : ['封面','目录','章节']
  return <div className="tm-slides" style={{'--scenery': 'url('+routes[1].photo+')'}}>
    <div key={slide} className="tm-slide" data-slide={slide} data-mask={step >= 3}>
      <small>ALPINE　 /　 2026</small><small>0{slide + 1}　/　03</small>
      <b>{['Q3','03','01'][slide]}</b>
      <div>{(en ? ['Quarterly Review','Contents','Revenue'] : ['三季度经营复盘','本季目录','营收回顾'])[slide]}
        {slide === 1 && <p>{en ? '01 Revenue　02 Costs　03 Outlook' : '01 营收回顾　02 成本分析　03 下季计划'}</p>}
      </div>
    </div>
    {step >= 4 && <div className="tm-pages">{labels.map((name,i) => <button key={name} aria-pressed={i === slide} onClick={() => setSlide(i)}>{name}</button>)}</div>}
  </div>
}

const stops = [
  ['北岸','North',0,0,66,0], ['书院','College',4,4,28,4],
  ['花市','Market',8,9,26,11], ['灯塔','Beacon',13,14,22,9],
  ['渔港','Harbor',19,28,5,55], ['浴场','Beach',24,34,21,33],
  ['船厂','Yard',30,39,7,31], ['白沙湾','Bay',37,46,0,32],
]
const series = stops.map(([, ,plan,time], i) => ({
  load: stops.slice(0,i+1).reduce((sum, row) => sum+row[4]-row[5], 0),
  delay: time-plan,
}))
function Rail({ step, en }) {
  const [stop, select] = useState(3)
  const name = i => stops[i][en ? 1 : 0]
  if (step < 2) return <table className="tm-table">
    <caption>{en ? 'Sample route · minutes from departure' : '海湾线模拟数据 · 自起点累计分钟数'}</caption>
    <thead><tr>{(en ? ['Stop','Plan','Actual','On','Off'] : ['站点','计划','实际','上车','下车']).map(t => <th key={t}>{t}</th>)}</tr></thead>
    <tbody>{stops.map((row,i) => <tr key={i}><th>{name(i)}</th>{row.slice(2).map((n,j) => <td key={j}>{n}</td>)}</tr>)}</tbody>
  </table>
  return <div className="tm-rail">
    <strong>{name(stop)}　{series[stop].load} {en ? 'on board' : '人离站'}{step >= 3 && <em>　+{series[stop].delay} min</em>}</strong>
    <div className="tm-plot">
      {series.map(({ load },i) => <button key={i} onClick={() => select(i)} aria-pressed={i === stop}>
        <i style={{height: load / 1.65 + '%'}}><b>{load}</b></i><span>{name(i)}</span></button>)}
      {step >= 3 && <svg viewBox="0 0 800 240" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={series.map(({delay},i) => [50+i*100,220-delay*19].join(',')).join(' ')} stroke="#fb6532" strokeWidth="5" fill="none"/>
        {series.map(({delay},i) => <circle key={i} cx={50+i*100} cy={220-delay*19} fill="#fb6532" r="7"/>)}
      </svg>}
    </div>
    <div>{step >= 4 ? (en ? 'Beacon to Harbor · 118 passengers, 8 extra minutes of delay' : '灯塔至渔港载客 118 人，晚点增加 8 分钟') : (en ? 'Passengers at departure' : '各站离站载客量')}</div>
  </div>
}

function Refraction({ en, step }) {
  const [edge, move] = useState(46)
  return <div className="tm-refraction" style={{ '--edge': edge+'%', '--photo':'url('+routes[0].photo+')' }}>
    {step >= 2 && <div className="tm-flutes" data-phase={step}>
      {Array.from({ length: 32 }, (_,i) => <i key={i} style={{'--slice':i}}/>)}
    </div>}
    {step >= 4 && <><span>{edge}%</span><input type="range" min="0" max="100" value={edge} aria-label={en ? 'Glass edge' : '玻璃边界'} onChange={e => move(Number(e.target.value))}/></>}
  </div>
}

export function Artwork({ example, en, step, preview }) {
  if (step < 2 && example.original) return <img loading="lazy" className="tm-source" alt={en ? 'Original' : '原稿'} src={example.original}/>
  const Example = { site: Journey, rail: Rail, glass: Refraction, report: Deck }[example.id]
  return <Example step={step} en={en} preview={preview}/>
}
