import { fnvDigest } from '../../server/fnv-digest.mjs'

const editions = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../site-supplement/discovery.json', { import:'default' }) : {}

// Delta rows contain their own previews and detail links. They do not have
// files in the older compact index's card directory.
export function extendSiteSearch(index, publication) {
  const {scope} = index
  if (!publication || (scope !== 'curation' && scope !== 'all')) return index
  const { baseIds, units, revision } = publication
  const oldSites = index.units.filter(u => u.kind === 'curated-site')
  if (oldSites.length !== baseIds.length) return index
  const ids = new Set(oldSites.map(u => u.id))
  if (ids.size !== baseIds.length || !baseIds.every(id => ids.has(id))) return index
  const used = new Set(index.units.map(u => u.id))
  const more = units.map(row => {
    if (row.id !== 'site--' + row.entryId || row.kind !== 'curated-site' ||
        row.scope !== 'curation' || !row.previewUrl || !row.sourceUrl || used.has(row.id)) {
      throw new Error('Inconsistent site publication')
    }
    used.add(row.id)
    return scope === 'all' ? {
      ...row, scope, originScope:'curation', channel:'curation', theme:'curation', themes:['curation'],
    } : row
  })
  const merged = index.units.concat(more)
  return { ...index, units:merged,
    themes:[...new Set([...(index.themes || []), ...more.map(row=>row.theme)])].sort(),
    generatedAt:fnvDigest([index.generatedAt,revision].join('/')),
    counts:{...index.counts, indexedInstances:merged.length},
  }
}

export async function withPublishedSites(index) {
  if (index.scope !== 'curation' && index.scope !== 'all') return index
  const publication = await editions['../site-supplement/discovery.json']?.()
  return extendSiteSearch(index, publication)
}
// A gallery can have hundreds of entries with the same display name. Index
// the item path, not just the gallery name, without merging distinct URLs.
export function sitePathAliases(address, name) {
  if (!address) return []
  try {
    const { pathname } = new URL(address)
    const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
    const last = parts.at(-1)
    if (!last || !/[\p{L}\p{N}]/u.test(last)) return []
    const label = last.replace(/[-_]+/gu, ' ')
    const qualified = [name + ' ' + last, name + ' ' + label]
    if (parts.length > 1) qualified.push(parts.join('/'))
    if (last.length >= 4 && !/^(?:docs?|blog|home|index(?:\.html?)?|start|intro|guide|examples?|templates?|gallery|projects?|resources?|components?|design|icons?|login|pricing|overview|api|help|about)$/iu.test(last)) {
      qualified.push(last, label)
    }
    return [...new Set(qualified)]
  } catch { return [] }
}

// Handle direct navigation before splitting names into concepts. A company
// name may contain a word like "input" without being an input component.
const siteDirectories = new WeakMap()
const siteKey = value => String(value ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ')
const urlKey = value => value.replace(/^https?:\/\//iu, '').replace(/\/$/u, '')
export function exactSites(units, query) {
  const key = siteKey(query)
  if (!key) return []
  let entries = siteDirectories.get(units)
  if (!entries) {
    entries = new Map()
    for (const u of units) {
      const publicSite = u.kind === 'curated-site'
      if (!publicSite && !(u.url && u.name && !u.kind)) continue
      const address = u.sourceUrl || u.url
      const keys = new Set([...sitePathAliases(address, u.nameZh || u.name), u.id, u.entryId || u.id.replace(/^site--/, ''), u.nameZh, u.nameEn, u.name,
        address, address && urlKey(address)].filter(Boolean).map(siteKey))
      for (const value of keys) {
        if (!entries.has(value)) entries.set(value, [])
        entries.get(value).push(u)
      }
    }
    siteDirectories.set(units, entries)
  }
  const direct = entries.get(key) || entries.get(urlKey(key)) || []
  if (direct.length < 2) return direct
  const priority = u => Number(u.id === query || u.entryId === query || (u.sourceUrl || u.url) === query)
  return [...direct].sort((a,b)=>priority(b) - priority(a))
}
