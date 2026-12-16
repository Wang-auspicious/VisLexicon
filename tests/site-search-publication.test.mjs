import test from 'node:test'
import assert from 'node:assert/strict'
import { extendSiteSearch, exactSites } from '../src/lib/site-search-publication.js'

const site = id => ({id:'site--'+id,entryId:id,scope:'curation',theme:'service',kind:'curated-site',
  previewUrl:'/assets/'+id+'.webp',sourceUrl:'https://example.org/'+id,offers:[]})
const base={scope:'curation',units:[site('one')],themes:['service'],counts:{indexedInstances:1}}
const publication={baseIds:['site--one'],revision:'approved',units:[site('two')]}

test('published site delta only applies to the pinned set, once',()=>{
  const changed=extendSiteSearch(base,publication)
  assert.deepEqual(changed.units.map(u=>u.entryId),['one','two'])
  assert.equal(changed.counts.indexedInstances,2)
  assert.equal(extendSiteSearch(changed,publication),changed)
  const other={...base,units:[site('unrelated')]}
  assert.equal(extendSiteSearch(other,publication),other)
  assert.equal(extendSiteSearch(base,undefined),base)
  assert.throws(()=>extendSiteSearch(base,{...publication,units:[site('one')]}))
  assert.throws(()=>extendSiteSearch(base,{...publication,units:[site('two'),site('two')]}))
  assert.equal(base.units.length,1)
})

test('mixed search keeps other channels and projects restored sites into curation',()=>{
  const one=site('one')
  const other={id:'button',kind:'website-component',scope:'all'}
  const mix=extendSiteSearch({scope:'all',units:[one,other]},publication)
  assert.equal(mix.units[1],other)
  const last=mix.units.at(-1)
  assert.equal(last.scope,'all')
  assert.equal(last.channel,'curation')
  assert.deepEqual(last.themes,['curation'])
  assert.deepEqual(last.offers,[])
  assert.equal(last.previewUrl,'/assets/two.webp')
  assert.equal(publication.units[0].scope,'curation')
})
test('a complete site URL resolves just that entry in the selected catalogue',()=>{
  const one={...site('one'),nameZh:'Control Panel'}
  const two={...site('two'),nameZh:'Control Panel'}
  const list=[one,two,{id:'preview',kind:'website-component',nameZh:one.nameZh}]
  assert.deepEqual(exactSites(list,'control panel'),[one,two])
  assert.deepEqual(exactSites(list,'example.org/one/'),[one])
  assert.deepEqual(exactSites(list,two.id),[two])
  assert.deepEqual(exactSites([two],one.sourceUrl),[])
  assert.deepEqual(exactSites(list,'free control panel'),[])
})

test('a generic top-level route never intercepts a search across multiple sections',()=>{
  const row={...site('alpha-docs'),nameZh:'Alpha',sourceUrl:'https://example.org/docs'}
  assert.deepEqual(exactSites([row],row.entryId),[row])
  assert.deepEqual(exactSites([row],'docs'),[])
  assert.deepEqual(exactSites([row],'example.org/docs'),[row])
  assert.deepEqual(exactSites([row],'Alpha docs'),[row])
})
