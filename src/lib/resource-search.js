import { normalize, compact, includesTerm, resourceIntent } from './resource-query.js'
import { offerMatches } from './discovery-scopes.js'

const profiles = new WeakMap()
const catalogues = new WeakMap()
const strings = values => [...new Set(values.filter(v => typeof v === 'string' && v.trim()))].join(' ')
const passages = a => (a || []).filter(x => typeof x === 'string' && x.length > 28)
const labels = a => (a || []).filter(x => typeof x === 'string' && x.length <= 28)

export const librarySections = ['design', 'image', 'graphics', 'science', 'ppt']
export function describeResource(item) {
  if (profiles.has(item)) return profiles.get(item)
  if (item.profile) {
    const profile = item.profile.passage == null ? { ...item.profile, passage: '' } : item.profile
    profiles.set(item, profile)
    return profile
  }
  const { category, document, recipe, lesson } = item
  const format = category === 'ppt' && lesson ? (lesson.sheet ? '单页版式' : '平滑动效')
    : category === 'graphics' && recipe ? (recipe.motion ? 'AE 动效' : 'PS 照片')
      : category === 'design' ? document?.fileName : category === 'science' ? '矢量图' : category === 'image' ? item.model : ''
  const group = item.groupZh || item.topicZh || item.kz?.[0]
  const zh = item.zh || item.titleZh || item.title || ''
  const en = item.en || item.titleEn || ''
  const tags = [...(item.kz || []), ...(item.kw || []), ...(item.tags || []), ...(item.tagsEn || [])]
  const fields = {
    id: item.id, category, group, format, style: item.styleZh,
    motion: lesson ? !lesson.sheet : recipe ? Boolean(recipe.motion) : null,
    studio: Boolean(recipe), paired: Boolean(item.beforePreview || item.comparison?.before),
    zh, en, keywords: strings([group, item.groupEn, item.styleZh, item.styleEn, item.topicEn,
      item.model, item.modelFamily, document?.fileName, document?.repository, item.repo, item.sourceName,
      item.author, format, item.outputFormat, ...labels(tags)]),
    description: strings([item.dz, item.de, item.descriptionZh, item.descriptionEn, item.principle, item.pz]),
    context: strings([item.searchHints, item.check, item.method, lesson?.tip, recipe?.manual, item.inputHintZh,
      item.outputHintZh, item.inputHintEn, item.outputHintEn, item.execution?.runtime, item.execution?.filename,
      ...(item.inputs || []), ...(item.outputs || []), ...(item.inputsEn || []), ...(item.outputsEn || []),
      ...passages(tags)]),
  }
  Object.defineProperty(fields,'passage',{ value: item.searchPassage || '' })
  profiles.set(item, fields)
  return fields
}

function titleFields(p) {
  return [p.zh, p.en, p.id].filter(Boolean).map(normalize)
}
const rows = new WeakMap()
function rowOf(unit) {
  const p = describeResource(unit)
  if (rows.has(p)) return rows.get(p)
  const names = titleFields(p)
  const heading = names.slice(0, 2).join(' ')
  const keywords = normalize(p.keywords)
  const description = normalize(p.description)
  const field = [heading, keywords, description, normalize(p.context), p.category === 'image' ? p.passage.slice(0,320) : '', normalize(p.id).replace(/[-_]/g,' ')].join(' ')
  const row = { p, names, heading, keywords, description, field, keys: names.map(compact),
    weighted: 1 / (0.79 + 0.21 * Math.min(3.5, Math.max(p.zh.length/16, field.length/440))) }
  rows.set(p, row)
  return row
}

// The cache is tied to the actual subset, not to the channel. A change of
// topic, source, format or model creates a fresh search boundary.
function catalogue(units) {
  if (catalogues.has(units)) return catalogues.get(units)
  const all = [], exact = new Map()
  for (const unit of units) {
    const fields = rowOf(unit)
    const row = { ...fields, unit }
    all.push(row)
    for (const key of new Set(fields.keys)) {
      if (!key) continue
      if (!exact.has(key)) exact.set(key, [])
      exact.get(key).push(row)
    }
  }
  const c = { all, exact, sections: new Set(all.map(r => r.p.category)) }
  catalogues.set(units, c)
  return c
}

function eligible(row, intent) {
  const { p, unit } = row
  if (intent.restricted && ![...(unit.offers || []), ...(unit.relatedSites || []).flatMap(s => s.offers || [])]
    .some(offer => offerMatches(intent.requirements, offer))) return false
  if (intent.rejected.has(p.category)) return false
  if (intent.style && (p.category !== 'science' || p.style !== intent.style)) return false
  if (intent.motion != null && p.category === 'ppt' && p.motion != null && intent.motion !== p.motion) return false
  if (p.category === 'graphics') {
    if (intent.studioOnly && !p.studio) return false
    if (intent.medium === 'video' && !p.motion) return false
    if (!p.studio && intent.motion === true && !/动效|动画|视频|循环/.test(row.heading)) return false
    if (p.studio && ((intent.medium === 'photo' && p.motion) || (intent.medium === 'video' && !p.motion))) return false
    if (p.studio && intent.motion === false && p.motion) return false
  }
  if (intent.beforeAfter && !p.paired) return false
  if (intent.preferred.length && !intent.preferred.includes(p.category) && (intent.emphasis || intent.documentOnly)) return false
  for (const set of intent.negatives) if (set.some(t => includesTerm(row.heading, t) || includesTerm(row.keywords, t))) return false
  return true
}

function quality(row, term) {
  if (!row.field.includes(term)) return 0
  if (includesTerm(row.heading, term)) return 4
  if (includesTerm(row.keywords, term)) return 2.9
  if (includesTerm(row.description, term)) return 2.45
  return includesTerm(row.field, term) ? 1.3 : 0
}

// Accept a single insertion, substitution, deletion or adjacent swap in a
// long English identifier. Never fuzzy-match short labels such as PS and AE.
function close(a, b) {
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i+1] && b[i] === a[i+1] && a.slice(i+2) === b.slice(i+2))
  return a.length > b.length ? a.slice(i+1) === b.slice(i) : a.slice(i) === b.slice(i+1)
}

function asMatch(row, score, matched) {
  return { unit: row.unit, score, matched, conflicts: [] }
}

export function rankResources(units, raw, limit = units.length, parsed = resourceIntent(raw)) {
  if (!units.length || !limit) return []
  const { all, exact, sections } = catalogue(units)
  const i = parsed
  if (i.quote) {
    const literal = all.filter(row => row.field.includes(i.quote) || row.p.passage.includes(i.quote))
    return literal.sort((a,b) => Number(b.heading.includes(i.quote)) - Number(a.heading.includes(i.quote)))
      .slice(0, limit).map(r => asMatch(r, 900, [i.quote]))
  }
  const original = compact(i.query)
  // An exact title/ID is a navigation request. 'Commercial' in a product
  // photo title must not be interpreted as permission for commercial use.
  const titles = exact.get(original)
  if (titles && (!i.restricted || original.length >= 8)) {
    const direct = i.restricted ? titles.filter(row => row.names.includes(i.query)) : titles
    if (direct.length) return direct.slice(0,limit).map(row => asMatch(row, 10000, [i.query]))
  }
  if (i.transactions) return []
  const qualified = i.key && exact.get(i.key)
  if (qualified) return qualified.filter(row => eligible(row, i)).slice(0, limit).map(row => asMatch(row, 9000, [i.query]))
  const focus = i.preferred.some(k => sections.has(k))
  const subject = i.topic.replace(/^[的之 ]+|[吗啊呢的图 ]+$/gu, '').trim()
  const restricted = all.filter(row => eligible(row, i) &&
    (!focus || !i.explicit || i.preferred.includes(row.p.category)))
  const selectedGroup = restricted.filter(row => row.p.group && (normalize(row.p.group) === i.literal || normalize(row.p.group) === subject))
  if (selectedGroup.length) return selectedGroup.slice(0, limit).map(row => asMatch(row, 95, [i.query]))
  const filterOnly = !i.words.length && !i.expanded.length && (i.restricted || i.style || i.preferred.length || i.rejected.size || i.negatives.length || i.motion !== null || i.studioOnly)
  if (filterOnly) return restricted.slice(0, limit).map(row => asMatch(row, 60, [i.query]))
  if (!i.words.length && !i.expanded.length) return []
  const positives = []
  const phrases = i.words.map(word => [word, [word], /\p{Script=Han}/u.test(word) ? (word.length <= 2 ? 1 : word.length === 3 ? .65 : .6) : 1.65])
  for (const word of i.words) {
    if (/^[a-z]{6,}$/.test(word)) {
      const stem = word.replace(/(?:ing|ed|s)$/, '')
      if (stem.length > 4) phrases.push([stem, [stem, stem + 'ing', stem + 'ed', stem + 's'], .9])
    }
  }
  for (const group of i.expanded) phrases.push([group[0], group, 2.35])
  const total = restricted.length
  const scores = new Float64Array(total)
  const hits = new Uint16Array(total)
  const concepts = new Uint16Array(total)
  const literalTags = new Uint16Array(total)
  const best = new Float32Array(total)
  const matches = new Map()
  const indices = new Uint32Array(total)
  const values = new Float32Array(total)
  for (const [label, options, weight] of phrases) {
    let count = 0
    for (let j = 0; j < total; j++) {
      const row = restricted[j]
      let q = 0
      for (const term of options) {
        q = Math.max(q, quality(row, term))
        if (q === 4) break
      }
      if (q) { indices[count] = j; values[count++] = q }
    }
    if (!count) continue
    const rarity = 1 + Math.log((total + 3) / (count + 3))
    for (let k = 0; k < count; k++) {
      const j = indices[k]
      const increment = values[k] * weight * rarity
      scores[j] += increment
      hits[j]++
      if (options.length > 1) concepts[j]++
      if (values[k] >= 2.8 && options.length === 1 && label.length >= 2) literalTags[j]++
      if (increment > best[j]) {
        best[j] = increment
        matches.set(j, label)
      }
    }
  }
  const typo = /^[a-z\d]{6,60}$/u.test(i.key)
  const single = phrases.length === 1
  const full = subject.length >= 2 && subject || i.literal
  for (let j = 0; j < total; j++) {
    const r = restricted[j]
    const similar = typo && r.keys.some(key => close(i.key, key))
    const phrase = includesTerm(r.field, full)
    const bodyMatch = full.length >= 2 && r.p.passage && includesTerm(r.p.passage, full)
    if (!hits[j] && !similar && !phrase && !bodyMatch) continue
    if (!bodyMatch && !phrase && !similar && !i.style && i.words.length > 10 &&
      hits[j] < 2 && concepts[j] === 0 && best[j] < 23) continue
    let score = scores[j] * (0.72 + Math.min(1, hits[j] / Math.min(4, phrases.length)) * 0.28)
    if (similar) score += 200
    if (phrase) score += includesTerm(r.heading, full) ? 42 : includesTerm(r.keywords, full) ? 26 : 12
    score *= r.weighted * (1 + Math.min(concepts[j], 5) * .11)
    if (!literalTags[j] && !concepts[j] && !phrase && !similar) score *= .72
    if (r.p.category === 'graphics' && r.p.studio && r.p.zh.includes(' · ') && !i.query.includes(' · ')) score *= .86
    if (!i.medium && r.p.category === 'graphics' && r.p.studio && !r.p.zh.includes(' · ')) score *= 1.08
    if (bodyMatch) score += phrase ? 2 : 7
    if (r.p.category === 'image' && r.p.zh.length < 18 && r.p.zh === r.p.description.slice(0, r.p.zh.length) && literalTags[j]) {
      score *= 1.09
    }
    if (focus && i.preferred.includes(r.p.category)) score = score * (i.explicit ? 1.05 : 1.55) + 12
    if (!bodyMatch && !phrase && !similar && !single && hits[j] === 1 && best[j] < 6) continue
    positives.push(asMatch(r, score, [matches.get(j) || i.query]))
  }
  positives.sort((a, b) => b.score - a.score)
  const lead = positives[0]?.score || 0
  const floor = single ? Math.min(lead * .2, 6) : lead * (i.expanded.length >= 2 ? .44 : .32)
  return positives.filter(hit => hit.score >= floor || (full.length >= 3 && includesTerm(rowOf(hit.unit).p.passage, full))).slice(0, limit)
}

const partitions = new WeakMap()
export function partitionResources(units) {
  if (partitions.has(units)) return partitions.get(units)
  const resources = [], others = []
  for (const unit of units) (unit.profile ? resources : others).push(unit)
  const groups = { resources, others: resources.length ? others : units }
  partitions.set(units, groups)
  return groups
}
