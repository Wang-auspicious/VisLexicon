import test from 'node:test'
import assert from 'node:assert/strict'
import {createReviewer,reviewPacket,parseReview,dimensions} from '../server/candidate-review.mjs'
import {reviewBudget} from '../server/review-budget.mjs'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'

const entry=(n,text,rest={})=>({unit:{id:String(n),channel:'components',nameZh:'R'+n,descriptionZh:text,...rest}})
const rows=[entry(1,'Anniversary calendar'),entry(2,'Schedule with a clock'),entry(3,'Drop-down time picker')]
const req={query:'挑个直接选时间的下拉框',scope:'components',maximum:1,rows}
const key='example-only'
const payload=(keep=[3])=>Response.json({
  usage:{prompt_tokens:105,completion_tokens:11,total_tokens:116},
  choices:[{finish_reason:'stop',message:{content:JSON.stringify({need:'时间选择',keep})}}],
})

test('the entire reply is validated before capping the ordered subset',()=>{
  assert.deepEqual(parseReview('{"keep":[3,1,2]}',3,1),[2])
  assert.deepEqual(parseReview('{"need":"empty","keep":[]}',3,2),[])
  for(const invalid of ['null','{}','{"keep":[1,1]}','{"keep":[1,4]}','{"keep":[0]}',
    '{"keep":[-1]}','{"keep":["1"]}','{"keep":[2.2]}','{"keep":[],"links":["x"]}','answer: {"keep":[1]}']){
    assert.throws(()=>parseReview(invalid,3,1),/INVALID_REVIEW/)
  }
})

test('a deck contains public summaries, no code, paths, source URLs or private text',()=>{
  const card=entry(5,'Read this at https://local.example/test',{
    sourceUrl:'https://local.example/source',source:{name:'private'},
    codeResource:{id:'5',source:'do_not_send',controlsReady:true,controls:[{key:'delay',value:'do_not_send'}]},
    offers:[{license:'restricted'}],
  })
  const deck=reviewPacket([card,{unit:{...card.unit,channel:'atlas',id:'another'}}],'允许调节延迟时间的组件','components',2)
  const data=JSON.stringify(deck.messages)
  assert.match(data,/delay/)
  assert.doesNotMatch(data,/do_not_send|local\.example|restricted|private/)
  assert.equal(deck.order.length,1)
  for(const text of ['show https://private.example/link','foo@example.invalid','Api key: abc','show C:\\private\\file.txt']){
    assert.throws(()=>reviewPacket(rows,text,'all',2),/PRIVATE_OR_LONG_QUERY/)
  }
})

test('result count is independent of intrinsic dimensions and units',()=>{
  const cards=[entry(6,'Three-column comparison'),entry(7,'同一列三行展示'),entry(8,'单页四栏'),entry(9,'4-digit code input')]
  assert.deepEqual(reviewPacket(cards,'推荐两个三列展示的组件','components',2).order,[cards[0]])
  assert.deepEqual(reviewPacket(cards,'要四位数字的输入框','all',1).order,[cards[3]])
  for(const text of ['五位同事想看一个案例','最好三列','不要四列','三秒以内','至少四行','第六步标颜色']){
    assert.deepEqual(dimensions(text,true),[])
  }
})

test('two independent clients share durable reservations, including an interrupted request',()=>{
  const root=mkdtempSync(path.join(tmpdir(),'review-quota-'))
  const db=path.join(root,'quota.sqlite'),limits={calls:2,tokens:600}
  const one=reviewBudget(db,limits),two=reviewBudget(db,limits)
  try{
    const settle=one.reserve(550)
    assert.equal(two.reserve(51),null)
    settle(72);settle(4)
    assert.equal(two.usage().tokens,72)
    assert.ok(two.reserve(300))
    assert.equal(one.reserve(1),null)
  }finally{one.close();two.close()}
  const reopened=reviewBudget(db,limits)
  try{assert.deepEqual(reopened.usage(),{calls:2,tokens:372,measured:1})}finally{reopened.close()}
})

test('no implicit credentials, no retry or second decision, cache restores the catalog objects',async()=>{
  const budget=reviewBudget(':memory:')
  let calls=0
  try{
    const fetchImpl=async(url,init)=>{
      calls++
      const body=JSON.parse(init.body)
      assert.equal(init.method,'POST')
      assert.equal(init.redirect,'error')
      assert.equal(body.messages.length,2)
      assert.equal(body.enable_thinking,false)
      assert.equal(body.messages.some(m=>m.content.includes(key)),false)
      assert.equal(init.headers.Authorization,'Bearer '+key)
      assert.equal(new URL(url).protocol,'https:')
      await new Promise(resolve=>setImmediate(resolve))
      return payload()
    }
    assert.equal(createReviewer({apiKey:'',budget,fetchImpl}),null)
    const choose=createReviewer({apiKey:key,budget,fetchImpl})
    const [a,b]=await Promise.all([choose(req),choose(req)])
    assert.equal(a.source,'model')
    assert.equal(b.source,'shared')
    assert.deepEqual(a.rows,[rows[2]])
    assert.equal(a.usage.total,116)
    const other=rows.map(r=>({...r,score:5}))
    const c=await choose({...req,rows:other})
    assert.equal(c.source,'cache')
    assert.equal(c.rows[0],other[2])
    assert.equal(c.usage,undefined)
    assert.equal(calls,1)
    const newDeck=[rows[0],rows[1],entry(55,rows[2].unit.descriptionZh,{nameZh:'R3'})]
    const d=await choose({...req,rows:newDeck})
    assert.equal(d.source,'model')
    assert.equal(d.rows[0].unit.id,'55')
    assert.equal(budget.usage().calls,2)
  }finally{budget.close()}
})

test('refusal is valid, a bad model id and rate limit are not, no billing after cancel',async()=>{
  for (const [out,error]of [[()=>payload([]),null],[()=>payload([5]),/INVALID_REVIEW/],
    [()=>new Response('server-only reason',{status:429}),/PROVIDER_LIMIT/],
    [()=>new Response('Bearer accidental secret',{status:500}),/PROVIDER_UNAVAILABLE/]]){
    const budget=reviewBudget(':memory:')
    try{
      const choose=createReviewer({apiKey:key,budget,fetchImpl:async()=>out()})
      const ctl=new AbortController()
      ctl.abort()
      await assert.rejects(choose({...req,signal:ctl.signal}),{name:'AbortError'})
      assert.deepEqual((await choose({...req,rows:[]})).rows,[])
      assert.equal(budget.usage().calls,0)
      if(error)await assert.rejects(choose(req),error)
      else assert.deepEqual((await choose(req)).rows,[])
      assert.equal(budget.usage().calls,1)
    }finally{budget.close()}
  }
})

test('the usable state and requested dimensions must coexist on the same control',()=>{
  const input=entry(12,'用键盘填入三行文本')
  const locked={...input,facts:{examples:['Textarea isdisabled 3行','Button type=submit']}}
  const otherSize={...input,facts:{examples:['Textarea readonly 3行','Textarea 8行']}}
  const mixed={...input,facts:{examples:['Textarea disabled 3行','Textarea 3行']}}
  const question='能直接输入三行的组件'
  for(const card of [locked,otherSize])assert.equal(reviewPacket([card],question,'components',1).order.length,0)
  assert.equal(reviewPacket([mixed],question,'components',1).order.length,1)
  assert.equal(reviewPacket([locked],'看三行输入框的禁用状态','components',1).order.length,1)
})

test('the review packet respects explicit false values and keeps event names with their element',()=>{
  const one={...entry(1,'A booking field'),facts:{examples:['Field disabled=false type=date'],events:['change'],bindings:['ResizeObserver']}}
  const two={...entry(2,'Read-only field'),facts:{examples:['Field readonly type=date']}}
  const answer=reviewPacket([one,two],'找个可以直接输入的预约控件','components',2)
  assert.deepEqual(answer.order,[one])
  const body=answer.messages[1].content
  assert.match(body,/disabled=false/)
  assert.match(body,/change/)
  const disabled=reviewPacket([one,two],'想看只读状态的日期控件','components',2)
  assert.equal(disabled.order.length,2)
})

test('an edition type, a relevant section or a late clause can distinguish similar summaries',()=>{
  const website=entry(8,'内容简介。'+'介绍工作安排。'.repeat(22)+'打包后支持导入日程。',{channel:'curation'})
  const doc={...entry(9,'使用说明',{channel:'skills',kind:'design-document'}),
    facts:{format:'DESIGN.md',sections:['按钮规范','日程导入','https://invalid.example/content','private/path']}}
  const plan=reviewPacket([website,doc],'找说明怎么导入日程的文档','all',3)
  const view=plan.messages[1].content
  assert.match(view,/打包后支持导入日程/)
  assert.match(view,/日程导入/)
  assert.match(view,/DESIGN\.md/)
  assert.doesNotMatch(view,/private\/path|invalid\.example/)
})

test('released terminology and picture editing instructions are distinct types',()=>{
  const concept=entry(7,'页面在切换后逐渐显现',{channel:'atlas',kind:'atlas-term',nameEn:'Fade in'})
  const action={...entry(8,'调整对比度',{channel:'graphics'}),facts:{format:'图像编辑提示词'}}
  const msg=reviewPacket([action,concept],'how do I describe this effect','all',1).messages[1].content
  assert.match(msg,/Fade in/)
  assert.match(msg,/图像编辑提示词/)
})
