import { fnvDigest } from '../../server/fnv-digest.mjs'
import { collectionItems } from './component-collection.js'
const supplements = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/components.js', { eager: true }) : {}
const plan = supplements['../curated-additions/components.js']?.default

export function prioritizeComponents(data, query, order = plan) {
  if (!order || order.version !== data?.indexVersion) return data
  const params = new URLSearchParams(query)
  if (['q', 'source', 'type'].some(name => params.get(name))) return data
  return { ...data, units: data.units.map(row => order.replacements[row.id] ?? row) }
}

const additions = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/extra-components.js', { eager: true }) : {}
export const extraComponents = [...(additions['../curated-additions/extra-components.js']?.default ?? []), ...collectionItems]
const sourceId = row => row.codeResource?.sourceId
const typeId = row => row.componentType ?? 'interactive-data'

// Publish each additional component once, using the same rows as the gallery.
// These rows carry their own preview and source, outside the older card shards.
export function extendComponentSearch(index, added = extraComponents) {
  const {scope} = index
  if (!added.length || (scope !== 'components' && scope !== 'all')) return index
  const old = new Map(index.units.map(unit => [unit.id, unit.kind]))
  const supplemental = new Set()
  const themes = new Set(index.themes)
  const more = []
  for (const unit of added) {
    if (!unit.id || unit.kind !== 'website-component' || supplemental.has(unit.id) ||
        (old.has(unit.id) && old.get(unit.id) !== 'website-component')) {
      throw new Error('Invalid component publication')
    }
    supplemental.add(unit.id)
    if (old.has(unit.id)) continue
    const componentType = typeId(unit)
    const theme = scope === 'all' ? 'components' : componentType
    themes.add(theme)
    more.push({...unit, componentType, scope, channel:'components', originScope:'components', theme, themes:[theme],
      detailUrl:'#/components?component=' + encodeURIComponent(unit.id)})
  }
  if (!more.length) return index
  const units = index.units.concat(more)
  return {...index, units, themes:[...themes].sort(),
    counts:{...index.counts, indexedInstances:units.length},
    generatedAt:fnvDigest(index.generatedAt + JSON.stringify(more.map(row => [
      row.id, row.componentType, sourceId(row), row.nameZh, row.nameEn, row.tags, row.descriptionZh, row.descriptionEn,
    ])))}
}

export function matchExtraComponents(q, source, type, added = extraComponents) {
  const tokens = q.trim().toLowerCase().split(/\s+/)
  return added.filter(row => {
    if ((source && sourceId(row) !== source) || (type && typeId(row) !== type)) return false
    if (!q.trim()) return true
    const text = [row.id, sourceId(row), row.nameZh, row.nameEn, row.source?.name, row.descriptionZh, row.descriptionEn, ...row.tags].join(' ').toLowerCase()
    return tokens.every(token => text.includes(token))
  })
}

export function extraFilter(query, added = extraComponents) {
  const params = new URLSearchParams(query)
  return added.some(row => sourceId(row) === params.get('source') || typeId(row) === params.get('type'))
}

// The first three supplemental pages feature interactive examples. Later
// groups alternate with the archive so a single library never occupies a long run.
function pagePlacement(page, first, added) {
  const count = Math.floor(added.length / first.limit)
  const lead = Math.min(count, 3)
  if (page <= lead + 1) return { index:page - 2 }
  const slots = first.pages - 2 + count - lead
  if (page > slots + lead + 1) return { origin:page - count }
  const offset = page - lead - 1
  const before = Math.floor((offset - 1) * (count - lead) / slots)
  const through = Math.floor(offset * (count - lead) / slots)
  return before === through ? { origin:page - lead - before } : { index:lead + before }
}

export function originComponentPage(query, first, added = extraComponents) {
  const p = new URLSearchParams(query)
  const page = Math.max(1, Number(p.get('page')) || 1)
  if (!first || !added.length || p.get('q')) return page
  if (extraFilter(query, added)) return null
  if (p.get('source') || p.get('type') || page === 1) return page
  const { origin } = pagePlacement(page, first, added)
  return origin && origin <= first.pages ? origin : null
}

function facets(added, idFor) {
  const groups = new Map()
  for (const row of added) {
    const id = idFor(row)
    if (!id) continue
    const entry = groups.get(id) ?? { id, count: 0 }
    if (idFor === sourceId) entry.name = row.source.name
    entry.count++
    groups.set(id, entry)
  }
  return [...groups.values()]
}

export function decorateComponentPage(data, query, first, added = extraComponents) {
  if (!added.length || data.indexVersion !== first?.indexVersion) return data
  const params = new URLSearchParams(query)
  const source = params.get('source')
  const type = params.get('type')
  const limit = first.limit
  const result = {
    ...data, allCount: first.allCount + added.length,
    sources: [...facets(added, sourceId), ...first.sources],
    types: [...facets(added, typeId), ...first.types],
  }
  if (extraFilter(query, added)) {
    const matches = matchExtraComponents(params.get('q') || '', source, type, added)
    const pages = Math.max(1, Math.ceil(matches.length / limit))
    const page = Math.min(pages, Math.max(1, Number(params.get('page')) || 1))
    return { ...result, page, pages, total: matches.length, units: matches.slice((page - 1) * limit, page * limit) }
  }
  if (source || type || params.get('q')) return result

  const total = first.total + added.length
  const pages = Math.ceil(total / limit)
  const page = Math.min(pages, Math.max(1, Number(params.get('page')) || data.page))
  const inserted = Math.floor(added.length / limit)
  const spare = first.pages * limit - first.total
  const positions = [10, 20, 34, 43, 6, 15, 37, 23, 40, 32, 4, 12, 19, 25, 27, 30, 39, 46]
    .filter(i => i < first.units.length).slice(0, added.length)
  const head = first.units.slice()
  const rest = added.slice()
  positions.forEach((position, i) => {
    rest[i] = head[position]
    head[position] = added[i]
  })
  const { index } = pagePlacement(page, first, added)
  let units = data.units
  if (first.pages === 1) units = [...head, ...rest].slice((page - 1) * limit, page * limit)
  else if (page === 1) units = head
  else if (index != null) units = rest.slice(index * limit, (index + 1) * limit)
  else if (page === first.pages + inserted) units = units.concat(rest.slice(inserted * limit, inserted * limit + spare))
  else if (page > first.pages + inserted) units = rest.slice(inserted * limit + spare)
  return { ...result, page, pages, total, units }
}
