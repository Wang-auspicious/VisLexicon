import { queryTerms } from './query-terms.js'

export const titleKey = value => String(value || '').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')

export function titleBucket(key) {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i),16777619)
  return (hash ^ (hash >>> 16)) & 127
}

const snapshot = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1'
  ? import.meta.glob('../search-snapshot/search.json', { eager: true, import:'default' })['../search-snapshot/search.json'] : null

const loadQuick = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1' && typeof document !== 'undefined'
  ? import.meta.glob('../search-snapshot/quick.json', { import:'default' })['../search-snapshot/quick.json'] : null
const localNames = import.meta.env?.VITE_PACKED_STAGES === '1' && typeof document !== 'undefined'
  ? import.meta.glob('../prepared-frameworks/exports.json',{eager:true,import:'default'})['../prepared-frameworks/exports.json']?.prepared : null

export function createTitleLookup(prepared) {
  const index=new Map()
  for(const [id,names] of Object.entries(prepared || {})) {
    if(!Array.isArray(names) || !names.length)continue
    const [nameZh,nameEn=nameZh]=names
    const record={id,channel:'components',nameZh,nameEn}
    for(const key of new Set(names.map(titleKey))) {
      if(!key) continue
      if(!index.has(key)) index.set(key,[])
      index.get(key).push(record)
    }
  }
  return (value,scope,limit)=>scope==='all'||scope==='components'
    ? (index.get(titleKey(value))||[]).slice(0,limit) : []
}

let preparedLookup
export function preparedTitleMatches(value,scope,limit) {
  preparedLookup??=createTitleLookup(localNames)
  return preparedLookup(value,scope,limit)
}

let quick, warm
export function warmTitlePreview() {
  if (loadQuick && !warm) warm=loadQuick().then(data=>{ quick=data }).catch(()=>{ warm=null })
  return warm
}

// The landing page leads directly to search. Decode its small title
// table once, without delaying mounting or starting the full word index.
if (loadQuick && typeof window !== 'undefined' && !navigator.connection?.saveData &&
    (location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname) === '/') {
  void warmTitlePreview()
}

// This preview only runs while an unconstrained query is pending. Use the
// same bilingual phrases as discovery without loading the full search engine.
export function previewTitles(rows, query, scope, limit) {
  const key = titleKey(query)
  if (key.length < 3 || key.length > 256) return []
  const terms = queryTerms(key).filter(word => word.length >= 2 && word !== key).slice(0,64)
  const scored = []
  for (const row of rows) {
    const [,channel,zh,en] = row
    if (scope !== 'all' && channel !== scope) continue
    const names = [titleKey(zh), titleKey(en)]
    let score = 0
    for (const term of terms) {
      const match = names.some(name => name.includes(term))
      if (!match) continue
      score += names.includes(term) ? 6 : key.includes(term) ? 3 : 2
    }
    if (score) {
      // A short title sharing the main noun is stronger than the same
      // word buried in a long subtitle. Exact localized titles win first.
      const phrase = names.some(name=>name.length>=3 && key.includes(name))
      const brevity = Math.min(...names.filter(Boolean).map(name=>name.length))
      scored.push({row,score:score+(phrase?5:0)+2/(1+brevity)})
    }
  }
  return scored.sort((a,b) => b.score - a.score).slice(0,limit).map(item => item.row)
}

export function initialTitles(query, scope, limit) {
  if (!quick) return []
  const key = titleKey(query)
  if (key.length < 2) return []
  const matches = [], candidates = []
  const direct = scope === 'all' && Object.hasOwn(quick.terms, key) ? quick.terms[key] : []
  for (const i of direct) matches.push(quick.rows[i])
  if (!matches.length) {
    for (const row of quick.rows) {
      const [,channel,zh,en] = row
      if (scope !== 'all' && channel !== scope) continue
      const names = [titleKey(zh), titleKey(en)]
      if (names.includes(key)) matches.push(row)
      else if (names.some(name => name.includes(key))) candidates.push(row)
    }
  }
  const directRows = matches.length ? matches : candidates
  const result = directRows.length ? directRows : previewTitles(quick.rows, key, scope, limit)
  return result.slice(0,limit)
    .map(([id,channel,nameZh,nameEn,detailUrl]) => ({id,channel,nameZh,nameEn,detailUrl}))
}

export const hasSearchSnapshot = Boolean(snapshot && typeof DecompressionStream === 'function')

export async function records(url, signal) {
  const response = await fetch(url, { signal, priority: url.includes('/lookup-') ? 'low' : 'high' })
  if (!response.ok) throw Error('Search shard unavailable')
  const compressed = JSON.parse((await response.text()).slice('export default '.length))
  const bytes = typeof Uint8Array.fromBase64 === 'function'
    ? Uint8Array.fromBase64(compressed) : Uint8Array.from(atob(compressed), c => c.charCodeAt(0))
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}

export async function exactTitles(value, scope, limit, signal) {
  const key = titleKey(value)
  if (!key || !hasSearchSnapshot) return []
  const matches = []
  const bucket = await records(snapshot.titles[titleBucket(key)], signal)
  if (scope === 'all' && bucket.ranked && Object.hasOwn(bucket.ranked, key)) {
    return bucket.ranked[key].map(([id,channel,nameZh,nameEn,detailUrl]) => ({id,channel,nameZh,nameEn,detailUrl}))
  }
  for (const [id,channel,nameZh,nameEn,detailUrl] of bucket.names || bucket) {
    if (scope !== 'all' && channel !== scope) continue
    if (key !== titleKey(nameZh) && key !== titleKey(nameEn)) continue
    if (!detailUrl && channel !== 'components' && channel !== 'curation') continue
    matches.push({id,channel,nameZh,nameEn,detailUrl})
    if (matches.length === limit) break
  }
  return matches
}

// Always pin to the active archive. A failed or stale snapshot falls back to
// the original JSON transport, never to a partial set of matching records.
export async function snapshotIndex(scope, entry) {
  const source = snapshot?.parts[scope]
  if (!hasSearchSnapshot || source?.file !== entry.file) return null
  const sets = []
  let cursor = 0
  // Bound concurrent decompressions on memory-constrained phones and retry
  // just the missing piece before falling back to the full archive.
  async function consume() {
    while (cursor < source.packed.length) {
      const i = cursor++
      const url = source.packed[i]
      sets[i] = await records(url).catch(() => records(url))
    }
  }
  await Promise.all(Array.from({length:4}, consume))
  const units = sets.flatMap(rows => rows.map(row => {
    if (!Array.isArray(row)) return row
    const [id,nameZh,nameEn,componentType,tags,descriptionZh,descriptionEn,searchEn,flagshipScore,
      offers,visual,interaction,dimension,prompt,relatedSites,source,sourceUrl,previewUrl,codeResource,
      theme,themes,detailUrl,previewKind] = row
    return {id,scope,theme,themes,channel:'components',originScope:'components',kind:'website-component',
      nameZh,nameEn,componentType,tags,descriptionZh,descriptionEn,searchEn,flagshipScore,
      offers,visual,interaction,dimension,prompt,relatedSites,source,sourceUrl,previewUrl,codeResource,detailUrl,previewKind}
  }))
  if (units.length !== source.retained) throw Error('Incomplete search snapshot')
  return {...source.header,units}
}

// A materialized first page is valid only for a fresh, unfiltered global
// lookup. Refined queries and all constraints keep their full search context.
const pages = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1'
  ? import.meta.glob('../search-snapshot/answers.json',{eager:true,import:'default'})['../search-snapshot/answers.json'] : null
const keys = new Set(pages?.keys)
export const hasRankedPage = query => hasSearchSnapshot && keys.has(titleKey(query))

export async function rankedPage(query, signal) {
  const key = titleKey(query)
  if (!hasRankedPage(key)) return null
  const {terms,items} = await records(pages.paths[titleBucket(key)], signal)
  if (!Object.hasOwn(terms,key)) throw Error('Stale search page')
  const [ids,related] = terms[key]
  const units = ids.map(id => {
    const [channel,nameZh,nameEn,descriptionZh,descriptionEn,name,detailUrl] = items[id]
    return {channel,id,nameZh,nameEn,descriptionZh,descriptionEn,source:{name},detailUrl}
  })
  if (!units.length || units.length > 42 || !Array.isArray(related) ||
      related.some(row => !row[2]?.startsWith('#/'))) throw Error('Invalid ranked page')
  return {units,related,mode:'local',retrievalMode:'lexical'}
}
