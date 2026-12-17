import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderMatches, planSearch } from '../src/lib/search-relevance-spoken.js'
import { createSpokenIndex } from '../src/lib/spoken-search.js'

const row=(id,title,overrides={})=>Object.assign([id,'components',title,'','','','Library','','website-component',600,0,'','',''],overrides)
const rank=(q,rows,scope)=>orderMatches(rows,planSearch(q,scope)).map(r=>r[0])
const carousel=[
  row('bottle','玻璃瓶悬浮海报',{1:'skills',8:'image-prompt',9:999}),
  row('generic','Carousel',{9:840}),
  row('effect','Liquid Glass Carousel',{4:'Projects',9:-150,12:'文字 动效 排版'}),
  row('time','Timeline',{12:'carousel 轮播 玻璃'}),
  row('brand','Logo Marquee'),
]
test('style does not replace the requested interaction or promote a template tag',()=>{
  assert.deepEqual(rank('作品卡片左右滑动，表面像磨砂玻璃',carousel),['effect','generic'])
  assert.equal(rank('不想用毛玻璃，案例左右滑',carousel)[0],'generic')
  assert.deepEqual(rank('合作方的标志一排不停往左滚',carousel),['brand'])
  assert.deepEqual(rank('一张玻璃瓶生图海报',carousel),['bottle'])
})
test('distinguishes image slider, date interval, setting and number input',()=>{
  for(const [query,subject] of [
    ['把两张图片叠起来能拉开对照','compare'],['选好入住日到退房日','rangeDate'],
    ['想切换设置','switch'],['输入短信六位验证码','otp'],
    ['图片自己放，鼠标悬停时暂停','carousel'],['想用滚轮有视差','scroll'],
  ])assert.equal(planSearch(query).subject,subject,query)
})
test('explicit scope, negation and single-offer masks apply before selection',()=>{
  const a=row('a','Autoplay Carousel',{10:2})
  const b=row('b','Carousel draggable',{10:1<<15})
  const c=row('c','Carousel Site',{1:'curation',8:'curated-site',10:1<<15})
  assert.deepEqual(rank('要免费商用开源的轮播',[a,b,c],'components'),['b'])
  assert.deepEqual(rank('轮播但不要自动播放',[a,b,c],'components'),['b'])
  assert.deepEqual(rank('轮播',[a,b,c],'curation'),['c'])
})
test('a topic is paged from the complete set and verified against its release',async()=>{
  const manifest={version:1,subjects:{carousel:{count:5,url:'part',details:'more'}},preview:{}}
  const fake={part:{topic:'carousel',rows:carousel},more:{topic:'carousel',details:carousel.map(r=>[r[0],{componentType:'accordion',codeResource:{sourceId:r[0]}}])}}
  const engine=createSpokenIndex(manifest,async url=>({version:1,...fake[url]}))
  const plan=planSearch('想做轮播','components')
  const controller=new AbortController()
  const rows=await engine.search(plan,controller.signal,{source:'effect',type:'accordion'})
  assert.deepEqual(rows.map(row=>row.id),['effect'])
  controller.abort()
  await assert.rejects(engine.search(plan,controller.signal),{name:'AbortError'})
  await assert.rejects(createSpokenIndex(manifest,async()=>({version:2})).search(plan),/snapshot/)
  await assert.rejects(createSpokenIndex(manifest,async()=>({version:1,topic:'carousel',rows:[]})).search(plan),/Incomplete/)
})

test('comparison and gallery gestures keep different objects even with the same direction',()=>{
  assert.equal(planSearch('把修前修后的照片放一起，左右拖中间的分割线').subject,'compare')
  assert.equal(planSearch('前后两张照片左右拖，看分界线两边有什么不同').subject,'compare')
  assert.equal(planSearch('我想左右滑动作品集里的照片').subject,'carousel')
  const titles=[row('loader','Typewriter Loader'),row('title','Typewriter')]
  assert.equal(rank('标题要一个字一个字打出来',titles)[0],'title')
})
