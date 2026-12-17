import test from 'node:test'
import assert from 'node:assert/strict'
import {conversation} from '../src/lib/search-conversation.js'
import {createCatalog} from '../src/lib/catalog-search.js'
import {conceptGroups} from '../src/lib/catalog-concepts.js'
import {catalogPlan} from '../src/lib/catalog-intent.js'
import {catalogFilter,permission} from '../src/lib/catalog-filter.js'
import {actionGroups} from '../src/lib/catalog-operations.js'
import {matchParameters} from '../src/lib/catalog-parameters.js'
import {frameworks,traits} from '../src/lib/catalog-terms.js'
import {libraryHits,libraryRequest} from '../src/lib/site-library-search.js'
import {rankResources,resourceFamily} from '../src/lib/resource-search.js'
import {componentRequests} from '../src/lib/spoken-search.js'

const request = query => catalogPlan(query,'components')
const index={size:4,ranges:{components:[0,4]}}
const meta={
  flags:['react','vue','svelte','react'].map((s,i)=>frameworks.indexOf(s)|(i%2?traits.dark:traits.light)),
  access:[0,1,2,3],type:Array(4).fill('interactive'),kind:Array(4).fill('website-component'),
  rights:[[[1,'mit','']],[[1,'apache-2.0','']],[[1,'mit','']],[]],
}
const chosen = text => {
  const {allow}=catalogFilter(index,meta,request(text))
  return [0,1,2,3].filter(allow)
}

test('alternatives are local to the typed condition, with preferences kept soft',()=>{
  assert.deepEqual(chosen('只看 React 的表格，最好暗色'),[0,3])
  assert.deepEqual(chosen('只看 React 或 Vue 的表格，不要暗色'),[0])
  assert.deepEqual(chosen('Svelte 的表格，MIT 或 Apache-2.0'),[2])
  assert.deepEqual(chosen('只看 Vue 和 React 的表格，MIT 或 Apache-2.0'),[])
  assert.deepEqual(chosen('React 或 Vue 的表格，必须 MIT 和 Apache-2.0'),[])
  assert.deepEqual(chosen('React 或 Vue 的表格，必须暗色'),[1,3])
  assert.deepEqual(chosen('找一个只要浅色或深色的表格'),[0,1,2,3])
  assert.deepEqual(chosen('只要 Vue 表格，浅色优先'),[1])
  assert.deepEqual(permission(meta,request('日期组件，排除 MIT')),[false,true,false,false])
})

test('capabilities are independent from presentation words and support alternatives',()=>{
  const both=actionGroups(request('table component that must support sorting and keyboard'))
  assert.ok(both.find(x=>x.key==='#keyboard')?.required)
  const either=actionGroups(request('列表组件必须支持拖放或键盘'))
  assert.equal(either.length,1)
  assert.deepEqual(either[0].options.map(x=>x[0]).sort(),['#drag','#keyboard'])
  const excluded=request('表格控件，禁止动画，不含渐变')
  assert.deepEqual(actionGroups(excluded,true).map(x=>x.key).sort(),['#gradient','#motion'])
})

test('separate named parameters must exist on the same example',()=>{
  const table={keys:['frequency','radius','speed'],lists:[[0,1],[1,2],[2,3]],aliases:{frequency:[0],radius:[1],speed:[2]}}
  const find=q=>{
    const match=matchParameters(request(q).controls,table)
    assert.ok(match?.required,q)
    return [0,1,2,3].filter(match.meets)
  }
  assert.deepEqual(find('组件，能调 frequency 和 radius'),[1])
  assert.deepEqual(find('组件，能调 frequency 或 radius'),[0,1,2])
  assert.deepEqual(find('组件，能调 frequency 和 radius，最好能调 speed'),[1])
  assert.deepEqual(find('组件，能调 radius 和 missingprop'),[])
  assert.deepEqual(find('参数名有 “absentField” 的组件'),[])
})

test('independent questions do not inherit the previous topic or framework',()=>{
  const previous={contextQuery:'只要 React 的筛选栏组件',shown:4}
  for(const q of ['用于发票管理的表单组件','找一套展示研究过程的 PPT','a gallery of portfolio websites']){
    const turn=conversation(q,previous)
    assert.equal(turn.subject,q)
    assert.equal(turn.action,'')
  }
  assert.equal(conversation('只显示前两条',previous).desired,2)
  assert.equal(conversation('再补五条',previous).desired,9)
  assert.equal(conversation('三张照片同时展示的组件',previous).desired,null)
  const corrected=conversation('换成 Svelte 的',previous)
  assert.match(corrected.subject,/筛选栏/)
  assert.match(corrected.subject,/svelte/i)
  assert.doesNotMatch(corrected.subject,/react/i)
})

test('the subject of a request survives a generic library term',()=>{
  const plan=libraryRequest('要个 Vue 的试卷批改组件库网站')
  const library=(name,description)=>({card:{id:name,nameZh:name,descriptionZh:description,offers:[],sourceUrl:'https://examples.invalid/'},
    platforms:['vue'],style:[],topics:[],features:[],motifs:[]})
  const items=[library('alpha','用于图像缩放的组件库'),library('beta','在线试卷批改，题目打分和批注')]
  assert.deepEqual(libraryHits(plan,items).map(v=>v.id),['beta'])
})

test('a medium alone is insufficient evidence for an explicit depicted subject',()=>{
  const data=['庭院灯笼手绘插画','高楼剪影霓虹海报','月光下的灯笼海报'].map((zh,i)=>({id:String(i),zh,category:'image',titleZh:zh}))
  assert.deepEqual(rankResources(data,'找带海象的海报生图提示词'),[])
  const hits=rankResources(data,'画面里有灯笼的海报生图提示词')
  assert.ok(hits.length>0)
  assert.ok(hits.every(x=>x.unit.zh.includes('灯笼')))
})

test('additions become visible and replacement excludes every previously displayed ID',async()=>{
  const catalog={revision:3,size:60,rank:async()=>Array.from({length:60},(_,i)=>i),
    cards:async list=>list.map(id=>({id:String(id),channel:'components'}))}
  const run=componentRequests(()=>{throw Error('unexpected remote request')},{catalog})
  let token
  const ask=async query=>{
    const res=await run('/api/discovery/prepare',{query,scope:'components',sessionId:'one',
      refineToken:token,limit:10,forceSubmit:true},new AbortController().signal)
    token=res.refineToken
    return res
  }
  const start=await ask('展示作品的卡片组件')
  const more=await ask('再补四条')
  assert.equal(more.units.length,14)
  assert.equal(more.retainedCount,10)
  assert.deepEqual(more.units.slice(0,10),start.units)
  const next=await ask('换一批')
  const seen=new Set(more.units.map(x=>x.id))
  assert.ok(next.units.every(x=>!seen.has(x.id)))
  const later=await ask('再来几条')
  assert.ok(later.units.every(x=>!seen.has(x.id)))
  assert.equal(new Set(later.units.map(x=>x.id)).size,later.units.length)
})

test('a repeated subject can request another page without reusing its visible records',async()=>{
  const catalog={revision:3,size:30,rank:async()=>Array.from({length:30},(_,i)=>i),cards:async list=>list.map(id=>({id:String(id),channel:'components'}))}
  const run=componentRequests(()=>assert.fail('unexpected fallback'),{catalog})
  let token
  const ask=async query=>{
    const result=await run('/api/discovery/prepare',{query,scope:'all',sessionId:'restate',
      refineToken:token,forceSubmit:true,limit:12},new AbortController().signal)
    token=result.refineToken
    return result
  }
  const before=await ask('4个展示作品的网格组件')
  const next=await ask('换一批，展示作品的网格组件')
  assert.equal(before.matchCount,4)
  assert.equal(next.change,'replace')
  assert.ok(next.units.length)
  assert.ok(next.units.every(u=>!before.units.some(a=>a.id===u.id)))
})

test('a different object after a refinement must be evaluated on its own',()=>{
  const last={contextQuery:'旅游度假酒店的搜索表单组件',shown:4}
  for(const text of ['必须能调亮度的背景组件','需要一个交互式的销售图表','replace this with an animated icon']){
    const next=conversation(text,last)
    assert.equal(next.action,'')
    assert.equal(next.subject,text)
  }
})

test('a compressed shelf keeps independent works distinct and joins only explicit series',()=>{
  const item=(id,family)=>({profile:{id,category:'ppt',family}})
  assert.notEqual(resourceFamily(item('first')),resourceFamily(item('second')))
  assert.equal(resourceFamily(item('first','one')),resourceFamily(item('second','one')))
})

test('an operation can identify a shelf without losing its meaning',()=>{
  const works=['材质高光','磨皮与纹理保留','短片节奏'].map((zh,i)=>({
    profile:{id:'example'+i,category:'graphics',zh,keywords:'',description:''},
  }))
  assert.equal(rankResources(works,'找可以磨皮的图片处理')[0]?.unit,works[1])
})

test('prefer the object of a technique over a passing mention in a usage note',()=>{
  const item=(zh,keywords,terms)=>({profile:{id:zh,category:'graphics',zh,keywords,description:'',lookupTerms:{terms}}})
  const incidental=item('色阶校准','海浪与岩壁连成一片时可调节力度','对比度')
  const relevant=item('浪尖细节','海岸','浪花 海浪 浪尖')
  assert.equal(rankResources([incidental,relevant],'海浪的图像处理')[0]?.unit,relevant)
})

test('a shelf lookup reuses the released card without reading another block',async()=>{
  const version='test', scope='ppt'
  const item={i:0,profile:{id:'sample',category:scope,zh:'装帧设计',en:'Book cover',keywords:'',description:''},
    card:{id:'resource--sample',channel:scope,nameZh:'装帧设计',tags:['设计']}}
  const catalog=createCatalog({version,block:4,profiles:{ppt:'sheet'},ranges:{ppt:[0,1]},cards:['cold']},async link=>{
    assert.equal(link,'sheet')
    return {version,type:'ppt',entries:[item]}
  })
  const units=await catalog.rank(catalogPlan('装帧设计',scope))
  assert.deepEqual(units,[0])
  assert.deepEqual(await catalog.cards(units),[item.card])
  const controller=new AbortController()
  controller.abort()
  await assert.rejects(catalog.cards(units,controller.signal),{name:'AbortError'})
})

test('a modifier cannot displace an unambiguous component noun',()=>{
  const dictionary={aliases:{},topics:{context:'@1',control:'@2'},bloom:new Uint8Array(1)}
  function heads(label,channel='components'){
    const plan={positive:'展示分组的'+label,channel,wanted:[['context',/分组|选择/],['control',/选择|标签/]]}
    return conceptGroups(plan,dictionary).include.filter(group=>group.kind==='target').map(group=>group.key)
  }
  assert.deepEqual(heads('标签'),['@2'])
  assert.deepEqual(heads('选择'),[])
  assert.deepEqual(heads('标签','atlas'),[])
})
