import { snapshotIndex } from './search-titles.js'
import { extendComponentSearch } from './component-order.js'
import { withPublishedSites } from './site-search-publication.js'
import {currentIndex,currentScopes} from './edition-index.js'
import { guardLegacyScreenshot } from './component-preview-state.js'
// Production builds have no Node server. This answers /api/discovery/* in the
// browser by running the same handler as the local middleware over the static
// files from scripts/build-static-search.mjs. Only AI ranking leaves the page:
// it goes to the Cloudflare function at /api/rank, which holds the model key.
import { createDiscoveryHandler, createIndexContexts } from '../../server/discovery-handler.mjs'
import { STATIC_SEARCH_BASE, unitFileName } from './static-search-paths.js'

// Fields compactCandidate (server/jev-rank-core.mjs) reads; the rank function
// rebuilds and truncates the prompt itself, so nothing else needs to travel.
const RANK_FIELDS = ['id', 'kind', 'componentType', 'nameZh', 'nameEn', 'prompt', 'descriptionZh', 'tags', 'tagFacets', 'offers', 'visual', 'interaction', 'unknowns']

export function createStaticDiscoveryApi({ fetchImpl = globalThis.fetch.bind(globalThis), base = STATIC_SEARCH_BASE, rankUrl = '/api/rank' } = {}) {
  const json = async (url, options) => {
    try {
      const response = await fetchImpl(url, options)
      if (response.ok) return await response.json()
    } catch (error) {
      if (error.name === 'AbortError') throw error
    }
    throw new Error('INDEX_UNAVAILABLE')
  }
  let manifest = null
  let catalog
  const getManifest = () => manifest ??= json(`${base}/manifest.json`).catch(error => { manifest = null; throw error })
  const slimIds = new Set()
  const loader = async (scope) => {
    if (currentScopes.includes(scope)) return currentIndex(scope)
    const entry = (await getManifest()).scopes?.[scope]
    if (!entry) throw new Error('INVALID_SCOPE')
    const cached = await snapshotIndex(scope, entry).catch(() => null)
    const index = cached ?? await json(`${base}/${entry.file}`)
    // Large scopes are split into parts (Pages caps files at 25 MiB); fetched in parallel.
    if (index.unitParts) index.units = (await Promise.all(index.unitParts.map((file) => json(`${base}/${file}`)))).flatMap((part) => part.units)
    index.units = index.units.map(guardLegacyScreenshot)
    if (index.slimUnits) for (const unit of index.units) {
      slimIds.add(unit.id)
      if (!unit.channel && scope === 'all') unit.channel = unit.theme
      if (!unit.channel && scope === 'components') unit.channel = scope
    }
    const extended = extendComponentSearch(await withPublishedSites(index))
    return scope === 'all' ? currentIndex(scope, '', extended) : extended
  }
  const cards = new Map()
  // A missing detail shard must not erase other hits. Use the projected
  // card for this request only and retry the detail on the next search.
  const requestCard = (id, url) => {
    if (!cards.has(id)) {
      const signal = globalThis.AbortSignal?.timeout?.(1800)
      const pending = json(url, { signal }).then(full => {
        if (full?.id !== id) throw new Error('CARD_ID_MISMATCH')
        return full
      }).catch(() => {
        cards.delete(id)
        return null
      })
      cards.set(id, pending)
    }
    return cards.get(id)
  }
  const hydrate = (list) => Promise.all(list.map(async (card) => {
    if (!slimIds.has(card.id) || currentScopes.includes(card.channel)) return card
    const cardsBase = (await manifest).cardsBase || `${base}/u`
    const detail = await requestCard(card.id, cardsBase + '/' + unitFileName(card.id))
    if (!detail) return card
    const full = guardLegacyScreenshot(detail)
    return { ...full, ...(card.channel ? { channel: card.channel } : {}), ...(card.matchStatus ? { matchStatus: card.matchStatus } : {}) }
  }))
  const ranker = async (query, candidates, { signal } = {}) => {
    const response = await fetchImpl(rankUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({ query, candidates: candidates.map(({ unit }) => Object.fromEntries(RANK_FIELDS.filter((key) => unit[key] !== undefined).map((key) => [key, unit[key]]))) }),
    })
    const data = await response.json().catch(() => ({}))
    // Any upstream failure (bad key, model down) reads as RANK_*, so the handler
    // keeps the first-pass results instead of failing the search.
    if (!response.ok) throw new Error(/^RANK_/.test(data.error) ? data.error : 'RANK_UNAVAILABLE')
    return data
  }
  const getIndex = createIndexContexts(loader)
  const handle = createDiscoveryHandler({ getIndex, ranker: rankUrl ? ranker : null, hydrate, statusReader: async () => ({ mode: 'static', rankUrl }) })

  async function browsePage(params, signal) {
    if (params.get('source') || params.get('type') || params.get('q')) return null
    const requested = Number(params.get('page') || 1)
    const limit = Number(params.get('limit') || 24)
    if (!Number.isSafeInteger(requested) || requested < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 48) return null
    const entry = (await getManifest()).scopes?.curation?.browse
    if (!entry) return null
    catalog ??= json(`${base}/${entry.file}`).catch(error => { catalog = null; throw error })
    const { size, files, ...info } = await catalog
    signal?.throwIfAborted()
    const pages = Math.max(1, Math.ceil(info.allCount / limit))
    const page = Math.min(requested, pages)
    const start = (page - 1) * limit
    const chunks = files.slice(Math.floor(start / size), Math.ceil((start + limit) / size))
    const data = await Promise.all(chunks.map(file => json(`${base}/${file}`)))
    signal?.throwIfAborted()
    const units = data.flat().slice(start % size, start % size + limit).map(guardLegacyScreenshot)
    if (info.allCount !== entry.count || units.length !== Math.min(limit, info.allCount - start)) throw Error('INDEX_UNAVAILABLE')
    return Response.json({ ...info, page, pages, limit, total: info.allCount, units })
  }

  async function staticFetch(input, init = {}) {
    const request = input instanceof Request ? input : null
    const url = new URL(request ? request.url : String(input), globalThis.location?.origin || 'http://localhost')
    const signal = init.signal || request?.signal
    const method = (init.method || request?.method || 'GET').toUpperCase()
    if (method === 'GET' && url.pathname === '/api/discovery/browse') {
      signal?.throwIfAborted()
      try {
        const page = await browsePage(url.searchParams, signal)
        if (page) return page
      } catch {
        signal?.throwIfAborted()
        // During a rolling deploy an older index may be the only complete source.
      }
    }
    const body = init.body !== undefined ? String(init.body) : request && method !== 'GET' ? await request.text() : ''
    const headers = new Headers(init.headers || request?.headers)
    const result = await handle({ method, pathname: url.pathname, params: url.searchParams, body, contentType: headers.get('content-type') || '', signal, closed: () => Boolean(signal?.aborted) })
    if (!result) throw new DOMException('The operation was aborted.', 'AbortError')
    return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
  }
  // Start downloading the component index before the first query is typed.
  staticFetch.warm = () => getIndex('curation').catch(() => {})
  return staticFetch
}

// Route only /api/discovery/* through the static handler; everything else,
// including /api/rank and /api/submit, still goes to the network.
export function installStaticDiscoveryApi() {
  const network = globalThis.fetch.bind(globalThis)
  const local = createStaticDiscoveryApi({ fetchImpl: network })
  // The component index is the largest download: fetch it once someone reaches for search.
  const warm = (event) => {
    if (!event.target?.matches?.('input[type=search], [role=combobox], [role=searchbox]')) return
    globalThis.document.removeEventListener('focusin', warm)
    local.warm()
  }
  globalThis.document?.addEventListener('focusin', warm)
  globalThis.fetch = (input, init) => {
    const raw = input instanceof Request ? input.url : String(input)
    const pathname = new URL(raw, globalThis.location.origin).pathname
    return pathname.startsWith('/api/discovery/') ? local(input, init) : network(input, init)
  }
}
