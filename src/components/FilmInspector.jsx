import { useId, useState } from 'react'
import plan from '../assets/film/composer-plan.json'
import { opticalSpecimen } from '../lib/optical-specimen.js'
import { Control, Glyph } from './ComponentCodeDetail.jsx'
import '../styles/film-inspector.css'

const { prop, min, max, step, defaultValue } = opticalSpecimen
const controls = {
  [prop]: { labelEn: 'Hover strength', kind: 'slider', min, max, step, defaultValue },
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
  lens: [prop],
  surface: ['disabled', 'readOnly', 'autoGrow', 'showAttach'],
  command: ['readOnly', 'disabled'],
  field: ['placeholder', 'readOnly', 'autoGrow', 'maxAutoGrowPx'],
  attachment: ['showAttach', 'disabled'],
  send: ['isLoading', 'disabled'],
}

function ignoreHint() {}

export default function FilmInspector({ layer, values = {}, onChange, onClose }) {
  const bodyId = useId()
  const [folded, setFolded] = useState(null)
  const node = plan.nodes.find(item => item.id === layer)
  if (layer !== 'lens' && !node) return null
  const title = node ? node.label : opticalSpecimen.title
  const expanded = folded !== layer
  const renderControl = name => {
    const control = controls[name]
    if (name === 'maxAutoGrowPx' && values.autoGrow === false) return null
    return <Control key={name} control={{ key: name, ...control }} en
      value={values[name] ?? control.defaultValue}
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
          <div className="dtl-group" role="group" aria-label={node ? 'Composer settings' : 'Lens settings'}>
            {node && <div className="film-inspector-caption">
              <span>Composer</span><span>{node.w} × {node.h} px</span>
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
