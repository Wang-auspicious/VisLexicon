import test from 'node:test'
import assert from 'node:assert/strict'
import {conversation,searchSubject} from '../src/lib/search-conversation.js'
import {createCatalog} from '../src/lib/catalog-search.js'
import {componentRequests,createSpokenIndex} from '../src/lib/spoken-search.js'

const prev={contextQuery:'推荐三个展示作品的网站',shown:3}
test('quantity edits keep the object and do not consume intrinsic quantities',()=>{
  assert.equal(conversation('再给四个',prev).desired,7)
  assert.equal(conversation('再加一个',prev).desired,4)
  assert.equal(conversation('只留两个',prev).desired,2)
  assert.equal(conversation('还有吗',prev).subject,prev.contextQuery)
  assert.equal(conversation('再找一些，来点不同的',prev).action,'replace')
  assert.equal(conversation('再找一些，来点不同的',prev).subject,prev.contextQuery)
  assert.equal(conversation('换一批',prev).action,'replace')
  assert.equal(conversation('show me 3 more',prev).desired,6)
  assert.equal(conversation('展示五个可以调的按钮，扩大范围').desired,11)
  assert.equal(conversation('把图表做成三列').desired,null)
  assert.equal(searchSubject('找两个有六位验证码的控件'),'有六位验证码的控件')
  assert.equal(conversation('只看免费的',prev).action,'narrow')
  assert.equal(conversation('看看酒店预订网站',prev).subject,'看看酒店预订网站')
})

const fake={version:'v',size:6,channels:{components:5,curation:1},subjects:{},preview:{}}
const manifest={...fake,ranges:{components:[0,5],curation:[5,6]},cards:['first','next','end'],block:2,
  buckets:['words'],lexicon:'terms',features:'features'}
const encode=list=>Buffer.from(list.map((n,i)=>8*(n-(list[i-1]||0))+7)).toString('base64')
const rows=Array.from({length:6},(_,i)=>({id:'hit-'+i,nameZh:'Orbit '+String(i),channel:i===5?'curation':'components'}))
function makeReader(stats) {
  return async key=>{
    stats.push(key)
    const version='v'
    if(key==='terms')return {version,bloom:Buffer.alloc(16,255).toString('base64'),aliases:{卫星:[['orbit',86]]}}
    if(key==='features')return {version,meta:{kind:Array(6).fill('website-component'),width:Array(6).fill(2),title:Array(6).fill(0),
      type:Array(6).fill('widget'),source:['x','y','x','x','x','z'],vendor:[1,2,3,4,5,6],rank:Array(6).fill(1),
      access:[0,1,2,3,4,0],rights:[[],[[1,'mit','']],[[255,'isc','']],[[3,'mit','']],[[3,'isc',''],[1,'mit','']]]}}
    if(key==='words')return {version,bucket:0,postings:{orbit:encode([0,1,2,3,4,5]),static:encode([4])}}
    const start=manifest.cards.indexOf(key)*2
    return {version,offset:start,items:rows.slice(start,start+2)}
  }
}
test('all documents remain eligible but only requested cards are hydrated',async()=>{
  const reads=[],catalog=createCatalog(manifest,makeReader(reads))
  const ids=await catalog.rank({positive:'卫星',channel:'components'})
  assert.deepEqual(ids,[0,1,2,3,4])
  assert.equal(reads.includes('first'),false)
  assert.deepEqual(await catalog.cards(ids.slice(0,2)),rows.slice(0,2))
  assert.equal(reads.includes('end'),false)
  assert.deepEqual(await catalog.rank({positive:'orbit',channel:'components',excluded:'static'}),[0,1,2,3])
  assert.deepEqual(await catalog.rank({positive:'orbit',channel:'components'},{source:'y'}),[1])
  assert.deepEqual(await catalog.rank({positive:'orbit',channel:'curation'}),[5])
  assert.deepEqual(await catalog.rank({positive:'orbit MIT',needs:{free:true}}),[3])
  assert.deepEqual(await catalog.rank({positive:'unknownthing',channel:'components'}),[])
})
test('stale indexes fail closed and cancellation does not poison the next query',async()=>{
  const read=makeReader([])
  const catalog=createCatalog(manifest,read)
  const ctl=new AbortController()
  ctl.abort()
  await assert.rejects(catalog.rank({positive:'orbit'},{},ctl.signal),{name:'AbortError'})
  assert.equal((await catalog.rank({positive:'orbit'})).length,6)
  const invalid=createCatalog(manifest,async key=>({...await read(key),version:'stale'}))
  await assert.rejects(invalid.rank({positive:'orbit'}),/release/)
})
test('updates, replacement, paging and session changes retain previous scope only when requested',async()=>{
  const engine=createSpokenIndex(fake,makeReader([]),{}, {},manifest)
  const request=componentRequests(()=>{throw Error('full download')},engine)
  const sig=new AbortController().signal
  const run=(query,cursor,sessionId='one',scope='all')=>request('/api/discovery/prepare',
    {scope,query,sessionId,limit:8,refineToken:cursor?.refineToken},sig)
  const a=await run('找一个 orbit 组件')
  assert.equal(a.matchCount,1)
  const b=await run('再加两个',a)
  assert.equal(b.matchCount,3)
  assert.deepEqual(a.units,b.units.slice(0,1))
  const c=await run('换一批',b)
  assert.equal(c.matchCount,2)
  assert.ok(c.units.every(u=>!b.units.some(v=>v.id===u.id)))
  const empty=await run('再来点',c)
  assert.equal(empty.exhausted,true)
  const fresh=await run('再来点',b,'two')
  assert.equal(fresh.units.length,0)
  const change=await run('orbit',fresh,'two','curation')
  assert.deepEqual(change.units.map(u=>u.channel),['curation'])
})
