import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decorateComponentPage } from '../src/lib/component-order.js'

test('multiple supplemental sources preserve every ID across inserted and overflow pages', async () => {
  const { originComponentPage } = await import('../src/lib/component-order.js')
  const original = Array.from({length:116}, (_,i) => ({id:'old-'+i}))
  const get = page => ({indexVersion:'A',sources:[],types:[],allCount:116,total:116,
    pages:3,limit:48,page,units:original.slice((page-1)*48,page*48)})
  for (const count of [1,10,28,29,47,48,49,76,77,96,142]) {
    const added=Array.from({length:count},(_,i)=>({id:'added-'+i, source:{name:'Provider'}, codeResource:{sourceId:i<10?'a':'b'}}))
    const seen=[]
    const pages=Math.ceil((116+count)/48)
    for(let page=1;page<=pages;page++) {
      const query='page='+page
      const origin=originComponentPage(query,get(1),added)
      const group=decorateComponentPage(get(origin??1),query,get(1),added)
      assert.equal(group.page,page)
      assert.equal(group.pages,pages)
      assert.equal(group.units.length,Math.min(48,116+count-seen.length))
      seen.push(...group.units.map(row=>row.id))
    }
    assert.equal(new Set(seen).size,116+count)
    if(count>10) {
      const subset=decorateComponentPage(get(1),'source=b&page=1',get(1),added)
      assert.equal(subset.total,count-10)
      assert.ok(subset.units.every(r=>r.codeResource.sourceId==='b'))
    }
  }
})
