import test from 'node:test'
import assert from 'node:assert/strict'
import charts from '../src/chart-desk/catalogue.js'
import slides from '../src/slide-lab/catalog.js'
import {currentIndex} from '../src/lib/edition-index.js'
import {loadResourceEntries} from '../src/lib/resource-data.js'
import {discoveryResourceId} from '../src/lib/discovery-resource-ids.js'
import {filterResources} from '../src/lib/creative-resources.js'
import {lexicalCandidates} from '../src/lib/component-discovery.js'

test('shelf and scoped search preserve each editorial style and combined terms', async () => {
  const ix = await currentIndex('science')
  const slideIndex = await currentIndex('ppt')
  for (const [query,style] of [['麦肯锡风格','report'],['华尔街日报风格','news'],['南华早报','field'],['Anthropic','journal'],['WSJ','news'],['South China Morning Post','field']]) {
    const wanted = charts.filter(c=>c.style===style)
    assert.ok(wanted.length)
    assert.deepEqual(filterResources(charts,{query}).map(c=>c.id), wanted.map(c=>c.id))
    assert.deepEqual(lexicalCandidates(query,ix.units,{limit:charts.length}).map(r=>r.unit.nameZh),wanted.map(c=>c.zh))
  }
  const query='麦肯锡风格的气泡图'
  const found=filterResources(charts,{query})
  assert.ok(found.length)
  assert.ok(found.every(c=>c.style==='report'&&c.kz.join().includes('气泡')))
  assert.deepEqual(lexicalCandidates(query,ix.units,{limit:100}).map(r=>r.unit.nameZh),found.map(c=>c.zh))
  assert.equal(lexicalCandidates('平滑导航',slideIndex.units)[0].unit.nameZh,slides.find(x=>x.lesson.base==='chapter').zh)
  assert.equal(filterResources(charts,{query:'免费 麦肯锡'}).length,0)
  assert.equal(filterResources(slides,{query:'可商用 单页'}).length,0)
})
test('a merged index retires old units once and leaves unrelated entries alone',async()=>{
  const original={themes:['components','science','ppt'],units:[{id:'unchanged',theme:'components'},{id:'old',theme:'science'},{id:'oldPpt',originScope:'ppt'},{id:'oldSkills',theme:'skills'},{id:'oldImage',channel:'skills'},{id:'outdated',theme:'graphics'}]}
  const fresh=await currentIndex('all','',original)
  const twice=await currentIndex('all','',fresh)
  const ids=ix=>ix.units.map(u=>u.id)
  const current = new Set(['unchanged'])
  for(const k of ['ppt','science','design','image','graphics']){
    const source=await loadResourceEntries(k)
    for(const item of source)current.add(discoveryResourceId(item,k))
  }
  assert.deepEqual(new Set(ids(fresh)),current)
  assert.equal(fresh.units.length,current.size)
  assert.equal(fresh.units[0].id,'unchanged')
  assert.deepEqual(ids(twice),ids(fresh))
  assert.equal(new Set(ids(fresh)).size,fresh.units.length)
})
test('single-page prompts retain image identity and alignment instructions',()=>{
  for(const card of slides.filter(x=>x.lesson.sheet)){
    const prompt=card.agentPromptZh
    assert.ok(!prompt.includes('undefined')&&!prompt.includes('NaN'),card.id)
    for(const n of card.lesson.sheet.nodes){
      if(n.right)assert.ok(prompt.includes('right 为右对齐'))
      if(n.src!=null)assert.ok(prompt.includes('src '+n.src+' = '))
      if(n.flipX)assert.ok(prompt.includes('先裁切照片'))
      if(n.paths)assert.ok(prompt.includes('归一化'))
    }
  }
})
