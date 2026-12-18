import { normalize, compact, includesTerm, resourceIntent, repairDirection } from './resource-query.js'
import { offerMatches } from './discovery-scopes.js'

const profiles = new WeakMap()
const catalogues = new WeakMap()
const strings = values => [...new Set(values.filter(v => typeof v === 'string' && v.trim()))].join(' ')
const passages = a => (a || []).filter(x => typeof x === 'string' && x.length > 28)
const labels = a => (a || []).filter(x => typeof x === 'string' && x.length <= 28)

export const librarySections = ['design', 'image', 'graphics', 'science', 'ppt']
export function resourceFamily(item) {
  const category = item.category || item.profile?.category
  const group = item.profile?.family || item.methodFamily || item.lesson?.base || item.recipe?.key?.split('-')[0] || item.profile?.id || item.id
  return category + '/' + group
}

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
    id: item.id, category, group, format, style: item.styleZh, visualGroup: item.visualGroup,
    motion: lesson ? !lesson.sheet : recipe ? Boolean(recipe.motion) : null,
    studio: Boolean(recipe), lettering: Boolean(recipe?.letter), paired: Boolean(item.beforePreview || item.comparison?.before),
    zh, en, keywords: strings([group, item.groupEn, item.styleZh, item.styleEn, item.topicEn,
      item.model, item.modelFamily, document?.fileName, document?.repository, item.repo, item.sourceName,
      item.author, format, item.outputFormat, ...labels(tags)]),
    description: strings([item.dz, item.de, item.descriptionZh, item.descriptionEn, item.principle, item.pz]),
    context: strings([item.searchHints, item.check, item.method, lesson?.tip, lesson?.sheet?.tip, ...(lesson?.labels || []), recipe?.manual, recipe?.methodEn, item.inputHintZh,
      item.outputHintZh, item.inputHintEn, item.outputHintEn, item.execution?.runtime, item.execution?.filename,
      ...(item.inputs || []), ...(item.outputs || []), ...(item.inputsEn || []), ...(item.outputsEn || []),
      ...passages(tags)]),
  }
  Object.defineProperties(fields, {
    passage: { value: item.searchPassage || '' },
    lookupTerms: { value: item.lookupTerms },
    family: { value: item.methodFamily || lesson?.base || recipe?.key?.split('-')[0] },
  })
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
  const field = [heading, keywords, description, normalize(p.context), p.category === 'image' ? p.passage.slice(0,440) : '', normalize(p.id).replace(/[-_]/g,' ')].join(' ')
  const vocabulary = p.lookupTerms
  let subject = '', action = ''
  if (vocabulary?.subject && vocabulary.action) {
    const [target, technique] = p.zh.split(' · ')
    const [object, move] = p.en.split(' · ')
    subject = normalize(strings([target, object, vocabulary.subject]))
    action = normalize(strings([technique, move, vocabulary.action]))
  }
  const aliases = vocabulary ? normalize(strings([vocabulary.terms, subject, action])) : ''
  const row = { p, names, heading, keywords, description, field, aliases, subject, action, keys: names.map(compact), lookup: {},
    weighted: 1 / (0.87 + 0.13 * Math.min(3.5, Math.max(p.zh.length/18, field.length/500))) }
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
    if (intent.rejectMovie && p.motion || intent.rejectPhoto && p.motion === false) return false
    if (intent.medium === 'video' && !p.motion) return false
    if (!p.studio && intent.motion === true && !/动效|动画|视频|循环/.test(row.heading)) return false
    if (p.studio && ((intent.medium === 'photo' && p.motion) || (intent.medium === 'video' && !p.motion))) return false
    if (p.studio && intent.motion === false && p.motion) return false
  }
  if (p.category === 'image' && intent.depicted?.some(group =>
    !group.some(term => includesTerm(row.field, term) || inBody(row, term)))) return false
  if (intent.beforeAfter && !p.paired) return false
  if (intent.preferred.length && !intent.preferred.includes(p.category) && (intent.emphasis || intent.documentOnly)) return false
  for (const set of intent.negatives) if (set.some(t => includesTerm(row.heading, t) || includesTerm(row.keywords, t))) return false
  return true
}

// Direct matches from other retrieval methods must pass the same medium,
// exclusion and depicted-object checks as the text search.
export function acceptsResource(unit, intent) {
  if (intent.transactions) return false
  const row = { ...rowOf(unit), unit }
  if (intent.quote) return row.field.includes(intent.quote) || row.p.passage.includes(intent.quote)
  return eligible(row, intent) &&
    (!intent.explicit || !intent.preferred.length || intent.preferred.includes(row.p.category))
}

// One small two-character bitmap per text. It can rule out a phrase cheaply,
// but every possible match is still checked against the actual text.
function signature(text) {
  const bits = new Uint32Array(text.length < 640 ? 128 : text.length < 2800 ? 512 : 2048)
  let prev = text.charCodeAt(0)
  for (let k = 1; k < text.length; k++) {
    const next = text.charCodeAt(k)
    const pair = (prev * 4093) ^ (next * 131)
    bits[(pair >>> 5) & (bits.length - 1)] |= 1 << (pair & 31)
    prev = next
  }
  return bits
}

function mightContain(bits, term) {
  for (let i = 1; i < term.length; i++) {
    const pair = (term.charCodeAt(i - 1) * 4093) ^ (term.charCodeAt(i) * 131)
    if (!(bits[(pair >>> 5) & (bits.length - 1)] & (1 << (pair & 31)))) return false
  }
  return true
}

function inBody(row, term) {
  if (!row.p.passage || term.length < 2) return false
  row.lookup.body ??= signature(row.p.passage)
  return mightContain(row.lookup.body, term) && includesTerm(row.p.passage, term)
}

function quality(row, term, specific = false) {
  row.lookup.field ??= signature(row.aliases ? row.field + ' ' + row.aliases : row.field)
  if (!mightContain(row.lookup.field, term)) return 0
  if (row.aliases && includesTerm(row.aliases, term)) {
    if (includesTerm(row.heading, term)) return 4
    return row.action ? 3.1 : 3.6
  }
  if (!row.field.includes(term)) return 0
  if (includesTerm(row.heading, term)) return 4
  if (includesTerm(row.keywords, term)) {
    // Long operating notes also occur among the short display tags.
    // A mention inside such a sentence is context, not a technique label.
    if (specific && row.aliases && /^\p{Script=Han}{2,5}$/u.test(term)) {
      row.lookup.labels ??= row.keywords.split(/\s+/u).filter(s => s.length <= 8).join(' ')
      if (!includesTerm(row.lookup.labels, term)) {
        return includesTerm(row.description, term) ? 2.45 : 1.05
      }
    }
    return 3.35
  }
  if (includesTerm(row.description, term)) return 2.45
  return includesTerm(row.field, term) ? 1.3 : 0
}

// Explicit title or ID lookups remain navigable, including alternate edits of
// the same example. Only topical search collapses editorially linked previews.
export function distinctPreviews(hits, limit = hits.length) {
  const seen = new Set(), unique = []
  for (const hit of hits) {
    const key = describeResource(hit.unit).visualGroup
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    unique.push(hit)
    if (unique.length >= limit) break
  }
  return unique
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

// Keep a second relevant technique within reach even if the first object
// has many variants. All matching variants remain addressable and visible.
function spreadFamilies(hits) {
  const counts = new Map()
  for (const hit of hits) {
    const key = resourceFamily(hit.unit)
    const count = counts.get(key) || 0
    if (count) hit.score /= 1 + .52 * Math.min(count, 4)
    counts.set(key, count + 1)
  }
  return hits.sort((a,b) => b.score - a.score)
}

export function rankResources(units, raw, limit = units.length, parsed = resourceIntent(raw)) {
  if (!units.length || !limit) return []
  const { all, exact, sections } = catalogue(units)
  const i = parsed.style && !sections.has('science') ? resourceIntent(raw, false) : parsed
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
  // Extra technique evidence distinguishes works within a medium. Scores
  // merged with unrelated channels still use their shared field weights.
  const specific = sections.size === 1 || focus
  const subject = i.topic.replace(/^[的之 ]+|[吗啊呢的图 ]+$/gu, '').trim()
  const restricted = all.filter(row => eligible(row, i) &&
    (!focus || !i.explicit || i.preferred.includes(row.p.category)))
  const selectedGroup = restricted.filter(row => row.p.group && (normalize(row.p.group) === i.literal || normalize(row.p.group) === subject))
  if (selectedGroup.length) return distinctPreviews(selectedGroup.map(row => asMatch(row, 95, [i.query])), limit)
  const filterOnly = !i.words.length && !i.expanded.length && (i.restricted || i.style || i.preferred.length || i.rejected.size || i.negatives.length || i.motion !== null || i.studioOnly)
  if (filterOnly) return distinctPreviews(restricted.map(row => asMatch(row, 60, [i.query])), limit)
  if (!i.words.length && !i.expanded.length) return []
  const positives = []
  const phrases = i.words.map(word => {
    let weight = 1.65
    if (/\p{Script=Han}/u.test(word)) {
      weight = word.length === 1 ? .4 : word.length >= 4 ? .72 : i.main?.has(word) ? 1.1 : i.main?.size ? .34 : .8
    }
    if (i.direct?.has(word)) weight *= .5
    return [word, [word], weight]
  })
  for (const word of i.words) {
    if (/^[a-z]{6,}$/.test(word)) {
      const stem = word.replace(/(?:ing|ed|s)$/, '')
      if (stem.length > 4) phrases.push([stem, [stem, stem + 'ing', stem + 'ed', stem + 's'], .9])
    }
  }
  for (const group of i.expanded) phrases.push([group[0], group, 2.25])
  for (const hint of i.hints || []) if (!i.words.includes(hint)) phrases.push([hint, [hint], .7])
  const total = restricted.length
  const scores = new Float64Array(total)
  const hits = new Uint16Array(total)
  const concepts = new Uint16Array(total)
  const literalTags = new Uint16Array(total)
  const anchor = new Float32Array(total)
  const subjects = new Float32Array(total)
  const actions = new Float32Array(total)
  const direct = new Uint16Array(total)
  const best = new Float32Array(total)
  const matches = new Map()
  const indices = new Uint32Array(total)
  const values = new Float32Array(total)
  for (const [label, options, weight] of phrases) {
    let count = 0, frequency = 0
    const literal = options.length === 1
    for (let j = 0; j < total; j++) {
      const row = restricted[j]
      let q = 0
      for (const term of options) {
        q = Math.max(q, quality(row, term, specific))
        if (q === 4) break
      }
      if (!q && literal && inBody(row, label)) q = 0.75
      if (!q) continue
      indices[count] = j
      values[count++] = q
      frequency += q < 1 ? .22 : 1
    }
    if (!count) continue
    const rarity = 1 + Math.log((total + 3) / (frequency + 3))
    for (let k = 0; k < count; k++) {
      const j = indices[k]
      const increment = values[k] * weight * rarity
      scores[j] += increment
      hits[j]++
      if (options.length > 1) concepts[j]++
      if (values[k] >= 2.8 && literal && label.length >= 2 && weight > .45) {
        literalTags[j]++
        anchor[j] = Math.max(anchor[j], rarity)
      }
      // Reward commands which identify both what changes and how.
      // A generic mention of a chart or animation alone is insufficient.
      const row = restricted[j]
      if (row.action && values[k] >= 3 && label.length >= 2) {
        const strength = Math.min(1, weight) * Math.min(1, rarity / 4)
          * (literal ? 1 : options.some(term => includesTerm(i.topic,term) && includesTerm(row.aliases,term)) ? .9 : .35)
        const target = options.some(term => includesTerm(row.subject, term))
        const move = options.some(term => includesTerm(row.action, term))
        if (target && !move) subjects[j] = Math.max(subjects[j], strength)
        if (move && !target) actions[j] = Math.max(actions[j], strength)
      }
      if (values[k] >= 1) direct[j]++
      if (increment > best[j]) {
        best[j] = increment
        matches.set(j, label)
      }
    }
  }
  const typo = /^[a-z\d]{6,60}$/u.test(i.key)
  const single = phrases.length === 1
  const full = subject.length >= 2 && subject || i.literal
  // Do not recommend a document for a long, otherwise unrelated request
  // just because one ordinary word occurs somewhere in its instructions.
  const needsContext = !focus && !i.style && !i.restricted && !i.expanded.length &&
    i.key.length >= 7 && !/(?:动画|界面|海报|视觉|风格|排版|设计|视频|照片|图片|软件界面|布局|转场|色调)/u.test(i.query)
  const nouns = needsContext ? [...(i.main || [])].filter(t => t.length >= 2 &&
    !/^(?:这种|那种|一个|一份|一种|时候|里面|如何|搜索|还有|帮忙)$/u.test(t)) : []
  for (let j = 0; j < total; j++) {
    const r = restricted[j]
    const similar = typo && r.keys.some(key => close(i.key, key))
    const technique = specific && full.length >= 2 && includesTerm(r.aliases, full)
    const phrase = technique || includesTerm(r.field, full)
    const bodyMatch = inBody(r, full)
    if (!hits[j] && !similar && !phrase && !bodyMatch) continue
    if (!bodyMatch && !phrase && !similar && !direct[j] && hits[j] < 2) continue
    if (!bodyMatch && !phrase && !similar && !i.style && i.words.length > 10 &&
      hits[j] < 2 && concepts[j] === 0 && best[j] < 23) continue
    if (needsContext && !bodyMatch && !phrase && !similar) {
      if (hits[j] < 2 && !(best[j] >= 28 && direct[j])) continue
      if (nouns.length >= 3 && !nouns.some(word => inBody(r, word) && word.length >= 6)) {
        let overlap = 0
        for (const word of nouns) if (quality(r, word, specific) || inBody(r, word)) overlap++
        if (overlap < (nouns.length >= 6 ? Math.ceil(nouns.length / 2) : 2)) continue
      }
    }
    let score = scores[j] * (0.72 + Math.min(1, hits[j] / Math.min(4, phrases.length)) * 0.28)
    if (similar) score += 200
    if (phrase) {
      const note = specific && quality(r, full, true) < 1.2
      score += includesTerm(r.heading, full) ? 42 : technique ? 34 : note ? 3 : includesTerm(r.keywords, full) ? 26 : 12
    }
    score *= r.weighted * (1 + Math.min(concepts[j], 5) * .16)
    score *= 1 + Math.max(0, anchor[j] - 3) * .055
    if (subjects[j] && actions[j]) score *= 1 + .46 * subjects[j] * actions[j]
    if (literalTags[j] >= 2) score += 3
    if (!literalTags[j] && !concepts[j] && !phrase && !similar) score *= .72
    if (i.lettering && r.p.category === 'graphics' && r.p.studio) {
      if (r.p.lettering) score *= 1.3
      else if (i.medium === 'video') score *= .52
    }
    if (i.repair && r.p.category === 'graphics') {
      const direction = repairDirection(r.heading + ' ' + r.aliases)
      if (direction === -i.repair) continue
      if (direction === i.repair) score *= 1.6
      else if (i.repair < 0) score *= .65
    }
    if (r.p.category === 'graphics' && r.p.studio && r.p.zh.includes(' · ') && !i.query.includes(' · ')) score *= .96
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
  const floor = single ? Math.min(lead * .2, 6) : lead * (i.expanded.length >= 2 ? .34 : .28)
  const qualifiedHits = positives.filter(hit => hit.score >= (i.expand ? floor * .72 : floor) ||
    (full.length >= 3 && inBody(rowOf(hit.unit), full)))
  return distinctPreviews(spreadFamilies(qualifiedHits), limit)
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
