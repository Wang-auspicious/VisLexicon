export const titleKey = value => String(value || '').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')

export function titleBucket(key) {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i),16777619)
  return (hash ^ (hash >>> 16)) & 127
}

const snapshot = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1'
  ? import.meta.glob('../search-snapshot/search.json', { eager: true, import:'default' })['../search-snapshot/search.json'] : null

const quick = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1' && typeof document !== 'undefined'
  ? import.meta.glob('../search-snapshot/quick.json', { eager:true, import:'default' })['../search-snapshot/quick.json'] : null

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
  return (matches.length ? matches : candidates).slice(0,limit)
    .map(([id,channel,nameZh,nameEn,detailUrl]) => ({id,channel,nameZh,nameEn,detailUrl}))
}

export const hasSearchSnapshot = Boolean(snapshot && typeof DecompressionStream === 'function')

async function records(url, signal) {
  const response = await fetch(url, { signal, priority: url.includes('/titles-') ? 'high' : 'low' })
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
  const sets = await Promise.all(source.packed.map(url => records(url)))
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
