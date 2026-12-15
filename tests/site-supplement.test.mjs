import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSiteSupplement } from '../src/lib/site-supplement.js'

const release = { releaseId: 'base', counts: { approvedEntries: 1 } }
const config = { releaseId: 'base', original: 1, shards: { second: 'detail' } }
const first = { releaseId: 'base', entryId: 'first' }
const second = { releaseId: 'base', entryId: 'second' }
const base = { ...release, items: [first] }
const modules = {
  '../site-supplement/entries.js': async () => ({ default: { releaseId: 'base', items: [second] } }),
  '../site-supplement/detail.js': async () => ({ default: { second: { detail: second } } }),
}
test('extends only the pinned base release, without mutating the source', async () => {
  const app = createSiteSupplement(config, modules)
  const current = app.extend(release)
  assert.equal(app.extend(current), current)
  assert.equal(release.counts.approvedEntries, 1)
  assert.equal(current.counts.approvedEntries, 2)
  assert.deepEqual((await app.merge(current, base, 'entries')).items, [first, second])
  assert.equal(await app.record(current, 'second', 'detail'), second)
  const changed = { ...release, releaseId: 'next' }
  assert.equal(app.extend(changed), changed)
  assert.equal(await app.page(changed, 'home'), null)
  assert.equal(await app.record(changed, 'second', 'detail'), null)
})
test('rejects collisions, missing pages and an inconsistent base count', async () => {
  const app = createSiteSupplement(config, modules)
  const current = app.extend(release)
  await assert.rejects(app.merge(current, { ...base, items: [second] }, 'entries'), /Repeated/)
  await assert.rejects(app.merge(current, { ...base, items: [] }, 'entries'), /Inconsistent/)
  await assert.rejects(app.page(current, 'missing'), /Missing/)
})
