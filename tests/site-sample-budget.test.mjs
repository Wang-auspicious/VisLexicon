import test from 'node:test'
import assert from 'node:assert/strict'
import { assertSiteSample } from '../scripts/site-sample-budget.mjs'

const index = { releaseId: 'sample-test', items: [{ entryId: 'site-a' }] }
const release = { releaseId: 'sample-test', buildMode: 'sample', counts: { approvedEntries: 1 } }
test('the public sample rejects a production manifest and additional unverified rows', () => {
  assert.doesNotThrow(() => assertSiteSample(index, release))
  assert.throws(() => assertSiteSample(index, { ...release, buildMode: 'production' }))
  assert.throws(() => assertSiteSample({ ...index, items: [...index.items, ...index.items] }, release))
  assert.throws(() => assertSiteSample({ ...index, releaseId: 'different' }, release))
  assert.throws(() => assertSiteSample(index, { ...release, counts: { approvedEntries: 2 } }))
  const items = Array.from({ length: 7 }, (_, i) => ({ entryId: String(i) }))
  assert.throws(() => assertSiteSample({ ...index, items }, { ...release, counts: { approvedEntries: 7 } }))
})
