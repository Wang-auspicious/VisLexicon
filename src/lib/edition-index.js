import { fnvDigest } from '../../server/fnv-digest.mjs'
import { discoveryResourceId, resourceSections as sections, currentScopes } from './discovery-resource-ids.js'
import { resourceHref } from './creative-resources.js'
import { describeResource } from './resource-search.js'

export { currentScopes } from './discovery-resource-ids.js'

async function readSection(category) {
  const { loadSearchableEntries } = await import('./resource-passages.js')
  return loadSearchableEntries(category)
}

function searchUnit(item, category, scope, channel) {
  const profile = describeResource(item)
  const theme = scope === 'all' ? channel : category
  const subtopics = channel === 'skills'
    ? (item.kz || []).slice(0, 1).map(tag => category + ':' + tag)
    : [profile.group, item.styleZh]
  const themes = scope === 'all' ? [channel] : subtopics.filter(Boolean)
  const tags = [profile.group, item.groupEn, item.styleZh, item.styleEn, profile.format,
    ...(item.kz || []), ...(item.kw || []), item.model].filter(t => t && t.length <= 36)
  const previewKind = category === 'science' ? 'vector-chart'
    : category === 'ppt' ? 'slide-layout'
      : item.preview ? 'image' : undefined
  const kind = category === 'image' ? 'image-prompt'
    : category === 'design' ? 'design-document' : 'creative-resource'
  return {
    id: discoveryResourceId(item, category), scope, channel, originScope: channel, theme, themes,
    kind, componentType: item.type, resourceType: item.resourceType || item.type, styleZh: item.styleZh,
    nameZh: item.zh, nameEn: item.en, descriptionZh: item.dz, descriptionEn: item.de,
    tags: [...new Set(tags)], detailUrl: resourceHref(item), previewKind, previewUrl: item.preview,
    offers: item.offers || [], exampleQueries: [item.zh], interaction: {}, profile,
  }
}

// Replace entire released channels, including tombstones and changed identifiers.
// No fetch of historical detail shards is required for these records.
export async function currentIndex(scope, theme = '', original = null, read = readSection) {
  const channels = scope === 'all' ? currentScopes : [scope]
  const parts = await Promise.all(channels.flatMap(channel => sections[channel].map(async category => {
    const items = await read(category)
    return items.map(item => searchUnit(item, category, scope, channel))
  })))
  const pages = parts.flat()
  const prior = original?.units?.filter(u => !currentScopes.includes(u.channel || u.originScope || u.theme)) || []
  const themes = [...new Set([...(original?.themes || []), ...pages.flatMap(u => [u.theme, ...u.themes])])].sort()
  if (theme && !themes.includes(theme)) throw Error('INVALID_THEME')
  const units = [...prior, ...pages].filter(u => !theme || u.theme === theme || u.themes?.includes(theme))
  const generatedAt = fnvDigest((original?.generatedAt || '') + JSON.stringify(pages))
  return {
    ...original, schemaVersion: 'scoped-discovery/1.0', generatedAt, scope, theme, themes, units,
    examples: original?.examples || pages.slice(0, 4).map(u => u.nameZh),
    counts: { reviewedCaptures: 0, ...original?.counts, indexedInstances: units.length },
  }
}
