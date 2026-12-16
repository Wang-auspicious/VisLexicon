import { test } from 'node:test'
import assert from 'node:assert/strict'
import { titleKey, titleBucket, exactTitles, snapshotIndex, hasRankedPage, rankedPage } from '../src/lib/search-titles.js'

test('folded names share one shard without turning a bucket collision into equality', () => {
  const keys = ['ＡＩ   Hero', 'ai hero', ' AI Hero '].map(titleKey)
  assert.equal(new Set(keys).size, 1)
  assert.equal(new Set(keys.map(titleBucket)).size, 1)
  assert.equal(titleKey('  毛玻璃 '), '毛玻璃')
  const buckets = Array.from({length:500}, (_,i) => titleBucket('标题'+i))
  assert.ok(buckets.every(id => id >= 0 && id < 128))
  assert.ok(new Set(buckets).size < buckets.length)
})

test('builds without a published snapshot defer to normal search', async () => {
  assert.equal(hasRankedPage('毛玻璃'),false)
  assert.equal(await rankedPage('毛玻璃'),null)
  assert.deepEqual(await exactTitles('毛玻璃','all',6), [])
  assert.equal(await snapshotIndex('all',{file:'different.json'}),null)
})
