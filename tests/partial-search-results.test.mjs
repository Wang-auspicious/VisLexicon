import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createStaticDiscoveryApi } from '../src/lib/static-discovery-api.js'

import { DISCOVERY_SCOPES } from '../src/lib/discovery-scopes.js'

const scope = DISCOVERY_SCOPES.components ? 'components' : 'curation'
const units = ['first', 'second'].map((id, index) => ({
  id, kind: 'website-component', scope, theme: 'input', channel:'components',
  componentType: 'input', nameEn: 'Calendar ' + id, nameZh: '日历' + index, tags: ['Calendar'],
  source: { name: 'Sample' }, detailUrl: '#/components?component=' + id,
}))
const index = { scope, slimUnits:true, units, counts:{ indexedInstances:2 }, generatedAt:'sample', themes:['input'] }
const search = api => api('/api/discovery/search', {
  method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({ query:'Calendar', scope, theme:'', limit:6 }),
})
const headers = { scopes: { [scope]: { file:'part.json' } } }

test('a missing card preserves the result and retries only that card on the next query', async () => {
  let failures = 0, loaded = 0
  const api = createStaticDiscoveryApi({ base:'/example', rankUrl:null, fetchImpl: async url => {
    if (url === '/example/manifest.json') return Response.json(headers)
    if (url === '/example/part.json') return Response.json(index)
    if (url.endsWith('/first.json')) {
      if (failures++ === 0) throw new TypeError('offline')
      return Response.json({ ...units[0], descriptionZh:'可选择月份' })
    }
    if (url.endsWith('/second.json')) {
      loaded++
      return Response.json({ ...units[1], descriptionZh:'可选择年份' })
    }
    throw Error('unexpected file')
  }})
  const first = await search(api)
  assert.equal(first.status, 200)
  const cards = (await first.json()).units
  assert.equal(cards.length, 2)
  assert.equal(cards.find(row => row.id === 'first').detailUrl, units[0].detailUrl)
  assert.equal(cards.find(row => row.id === 'second').descriptionZh, '可选择年份')
  const again = (await (await search(api)).json()).units
  assert.deepEqual(again.map(row => row.id), cards.map(row => row.id))
  assert.equal(again.find(row => row.id === 'first').descriptionZh,'可选择月份')
  assert.deepEqual([failures, loaded], [2, 1])
})

test('a missing manifest remains a reported index error', async () => {
  const api = createStaticDiscoveryApi({ rankUrl:null, fetchImpl:async () => new Response('',{status:404}) })
  const response = await search(api)
  assert.equal(response.status, 503)
  assert.equal((await response.json()).error, 'INDEX_UNAVAILABLE')
})
