import { useId, useState } from 'react'
import plan from '../assets/film/composer-plan.json'
import { Control, Glyph } from './ComponentCodeDetail.jsx'
import '../styles/film-inspector.css'

const controls = {
  sendSize: {labelEn:'Button size',kind:'slider',min:32,max:48,step:1,unit:' px',defaultValue:40},
  sendRadius: {labelEn:'Corner radius',kind:'slider',min:0,max:24,step:1,unit:' px',defaultValue:20},
  sendIconSize: {labelEn:'Icon size',kind:'slider',min:12,max:28,step:1,unit:' px',defaultValue:24},
  surfaceRadius: {labelEn:'Panel corners',kind:'slider',min:0,max:32,step:1,unit:' px',defaultValue:plan.nodes[0].radius},
  chipRadius: {labelEn:'Chip corners',kind:'slider',min:0,max:14,step:1,unit:' px',defaultValue:plan.nodes[2].radius},
  attachIconSize: {labelEn:'Clip size',kind:'slider',min:12,max:32,step:1,unit:' px',defaultValue:23},
  promptSize: {labelEn:'Text size',kind:'slider',min:14,max:24,step:1,unit:' px',defaultValue:19},
  showAttach: { labelEn: 'Show attachment', kind: 'toggle', defaultValue: true },
  autoGrow: { labelEn: 'Auto grow', kind: 'toggle', defaultValue: true },
  maxAutoGrowPx: { labelEn: 'Maximum height', kind: 'slider', min: 48, max: 400, step: 8, unit: ' px', defaultValue: 280 },
  placeholder: { labelEn: 'Placeholder', kind: 'text', defaultValue: 'Ask anything' },
  disabled: { labelEn: 'Disabled', kind: 'toggle', defaultValue: false },
  readOnly: { labelEn: 'Read only', kind: 'toggle', defaultValue: false },
  isLoading: { labelEn: 'Loading', kind: 'toggle', defaultValue: false },
  separation: { labelEn: 'Separation', kind: 'slider', min: 0, max: 1, step: .01, defaultValue: 1 },
  tilt: { labelEn: 'Tilt', kind: 'slider', min: -1, max: 1, step: .01, defaultValue: 0 },
}

// The slash command is projected content. Its host owns the editing state.
const layerControls = {
  surface: ['surfaceRadius','disabled', 'readOnly', 'autoGrow', 'showAttach'],
  command: ['chipRadius','readOnly', 'disabled'],
  field: ['promptSize','placeholder', 'readOnly', 'autoGrow', 'maxAutoGrowPx'],
  attachment: ['attachIconSize','showAttach', 'disabled'],
  send: ['sendSize','sendRadius','sendIconSize','isLoading','disabled'],
}

function ignoreHint() {}

export default function FilmInspector({ layer, values = {}, onChange, onClose }) {
  const bodyId = useId()
  const [folded, setFolded] = useState(null)
  const node = plan.nodes.find(item => item.id === layer)
  if (!node) return null
  const title = node.label
  const expanded = folded !== layer
  const renderControl = name => {
    const control = name==='sendRadius' ? {...controls[name],max:Math.floor((values.sendSize??40)/2)} : controls[name]
    if (name === 'maxAutoGrowPx' && values.autoGrow === false) return null
    return <Control key={name} control={{ key: name, ...control }} en
      value={name==='sendRadius'?Math.min(values.sendRadius??20,control.max):values[name] ?? control.defaultValue}
      onChange={next => onChange(name, next)} onHint={ignoreHint} />
  }

  return (
    <aside className="vl-component-detail film-inspector" data-on="true" data-layer={layer}
      aria-label={title + ' settings'} onKeyDown={event => {
        if (event.key === 'Escape') { event.stopPropagation(); onClose() }
      }}>
      <div className="dtl-side">
        <header className="dtl-head">
          <button type="button" className="film-inspector-toggle" aria-controls={bodyId}
            aria-expanded={expanded} onClick={() => setFolded(expanded ? layer : null)}>
            <Glyph name="chevron" size={15} />
            <span className="dtl-title">{title}</span>
          </button>
          <button type="button" className="dtl-x" aria-label="Close inspector" onClick={onClose}>
            <Glyph name="close" />
          </button>
        </header>
        <div id={bodyId} className="dtl-ctls" hidden={!expanded} key={layer}>
          <div className="dtl-group" role="group" aria-label="Composer settings">
            {node && <div className="film-inspector-caption">
              <span>Composer</span><span>{layer==='send'?values.sendSize??40:node.w} × {layer==='send'?values.sendSize??40:node.h} px</span>
            </div>}
            {layerControls[layer].map(renderControl)}
          </div>
          {node && <div className="dtl-group film-inspector-drawing" role="group" aria-label="Drawing view">
            <div className="film-inspector-caption"><Glyph name="box" size={15} />Drawing view</div>
            {renderControl('separation')}
            {renderControl('tilt')}
          </div>}
        </div>
      </div>
    </aside>
  )
}
