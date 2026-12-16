import { mergeResourceKits, RESOURCE_KITS } from './resource-kits.js'
import { hasHan, topicEnglish } from './localized-content.js'

const additions = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/{documents,prompts}.js') : {}

async function withAdditions(original, name) {
  const [archive, extra] = await Promise.all([original, additions['../curated-additions/' + name + '.js']?.()])
  if (!extra) return archive
  return { default: applyResourceChanges(archive.default, extra.default, extra.withdrawn) }
}

export function applyResourceChanges(archive, additions, withdrawn = []) {
  const seen = new Set(withdrawn)
  const rows = []
  for (const item of additions) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    rows.push({ ...item, collectionAddition: true })
  }
  return rows.concat(archive.filter(item => !seen.has(item.id)))
}

const loaders = {
  science: () => import('../chart-desk/catalogue.js'),
  ppt: () => import('../slide-lab/catalog.js'),
  graphics: async () => {
    const [archive, studio] = await Promise.all([import('../data/graphics-effects.json', {with:{type:'json'}}), import('../process/catalog.js')])
    return { default: studio.withStudio(archive.default) }
  },
  design: () => withAdditions(import('../data/design-documents.json', {with:{type:'json'}}), 'documents'),
  image: () => withAdditions(import('../data/image-prompts.json', {with:{type:'json'}}), 'prompts'),
}
const promises = new Map()
export function loadResourceEntries(category) {
  if (!promises.has(category)) promises.set(category, loaders[category]().then(({ default: entries }) => {
    if (category === 'graphics') return entries.map(item => ({ ...item,
      zh: item.titleZh, en: item.titleEn, dz: item.descriptionZh, de: item.descriptionEn || item.titleEn,
      kz: [...new Set([item.topicZh, ...item.tags])], kw: [...new Set([item.topicEn, ...(item.tagsEn || [])])],
      practice: { caption: { zh: item.titleZh, en: item.titleEn } },
    }))
    if (category === 'ppt' || category === 'science') return entries
    if (category !== 'image') return mergeResourceKits(entries, RESOURCE_KITS.filter(item => item.category === category))
    return entries.map(item => ({ ...item, zh: item.titleZh, en: item.titleEn, dz: item.descriptionZh, de: item.descriptionEn || item.titleEn,
      kz: [...new Set([item.topicZh, ...item.tags])], kw: [...new Set([topicEnglish(item.topicZh), ...(item.tagsEn || item.tags.filter(tag => !hasHan(tag)))])],
      practice: { caption: { zh: item.titleZh, en: item.titleEn } } }))
  }))
  return promises.get(category)
}

export function resourceTopics(items) {
  const seen = new Map()
  for (const item of items) (item.kz || []).forEach((zh, index) => {
    if (!seen.has(zh)) seen.set(zh, { zh, en: item.kw?.[index] || 'Other', n: 0 })
    seen.get(zh).n++
  })
  return [...seen.values()].sort((a, b) => b.n - a.n)
}
