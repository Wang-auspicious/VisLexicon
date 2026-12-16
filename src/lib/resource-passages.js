import { loadResourceEntries, invalidateImagePrompts } from './resource-data.js'
import { normalize } from './resource-query.js'

const pending = new Map()
export function invalidateImagePassages() {
  invalidateImagePrompts()
  pending.delete('image')
}

const readers = {
  design: () => import('virtual:taste-passages/design'),
  image: () => import('virtual:taste-passages/image'),
}

async function passages(category) {
  if (!Object.hasOwn(readers, category)) return null
  if (!import.meta.env) {
    const path = '../../scripts/resource-passages.mjs'
    return (await import(/* @vite-ignore */ path)).readPassages(category)
  }
  return (await readers[category]()).default
}

function embeddedDocument(asset) {
  if (!asset?.startsWith('data:')) return ''
  const [type, data] = asset.split(',', 2)
  return /;base64$/i.test(type)
    ? new TextDecoder().decode(Uint8Array.from(atob(data), c => c.charCodeAt(0)))
    : decodeURIComponent(data)
}

const combined = item => normalize([item.prompt, item.promptEn].filter(Boolean).join(' '))
async function prepare(category) {
  const [entries, text] = await Promise.all([loadResourceEntries(category), passages(category)])
  const chart = category === 'science' ? await import('../chart-desk/plate.js') : null
  return entries.map(item => {
    let body
    if (category === 'design') body = normalize(embeddedDocument(item.document?.asset)) || text[item.id]
    if (category === 'image') body = combined(item) || text[item.id] || normalize(item.usageZh)
    if (category === 'image' && body && body.length < 16) body += ' ' + normalize(item.dz)
    if (category === 'graphics') body = combined(item)
    if (category === 'science') body = normalize(chart.chartPrompt(item, false, false))
    if (category === 'ppt') body = normalize(item.agentPromptZh + ' ' + item.agentPromptEn)
    // Preserve non-enumerable getters used by editable slides. Keep bodies out of
    // discovery response objects, card payloads and third-party model requests.
    const row = Object.create(Object.getPrototypeOf(item), Object.getOwnPropertyDescriptors(item))
    Object.defineProperty(row, 'searchPassage', { value: body || '' })
    return row
  })
}

export function loadSearchableEntries(category) {
  if (!pending.has(category)) pending.set(category, prepare(category).catch(error => {
    pending.delete(category)
    throw error
  }))
  return pending.get(category)
}
