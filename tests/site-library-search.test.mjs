import test from 'node:test'
import assert from 'node:assert/strict'
import {libraryRequest, libraryHits, projectLibrary} from '../src/lib/site-library-search.js'
import {componentRequests, createSpokenIndex} from '../src/lib/spoken-search.js'

const site=(id,descriptionZh,patch={})=>({kind:'curated-site',scope:'curation',channel:'curation',id:'site--'+id,
  nameZh:id,nameEn:id,sourceUrl:'https://'+id+'.example/',tags:['ui-implementation','general-ui-components','component'],
  descriptionZh,offers:[],...patch})
const proof={verified:true,checkedAt:'2026-11-13',evidenceUrls:['https://kit.example/license'],
  sourceAvailable:true,sourceUrl:'https://kit.example/source',license:'MIT',openSource:true,sourceCost:'free'}
const full=site('first','给 AI Agent 产品做的 React UI 组件库，包含消息、审批卡片和工具调用。',{offers:[proof]})
const visual={observations:['sans-heading','white-space','rounded-controls','light-canvas']}
const complete={official:{checkedAt:'2026-11-13'},facets:{access:['free','open-source']},facts:[{value:'全量 MIT 开源',field:'opennessAndScope',sourceUrl:full.sourceUrl,quote:'MIT-licensed with the full source. No Pro tier, no paywall.'}]}
const mixed=site('mixed','面向 AI 聊天界面的 React 组件库，核心 MIT，Pro 组件付费。',{offers:[proof]})
const other=site('other','Angular 的 Agent 界面组件库，流式聊天和工具调用。',{offers:[{...proof,license:'Apache-2.0'}]})
const base='帮我找给智能体做交互界面的组件库网站'
const raw=[site('article','Agent 与用户的通信协议更新公告。'),site('resume','AI 简历编辑器，可导出 PDF。',{offers:[proof]}),
  site('generic','常规表单组件库，配有 AI 编程助手和 MCP 安装命令。'),
  site('map','开源交互地图库，带有章鱼图案。',{offers:[proof]}),mixed,full,other]
const catalog=raw.map(unit=>projectLibrary(unit,unit===full?complete:null,unit===full?visual:null)).filter(Boolean)
const find=(text,scope='curation')=>libraryHits(libraryRequest(text,scope),catalog).map(x=>x.nameZh)
test('site retrieval requires both a UI library and its intended users',()=>{
  assert.deepEqual(find(base).sort(),['first','mixed','other'])
  assert.deepEqual(find('UI component libraries for AI agents','all').sort(),['first','mixed','other'])
  assert.equal(libraryRequest(base,'components'),null)
  assert.equal(libraryRequest('我想看做滑图的库官网，不给我单个组件','all'),null)
})
test('adding a condition is an intersection, including unrecognized visual details',()=>{
  assert.deepEqual(find(base+'，现代风格的'),['first'])
  assert.deepEqual(find(base+'，完全开源的'),['first'])
  assert.deepEqual(find(base+'，MIT 的'),['first'])
  assert.deepEqual(find(base+'，Apache-2.0'),['other'])
  assert.deepEqual(find(base+'，有章鱼的'),[])
  assert.deepEqual(find('有针对ai agent的GUI设计的组件库网站有章鱼的'),[])
  assert.deepEqual(find(base+'，全开源的'),['first'])
  assert.deepEqual(find('界面上有一只长颈鹿的 AI Agent 组件库'),[])
  assert.deepEqual(find(base+'，带海豹图案的'),[])
  assert.deepEqual(find('只要 Vue 的 AI 对话组件库'),[])
  assert.deepEqual(find(base+'，只看暗色，MIT'),[])
  assert.deepEqual(find(base+'，不要 Angular 的').sort(),['first','mixed'])
})
test('visual subjects require observed evidence in either language',()=>{
  const plan=phrase=>libraryRequest(base+'，'+phrase,'curation')
  const mark=projectLibrary(full,null,{...visual,motifs:['海豚','dolphin']})
  for (const text of ['有一只海豚的','吉祥物是一只海豚','Logo 上有海豚','Logo 是一只海豚','logo是一只海豚','海豚图案','with a dolphin mascot']) {
    const request=plan(text)
    assert.equal(request.details.length,1,text)
    assert.deepEqual(libraryHits(request,[...catalog,mark]).map(x=>x.nameZh),['first'],text)
  }
  for(const text of ['吉祥物是海豹','图标是一只飞鸟','带有月牙图标的','with a pelican logo']) {
    assert.deepEqual(libraryHits(plan(text),[...catalog,mark]),[],text)
  }
  assert.deepEqual(libraryHits(plan('不要有海豚的'),[mark]),[])
  assert.deepEqual(find('用 MIT 许可的地图组件库网站'),['map'])
  assert.deepEqual(find('给 AI agent 做语音聊天的 Angular 组件库网站'),[])
  assert.equal(libraryRequest('AI 的聊天界面怎么排版','curation'),null)
})
test('license and access must be from the same verified offer',()=>{
  const make=(offers)=>projectLibrary({...full,offers})
  const plan=libraryRequest(base+'，开源且MIT','curation')
  assert.deepEqual(libraryHits(plan,[make([{...proof,openSource:false,sourceAvailable:false},{...proof,license:'BSD-3-Clause'}])]),[])
  assert.deepEqual(libraryHits(plan,[make([{...proof,verified:false}])]),[])
  assert.deepEqual(libraryHits(plan,[make([{...proof,license:'MIT or commercial, core only'}])]),[])
  assert.deepEqual(libraryHits(plan,[make([])]),[])
  const qualified = 'Core repository is MIT, premium components require a separate license.'
  const raw = make([{...proof,license:'unknown'},{...proof,license:qualified}])
  const [card]=libraryHits(libraryRequest(base),[raw])
  assert.deepEqual(card.offers.map(o=>o.license),[undefined,undefined])
  assert.equal(card.offers[1].licenseNote,qualified)
  assert.equal(raw.card.offers[1].license,qualified)
})
test('zero results persist, follow-ups keep the object, and fresh searches discard stale constraints',async()=>{
  const index=createSpokenIndex({version:'v',size:42,subjects:{},preview:{}},undefined,{},{
    agents:async()=>({version:'v',total:42,items:catalog}),libraries:async()=>({version:'v',total:42,items:catalog})
  })
  const request=componentRequests(()=>{throw Error('Unexpected broad search')}, index)
  const signal=new AbortController().signal
  const ask=(query,prev)=>request('/api/discovery/prepare',{query,scope:'curation',limit:1,refineToken:prev?.refineToken},signal)
  const first=await ask(base)
  assert.equal(first.matchCount,3)
  const next=await request('/api/discovery/page?scope=curation&token='+first.refineToken+'&offset=1&limit=2',null,signal)
  assert.equal(next.units.length,2)
  const mit=await ask('只要 MIT 的',first)
  assert.equal(mit.matchCount,1)
  assert.equal(mit.contextQuery,base+'，只要 MIT 的')
  const empty=await ask('带图案的，有松鼠的',mit)
  assert.equal(empty.matchCount,0)
  assert.deepEqual(empty.units,[])
  assert.equal(empty.missingVisual,'松鼠')
  assert.equal((await ask(base,empty)).matchCount,3)
})