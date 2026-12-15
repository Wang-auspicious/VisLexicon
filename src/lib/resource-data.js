import { mergeResourceKits, RESOURCE_KITS } from './resource-kits.js'
import { hasHan, topicEnglish } from './localized-content.js'

const additions = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/{documents,prompts}.js') : {}

async function withAdditions(original, name) {
  const [archive, extra] = await Promise.all([original, additions['../curated-additions/' + name + '.js']?.()])
  if (!extra) return archive
  const ids = new Set(extra.default.map(item => item.id))
  const prefix = extra.default.map(item => ({ ...item, collectionAddition: true }))
  return { default: [...prefix, ...archive.default.filter(item => !ids.has(item.id))] }
}

const loaders = {
  science: () => import('../data/resource-studies.json'),
  ppt: () => import('../data/presentation-resources.json'),
  graphics: () => import('../data/graphics-effects.json'),
  design: () => withAdditions(import('../data/design-documents.json'), 'documents'),
  image: () => withAdditions(import('../data/image-prompts.json'), 'prompts'),
}
const promises = new Map()
export function loadResourceEntries(category) {
  if (!promises.has(category)) promises.set(category, loaders[category]().then(({ default: entries }) => {
    if (category === 'graphics') return entries.map(item => ({ ...item,
      zh: item.titleZh, en: item.titleEn, dz: item.descriptionZh, de: item.descriptionEn || item.titleEn,
      kz: [...new Set([item.topicZh, ...item.tags])], kw: [...new Set([item.topicEn, ...(item.tagsEn || [])])],
      practice: { caption: { zh: item.titleZh, en: item.titleEn } },
    }))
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
