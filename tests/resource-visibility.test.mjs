import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyResourceChanges } from '../src/lib/resource-data.js'

test('withdrawals apply to both featured and archived prompts without losing other items', () => {
  const base = [{id:'keep'}, {id:'retired'}, {id:'updated', title:'old'}]
  const featured = [{id:'updated', title:'new'}, {id:'retired'}, {id:'added'}, {id:'added'}]
  const merged = applyResourceChanges(base, featured, ['retired'])
  assert.deepEqual(merged.map(row => row.id), ['updated', 'added', 'keep'])
  assert.equal(merged[0].title, 'new')
  assert.equal(base[2].title, 'old')
  assert.deepEqual(applyResourceChanges(merged, featured, ['retired']), merged)
})
