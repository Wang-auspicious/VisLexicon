import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTitleLookup, titleKey, titleBucket, previewTitles, exactTitles, snapshotIndex, hasRankedPage, rankedPage } from '../src/lib/search-titles.js'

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

test('multi-part previews respect language, scope and result limit', () => {
  const rows = [
    ['a','skills','毛玻璃层级','Glass hierarchy'],
    ['b','components','相册','Carousel'],
    ['c','components','时间线','Timeline'],
  ]
  const query = '给作品集加一组毛玻璃轮播'
  assert.deepEqual(previewTitles(rows,query,'all',2).map(row => row[0]).sort(),['a','b'])
  assert.deepEqual(previewTitles(rows,query,'components',1),[rows[1]])
  assert.deepEqual(previewTitles(rows,query,'atlas',4),[])
  assert.deepEqual(previewTitles(rows,'zxyq999','all',8),[])
})

test('prepared title lookup keeps normalized exact variants and respects tab and limit',()=>{
  const lookup=createTitleLookup({'one':['横向走廊','Side Gallery'], 'two':['Side Gallery'], 'three':[]})
  assert.deepEqual(lookup('side   gallery','all',2).map(t=>t.id),['one','two'])
  assert.deepEqual(lookup('横向走廊','components',1).map(t=>t.nameEn),['Side Gallery'])
  assert.equal(lookup('Side Gallery','components',1).length,1)
  assert.deepEqual(lookup('Side Gallery','skills',2),[])
  assert.deepEqual(lookup('Gallery','all',2),[])
})
