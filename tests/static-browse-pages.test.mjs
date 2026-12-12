import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createStaticDiscoveryApi } from '../src/lib/static-discovery-api.js'
import { writeComponentBrowse } from '../scripts/static-component-browse.mjs'
import { browseComponents } from '../server/discovery-browse.mjs'

test('component pages match the full catalogue and leave search data unloaded until filtering', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taste-pages-'))
  t.after(() => {
    for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir,file))
    fs.rmdirSync(dir)
  })
  const units = Array.from({length:111}, (_,i) => ({
    id:'item-'+i, kind:'website-component', themes:[], nameEn:'Card '+i, previewUrl:'/images/'+i+'.jpg',
    componentType:'card', sourceUrl:'https://example.org', tags:[], channel:'components',
  }))
  const index={units,scope:'curation',generatedAt:'test',themes:[],counts:{indexedInstances:units.length}}
  const browse=writeComponentBrowse(dir,index)
  assert.equal(browse.count,111)
  const calls=[]
  const api=createStaticDiscoveryApi({fetchImpl:async url=>{
    const name=path.basename(url)
    calls.push(name)
    if(name==='manifest.json') return Response.json({scopes:{curation:{file:'full.json',browse}}})
    if (name==='full.json') return Response.json(index)
    assert.match(name,/^browse-(page|catalog)\.[a-f0-9]+\.json$/)
    return new Response(fs.readFileSync(path.join(dir,name)))
  }})
  for (const [page,limit] of [[1,48],[2,33],[50,24],[1,8]]) {
    const response=await api('/api/discovery/browse?page='+page+'&limit='+limit)
    const result=await response.json()
    const reference=browseComponents(index,{page,limit})
    assert.equal(result.page,reference.page)
    assert.equal(result.allCount,reference.allCount)
    assert.deepEqual(result,JSON.parse(JSON.stringify(reference)))
    assert.deepEqual(result.types,reference.types)
    assert.deepEqual(result.sources,reference.sources)
  }
  assert.equal(calls.filter(name=>name.startsWith('browse-catalog')).length,1)
  assert.equal(calls.includes('full.json'),false)
  const filtered = await api('/api/discovery/browse?type=card&limit=8')
  assert.deepEqual(await filtered.json(),JSON.parse(JSON.stringify(browseComponents(index,{limit:8,type:'card'}))))
  assert.equal(calls.includes('full.json'),true)
  await assert.rejects(api('/api/discovery/browse',{signal:AbortSignal.abort()}),{name:'AbortError'})
})
