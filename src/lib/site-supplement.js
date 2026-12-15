// Only the private build supplies these modules. A different origin release uses its own data.
const manifests = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../site-supplement/manifest.js', { eager: true }) : {}
const chunks = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob(['../site-supplement/*.js', '!../site-supplement/manifest.js']) : {}
const plan = manifests['../site-supplement/manifest.js']?.default

export function createSiteSupplement(config = plan, modules = chunks) {
  const ids = new Set(Object.keys(config?.shards ?? {}))
  const matches = release => !!config && release?.releaseId === config.releaseId
  const active = release => matches(release) && release.counts?.approvedEntries === config.original + ids.size
  const load = async key => {
    const importer = modules['../site-supplement/' + key + '.js']
    if (!importer) throw Error('Missing site supplement')
    return (await importer()).default
  }
  return {
    extend(release) {
      if (!matches(release) || release.counts.approvedEntries !== config.original) return release
      return { ...release, counts: { ...release.counts, approvedEntries: config.original + ids.size } }
    },
    has: (release, id) => active(release) && ids.has(id),
    includes: item => matches(item) && ids.has(item.entryId),
    async merge(release, source, key) {
      if (!active(release)) return source
      const extra = await load(key)
      if (!matches(source) || !matches(extra) || source.items.length !== config.original ||
          extra.items.length !== ids.size || extra.items.some(item => !ids.has(item.entryId) || !matches(item))) {
        throw Error('Inconsistent site supplement')
      }
      const items = source.items.concat(extra.items)
      if (new Set(items.map(row => row.entryId)).size !== items.length) throw Error('Repeated site ID')
      return { ...source, items, counts: { ...source.counts, approvedEntries: items.length } }
    },
    async page(release, key) {
      if (!active(release)) return null
      const data = await load(key)
      if (!matches(data) || data.counts.approvedEntries !== release.counts.approvedEntries) {
        throw Error('Stale site page')
      }
      return data
    },
    async record(release, id, key) {
      if (!active(release) || !ids.has(id)) return null
      const row = (await load(config.shards[id]))[id]
      if (!row || row.detail?.entryId !== id || !matches(row.detail)) throw Error('Invalid site detail')
      return row[key]
    },
    promote(items) {
      if (!matches(items[0]) || !config.featured?.length) return items
      const priority = new Set(config.featured)
      if (!items.some(row => priority.has(row.entryId))) return items
      const result = items.filter(row => !priority.has(row.entryId))
      result.splice(6, 0, ...items.filter(row => priority.has(row.entryId)))
      return result
    },
  }
}

export const siteSupplement = createSiteSupplement()
