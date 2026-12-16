import { librarySections,rankResources } from './resource-search.js'
import { matchesRequirements, queryRequirements } from './discovery-scopes.js'

/* These resources are independent content units, separate from published Site Entries. */
export const RESOURCE_SECTIONS = {
  design: {
    channel: 'skills', path: '#/skills/design', code: '01 / DESIGN',
    titleZh: 'DESIGN.md 设计规范', titleEn: 'DESIGN.md & design skills',
    descriptionZh: '把配色、字体、布局与交互规则交给 Agent，让设计有据可循。',
    descriptionEn: 'Give agents a shared reference for color, typography, layout, and interaction.',
    output: 'DESIGN.md / SKILL.md',
  },
  image: {
    channel: 'skills', path: '#/skills/image', code: '02 / IMAGE',
    titleZh: '生图 Prompt', titleEn: 'Image prompts',
    descriptionZh: '从具体画面出发，找构图、材质、光线与风格的提示词参考。',
    descriptionEn: 'Find prompts for composition, materials, lighting, and visual style.',
    output: 'PROMPT / IMAGE',
  },
  ppt: {
    channel: 'ppt', path: '#/ppt', code: '03 / PRESENTATION',
    titleZh: 'PPT 资源', titleEn: 'Presentation resources',
    descriptionZh: '单页构图、版式骨架与平滑动效，附可编辑小样。',
    descriptionEn: 'Layouts, structure and transitions with editable samples.',
    output: 'PPTX',
  },
  science: {
    channel: 'science', path: '#/science', code: '04 / CHARTS',
    titleZh: '图表', titleEn: 'Charts',
    descriptionZh: '按数据关系挑图，复制可执行的绘图指令。每张图都能下载可编辑的 PPT、矢量图、数据和脚本。',
    descriptionEn: 'Browse charts by relationship and download editable slides, SVG, data, or code.',
    output: 'SVG / PNG / PPTX',
  },
  graphics: {
    channel: 'graphics', path: '#/graphics', code: '05 / IMAGE PROCESSING',
    titleZh: '图像处理', titleEn: 'Image processing',
    descriptionZh: '按想要的图片效果查找示范，复制提示词到具备图像编辑能力的 AI。',
    descriptionEn: 'Find an image effect and copy its prompt into an AI with image editing capability.',
    output: '编辑后的图片',
  },
}

export function resourceSection(channel, type) {
  return channel === 'skills' ? (type === 'image' ? 'image' : 'design') : channel
}

export function buildResourceSearchText(resource) {
  const section = RESOURCE_SECTIONS[resource.category]
  return [
    resource.title, resource.titleZh, resource.titleEn, resource.zh, resource.en,
    resource.searchHints, resource.repo, resource.sourceName, resource.model, resource.modelFamily,
    resource.document?.repository, resource.document?.fileName,
    resource.descriptionZh ?? resource.dz, resource.descriptionEn ?? resource.de,
    resource.principle ?? resource.pz, section?.titleZh, section?.titleEn,
    resource.execution?.runtime, resource.execution?.filename, resource.outputFormat,
    ...(resource.inputs || []), ...(resource.outputs || []), ...(resource.inputsEn || []), ...(resource.outputsEn || []),
    ...(resource.tags || []), ...(resource.kz || []), ...(resource.kw || []),
  ].filter(Boolean).join(' ').normalize('NFKC').toLowerCase()
}

export function filterResources(resources, { category, kind = 'all', query = '' } = {}) {
  const members = category || kind !== 'all'
    ? resources.filter(item => (!category || item.category === category) && (kind === 'all' || item.type === kind))
    : resources
  if (!String(query || '').trim()) return members
  const library = members.filter(item => librarySections.includes(item.category) &&
    ['chart', 'presentation-resource', 'image-effect', 'prompt', 'markdown'].includes(item.type))
  const matches = rankResources(library.length === members.length ? members : library, query).map(hit => hit.unit)
  if (library.length === members.length) return matches
  const normalized = String(query).normalize('NFKC').toLowerCase()
  const hasRequirements = Object.values(queryRequirements(query)).some(Boolean)
  const lexical = hasRequirements ? normalized.replace(/免费|不花钱|不收费|零成本|可商用|商业使用|商用|开源|源代码|源码|能改代码|\bfree\b|no[- ]cost|open[- ]source|source[- ]?code|commercial(?:\s+use)?/giu, ' ') : normalized
  const words = lexical.trim().split(/\s+/).filter(Boolean)
  const found = new Set(library)
  return matches.concat(members.filter(resource => {
    if (found.has(resource) || !matchesRequirements(query, resource)) return false
    const text = resource._searchText || buildResourceSearchText(resource)
    return words.every(word => text.includes(word))
  }))
}

export function resourceHref(resource) {
  if (resource.type === 'resource-kit') return `${RESOURCE_SECTIONS[resource.category].path}?id=${encodeURIComponent(resource.id)}`
  if (resource.type === 'prompt') return `#/skills/image?id=${encodeURIComponent(resource.id)}`
  if (['chart', 'practice', 'markdown', 'presentation-resource', 'recipe', 'tool', 'file-api', 'image-effect'].includes(resource.type)) return resource.category === 'atlas'
    ? `#/atlas?stageId=${resource.atlasCategory}&termId=${resource.id}`
    : `${RESOURCE_SECTIONS[resource.category].path}?id=${encodeURIComponent(resource.id)}`
  return `${RESOURCE_SECTIONS[resource.category].path}?q=${encodeURIComponent(resource.title)}`
}
