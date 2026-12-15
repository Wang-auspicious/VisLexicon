import test from 'node:test'
import assert from 'node:assert/strict'
import cards,{brief,pagesFor} from '../src/slide-lab/catalog.js'
import {toPptx} from '../src/slide-lab/package.js'
import {filterResources, resourceHref} from '../src/lib/creative-resources.js'
import {parseRoute} from '../src/router.js'
import {matchesResourceTopic, USABLE_RESOURCE_TOPICS} from '../src/lib/usable-resource-topics.js'

test('slide detail pages have stable shapes, distinct frames and readable prompts',()=>{
 const names=new Set(),motion=new Set()
 for(const card of cards){
  assert.equal(parseRoute(resourceHref(card)).query.id,card.id)
  assert(!/[()（）]/.test(card.zh))
  names.add(card.zh)
  const topics=USABLE_RESOURCE_TOPICS.ppt.filter(t=>matchesResourceTopic(card,t.zh,'ppt'))
  assert.deepEqual(topics.map(t=>t.zh),[card.groupZh])
  const pages=pagesFor(card)
  assert.equal(new Set(pages.map(page=>JSON.stringify(page.nodes))).size,card.lesson.sheet?1:3,card.id)
  motion.add(JSON.stringify(pages.map(p=>p.nodes.map(o=>[o.x,o.y,o.w,o.h,o.text,o.kind,o.src,o.crop,o.fill,o.points]))))
  for(const {nodes}of pages){
   const ids=nodes.map(o=>o.id)
   assert.deepEqual(ids,pages[0].nodes.map(o=>o.id))
   assert.equal(new Set(ids).size,ids.length)
   for(const {x,y,w,h}of nodes)assert(w>0&&h>0&&Number.isFinite(x+y+w+h))
  }
  if(card.lesson.sheet){
    assert.doesNotMatch(brief(card,false),/切换 → 平滑|每次 \d+ 毫秒|单击换页/u)
    assert(brief(card,false).includes(card.lesson.tip))
    assert.equal(pages.length,1)
  }else{
    assert(brief(card,false,1200).includes('1200 毫秒'))
    assert(brief(card,true).includes('Slide 3'))
  }
 }
 assert.equal(motion.size,cards.length)
 assert.equal(names.size,cards.length)
})
test('navigation uses an editable marker and two object morphs',async()=>{
 const first=cards.find(r=>r.id==='slide-chapter')
 assert.equal(first.id,'slide-chapter')
 const pages=pagesFor(first)
 assert.deepEqual(pages.map(p=>p.nodes.find(n=>n.id==='active').x),[45,335,625])
 const file=await toPptx(pages,2000)
 const xml=await file.text()
 assert.equal(xml.split('<p159:morph option="byObject"').length-1,2)
 assert.equal(xml.split('name="!!active"').length-1,3)
 assert.equal(filterResources(cards,{query:'局部放大'}).length,cards.filter(r=>r.groupZh==='局部放大').length)
})
test('the still layout exports only editable final shapes',async()=>{
 const first=cards.find(r=>r.lesson.sheet&&!r.lesson.sheet.nodes.some(n=>n.src!=null))
 const xml=await (await toPptx(pagesFor(first),0)).text()
 assert.match(xml,/<p:txBody>/)
 assert.doesNotMatch(xml,/p159:morph|slide2[.]xml/)
 assert.equal(new Set(cards.map(row=>row.id)).size,cards.length)
})
