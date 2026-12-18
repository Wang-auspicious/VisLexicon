import test from 'node:test'
import assert from 'node:assert/strict'
import {withReview,openingReview} from '../src/lib/review-search.js'
import {reviewTurn} from '../src/lib/review-turn.js'
import {createReviewSearch,reviewConversation} from '../server/search-review.mjs'
import {reviewEndpoint} from '../server/review-endpoint.mjs'
import {Readable} from 'node:stream'

const prepare='/api/discovery/prepare'
const api='https://design.example'
const scope='components'
const row=id=>({id,channel:scope,nameZh:id})
const first='给我两套用于安排会面的日历组件'
const payload=(query,forceSubmit=true)=>({query,scope,theme:'',sessionId:'test-a',forceSubmit})
const response=items=>Response.json({source:'model',model:'fast',total:127,scope,theme:'',
  items:items.map(row),reviewed:13})
const signal=new AbortController().signal

test('no send while typing, replaying history, changing tabs or requesting a page',async()=>{
  let billable=false,n=0
  const client=withReview(async()=>({mode:'local'}),{
    shouldReview:()=>billable,send:async()=>{n++;return response(['p','q'])},
  })
  for(const value of [payload(first,false),payload(first),payload('日期'),payload('再给几个')]){
    assert.equal((await client(prepare,value,signal)).mode,'local')
  }
  billable=true
  assert.equal((await client(prepare,{...payload(first),allowedIds:['p']},signal)).mode,'local')
  assert.equal((await client('/api/discovery/page?offset=4',payload(first),signal)).mode,'local')
  assert.equal(n,0)
  const result=await client(prepare,payload(first),signal)
  assert.equal(result.retrievalMode,'fast')
  assert.deepEqual((await client(prepare,payload(first,false),signal)).units,[row('p'),row('q')])
  assert.equal(n,1)
})

test('typing a follow-up does not overwrite the submitted set, and trimming is local',async()=>{
  const requests=[]
  const client=withReview(async()=>({units:[row('ignored')]}),{send:async(_,init)=>{
    requests.push(JSON.parse(init.body))
    return response(requests.length===1?['a','b']:requests.length===2?['c','d']:['e'])
  }})
  const ask=async(q,submit=true)=>(await client(prepare,payload(q,submit),signal)).units.map(r=>r.id)
  assert.deepEqual(await ask(first),['a','b'])
  assert.deepEqual(await ask('再',false),['ignored'])
  assert.deepEqual(await ask('再加两个'),['a','b','c','d'])
  assert.equal(requests[1].maximum,2)
  assert.deepEqual(requests[1].exclude,['a','b'])
  assert.deepEqual(await ask('只留一个'),['a'])
  assert.equal(requests.length,2)
  assert.deepEqual(await ask('换一批'),['e'])
  assert.deepEqual(new Set(requests[2].exclude),new Set(['a','b','c','d']))
})

test('an empty decision is final and an aborted decision never overwrites a newer turn',async()=>{
  const deferred=Promise.withResolvers()
  let asked=0
  const client=withReview(()=>assert.fail('unexpected fallback'),{send:async()=>{
    if(++asked===1)return deferred.promise
    return response([])
  }})
  const a=new AbortController()
  const old=client(prepare,payload(first),a.signal)
  a.abort()
  const latest=await client(prepare,payload('改成只要月视图'),signal)
  deferred.resolve(response(['stale']))
  await assert.rejects(old,{name:'AbortError'})
  assert.equal(latest.matchCount,0)
  assert.equal(latest.reviewSource,'model')
  assert.equal((await client(prepare,payload('改成只要月视图',false),signal)).matchCount,0)
  assert.equal(asked,2)
})

test('untrusted cards cannot be submitted and a request cannot leave its origin or scope',async()=>{
  let calls=0
  const handler=reviewEndpoint({
    origin:api,authorize:()=>true,perMinute:1,
    search:async input=>{
      calls++
      return {...input,source:'model',reviewed:5,rows:[{unit:row('calendar'),facts:{private:'no'}}]}
    },
  })
  const ask=(body,origin=api)=>{
    const stream=Readable.from([Buffer.from(JSON.stringify(body))])
    stream.method='POST'
    stream.headers={'content-type':'application/json',origin}
    return handler(stream)
  }
  const body={query:first,scope,maximum:2}
  assert.equal((await ask({...body,rows:[row('fake')]})).status,400)
  assert.equal((await ask({...body,scope:'everything'})).status,400)
  assert.equal((await ask({...body,maximum:120})).status,400)
  assert.equal((await ask({...body,theme:'image'})).status,400)
  assert.equal((await ask(body,'https://other.example')).status,403)
  assert.equal(calls,0)
  const approved=await ask(body)
  assert.equal(approved.status,200)
  assert.deepEqual((await approved.json()).items,[row('calendar')])
  assert.equal((await ask(body)).status,429)
  assert.equal(calls,1)
})

test('an unknown continuation fails before nomination, result handles are isolated',async()=>{
  const calls=[]
  const catalogue={reviewPool:async request=>{
    calls.push(request.query)
    return {revision:'release',rows:[{unit:row('a')},{unit:row('b')}].filter(r=>!request.exclude.includes(r.unit.id))}
  }}
  const search=createReviewSearch({catalogue,select:async({rows})=>({source:'model',rows,reviewed:rows.length})})
  const call=reviewConversation(search)
  await assert.rejects(call({query:'more',continuation:'missing'}),/STALE_CONTINUATION/)
  assert.equal(calls.length,0)
  const start=await call({query:first,scope})
  const other=await call({query:'只找一个日历组件',scope})
  assert.notEqual(start.continuation,other.continuation)
  assert.equal(other.rows.length,1)
  const reduced=await call({query:'只留一个',continuation:start.continuation})
  assert.equal(reduced.source,'retained')
  assert.equal(reduced.scope,scope)
  assert.equal(reduced.rows.length,1)
  assert.equal(calls.length,2)
  await assert.rejects(call({query:'再来一组',scope:'science',continuation:other.continuation}),/STALE_CONTINUATION/)
  assert.equal(calls.length,2)
  const different=reviewTurn({query:'给我演示用的首页',scope:'ppt'},{scope,subject:first})
  assert.equal(different.request.scope,'ppt')
  assert.equal(different.request.exclude.length,0)
})

test('spoken request verbs do not confuse example quantities with measurements',()=>{
  for (const q of ['我需要两种能滑动的控件','有没有两款能切换状态的组件','希望有两个需要长按的例子']){
    const first=reviewTurn({query:q,scope})
    assert.equal(first.request.maximum,2)
    const old=first.combine({items:[row('one'),row('two')]})
    assert.equal(reviewTurn({query:'再加两个',scope},old).request.maximum,2)
  }
  for (const q of ['页面需要四个阶段','不需要两个示例','面板里需要三个字段','我需要三张照片同时显示']){
    assert.equal(reviewTurn({query:q,scope}).request.maximum,6)
  }
})

test('timeout reuses only a matching visible preview and never starts another cold scan',async()=>{
  let localCalls=0
  const client=withReview(async()=>{localCalls++;return {mode:'local',units:[row('preview')]}},{
    send:async()=>Response.json({error:'SEARCH_TIMEOUT'},{status:504}),
  })
  const blank=await client(prepare,payload('first request'),signal)
  assert.equal(blank.mode,'unavailable')
  assert.equal(blank.reviewError,'SEARCH_TIMEOUT')
  assert.equal(localCalls,0)
  await client(prepare,payload(first,false),signal)
  assert.deepEqual((await client(prepare,payload(first),signal)).units,[row('preview')])
  assert.deepEqual((await client(prepare,payload('different'),signal)).units,[])
  assert.equal(localCalls,1)
})

test('related edits distinguish which results to keep from the requested number',()=>{
  const items=['a','b','c','d'].map(row)
  const prior=reviewTurn({query:'想找几种用来安排值班的控件',scope}).combine({items})
  for(const [text,n]of [['换一套新的，给我四个',4],['原来的换掉，另找三个',3],
    ['想看看其他的，只需要两项',2],['换一轮，最多三种',3],
    ['replace those, give me three',3],['show two different ones',2]]){
    const step=reviewTurn({query:text,scope},prior)
    const answer=step.combine({items:[...items,...['p','q','r','s'].map(row)]})
    assert.deepEqual([answer.change,answer.subject,step.request.maximum,answer.items.map(x=>x.id)],
      ['replace',prior.subject,n,['p','q','r','s'].slice(0,n)],text)
  }
  for(const text of ['再添两项，别重复','再来两个不重样的','先保留这些，另外补两个',
    'two more, no duplicates','keep what we have and add two more']){
    const step=reviewTurn({query:text,scope},prior)
    const answer=step.combine({items:[row('a'),row('p'),row('q')]})
    assert.deepEqual([answer.change,step.request.maximum,answer.items.map(x=>x.id)],
      ['add',2,['a','b','c','d','p','q']],text)
  }
})

test('a smaller cap does not call the model again even for an empty or short delivery',async()=>{
  for(const ids of [[],['p']]){
    let sends=0
    const client=withReview(()=>assert.fail('no scan'),{send:async()=>{sends++;return response(ids)}})
    await client(prepare,payload('提供五种适合安排值班的控件'),signal)
    const short=await client(prepare,payload('只留三种'),signal)
    assert.equal(sends,1)
    assert.equal(short.reviewSource,'retained')
    assert.deepEqual(short.units.map(x=>x.id),ids)
  }
})

test('append avoids rejected candidates, but trimming a full answer still leaves the rest available',async()=>{
  const calls=[]
  const client=withReview(()=>assert.fail('no cold scan'),{send:async(_,init)=>{
    const body=JSON.parse(init.body)
    calls.push(body)
    const items=calls.length===1?[]:calls.length===2?['r','s']:['t']
    return Response.json({source:'model',model:'fast',total:120,scope,theme:'',
      items:items.map(row),reviewed:3,inspected:calls.length===1?['a','b','c']:['r','s','t']})
  }})
  const ask=async q=>await client(prepare,payload(q),signal)
  assert.equal((await ask(first)).matchCount,0)
  await ask('再给两个')
  assert.equal(calls[1].maximum,2)
  assert.deepEqual(calls[1].exclude,['a','b','c'])
  assert.equal((await ask('只留前一个')).matchCount,1)
  assert.equal(calls.length,2)
  const result=await ask('另外补一个')
  assert.deepEqual(result.units.map(x=>x.id),['r','t'])
  assert.deepEqual(new Set(calls[2].exclude),new Set(['a','b','c','r','s']))
})

test('continuation does not spend a second call on a previous empty shortlist',async()=>{
  let count=0
  const call=reviewConversation(async request=>{
    count++
    if(count===2)assert.deepEqual(request.exclude,['a','b'])
    return {scope,source:'model',reviewed:2,rows:[],inspected:['a','b']}
  })
  const start=await call({query:'想看三种能够表达当前页的导航',scope})
  const short=await call({query:'只留一个',continuation:start.continuation})
  assert.equal(short.source,'retained')
  await call({query:'再换一批',continuation:short.continuation})
  assert.equal(count,2)
})


test('local agent review reads the original examples, stays in scope and never repeats a failed selection', async()=>{
  const {agentCandidates}=await import('../mcp/catalog-review.mjs')
  const item={unit:{id:'one',channel:'components',nameZh:'菜单示例',descriptionZh:'嵌入式控件'},
    facts:{framework:'react',examples:['Menu loop=false','private_key=https://private.invalid'],events:['select','open'],localPath:'secret/file'}}
  const foreign={unit:{id:'wrong',channel:'curation',nameZh:'Documentation'}}
  let calls=0
  const semantic={ready:true}, args={query:'菜单能切换选中项',scope:'components',alternatives:['菜单能切换选中项','selector'],
    semantic,catalogue:{reviewPool:async opts=>{
      calls++
      assert.equal(opts.semantic,semantic)
      assert.deepEqual(opts.alternatives,['selector'])
      assert.equal(opts.scope,'components')
      return {rows:[foreign,item,item],proximityState:'used'}
    }},present:rows=>rows.map(row=>({id:row.unit.id}))}
  const fresh=await agentCandidates(args)
  assert.equal(fresh.semanticState,'used')
  assert.equal(fresh.items.length,1)
  assert.equal(fresh.items[0].id,'one')
  assert.deepEqual(fresh.items[0].example_attributes,['Menu loop=false'])
  assert.match(fresh.items[0].observations,/select/)
  assert.doesNotMatch(JSON.stringify(fresh.items),/secret|private\.invalid/)
  const saved=await agentCandidates({...args,rows:[item]})
  assert.deepEqual(saved.items,fresh.items)
  assert.equal(calls,1)
})

test('a cold submission transfers one decision and a later edit cannot inherit the response', async()=>{
  let sends=0
  const network=async()=>{sends++;return response(['picked'])}
  const initial=openingReview(first,scope,network)
  const client=withReview(async()=>null,{send:network,opening:()=>initial})
  const result=await client(prepare,payload(first),signal)
  assert.deepEqual(result.units.map(x=>x.id),['picked'])
  assert.equal(result.retrievalMode,'fast')
  assert.equal(sends,1)
  const changed=await client(prepare,payload('不同的请求'),signal)
  assert.equal(changed.reviewError,'INVALID_REVIEW')
  assert.equal(sends,1)
})
test('cancelling a search before the main page arrives aborts the early request', async()=>{
  let stopped=false
  const initial=openingReview(first,scope,async(_,opts)=>new Promise((resolve,reject)=>{
    opts.signal.addEventListener('abort',()=>{stopped=true;reject(opts.signal.reason)},{once:true})
  }))
  initial.cancel()
  assert.equal(stopped,true)
  await assert.rejects(initial.take(reviewTurn({query:first,scope}).request,signal),{name:'AbortError'})
})
