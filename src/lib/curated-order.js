// The release pins both sides of each swap. A mismatched catalogue keeps its native order.
const sources = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/sites.js', { eager: true }) : {}
const sites = sources['../curated-additions/sites.js']?.default

export function orderSitePage(page, name, plan = sites) {
  if (!plan || page.releaseId !== plan.releaseId) return page
  const { orders, cards } = plan
  if (page.sections) {
    const required = new Set()
    const sections = page.sections.map(section => {
      const first = section.first.map(id => orders[section.id]?.[id] ?? id)
      first.forEach(id => required.add(id))
      return { ...section, first }
    })
    const items = page.items.slice()
    for (const row of page.items) required.delete(row.entryId)
    for (const id of required) items.push(cards[id])
    return { ...page, sections, items }
  }
  const swaps = orders[name === 'all' ? name : orders[name]]
  if (!swaps) return page
  return { ...page, items: page.items.map(item => cards[swaps[item.entryId]] ?? item) }
}

export function orderSiteResults(sorted, plan = sites) {
  if (!plan || sorted.length === 0 || sorted[0].releaseId !== plan.releaseId) return sorted
  const byId = new Map(sorted.map(item => [item.entryId, item]))
  if (Object.keys(plan.orders.all ?? {}).some(id => !byId.has(id))) return sorted
  return sorted.map(item => byId.get(plan.orders.all?.[item.entryId]) ?? item)
}
