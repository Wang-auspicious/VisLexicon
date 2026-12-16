import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extendComponentSearch, matchExtraComponents } from '../src/lib/component-order.js'

const card = (id, type = 'html-control') => ({
  id, channel:'components', kind:'website-component', componentType:type, nameZh:'三维时钟', nameEn:'Clock',
  source:{name:'Collection'}, codeResource:{id,sourceId:'collection'}, tags:['数字'], previewUrl:'collection:'+id,
})
const added = [card('new-dial'), card('new-symbol','vector-symbol')]
const initial = {scope:'components', units:[card('original')], counts:{indexedInstances:1}, generatedAt:'base', themes:['html-control']}

test('components and global discovery share one edition and never duplicate a released component', () => {
  const scoped = extendComponentSearch(initial, added)
  const all = extendComponentSearch({...initial, scope:'all', themes:['components']},added)
  for (const result of [scoped,all]) {
    assert.deepEqual(result.units.map(x=>x.id), ['original','new-dial','new-symbol'])
    assert.equal(result.units[2].scope,result.scope)
    assert.equal(result.units[2].detailUrl,'#/components?component=new-symbol')
    assert.equal(result.units[2].previewUrl, 'collection:new-symbol')
    assert.equal(result.counts.indexedInstances,3)
    assert.equal(extendComponentSearch(result,added),result)
    assert.notEqual(result.generatedAt,initial.generatedAt)
  }
  assert.equal(scoped.units[2].theme,'vector-symbol')
  assert(scoped.themes.includes('vector-symbol'))
  assert.deepEqual(all.themes,['components'])
  assert.equal(all.units[1].theme,'components')
  assert.equal(initial.units.length,1)
})

test('other scopes are untouched, incompatible IDs fail and source filters are respected', () => {
  const site={...initial,scope:'curation'}
  assert.equal(extendComponentSearch(site,added),site)
  assert.equal(extendComponentSearch(initial,[]),initial)
  assert.throws(()=>extendComponentSearch(initial,[...added,...added]))
  assert.throws(()=>extendComponentSearch({...initial,units:[{id:'new-dial',kind:'curated-site'}]},added))
  assert.deepEqual(matchExtraComponents('new-symbol','collection','vector-symbol',added),[added[1]])
  assert.deepEqual(matchExtraComponents('三维时钟','collection','html-control',added),[added[0]])
  assert.equal(matchExtraComponents('clock','other','',added).length,0)
})
