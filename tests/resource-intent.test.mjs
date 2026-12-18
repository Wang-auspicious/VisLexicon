import test from 'node:test'
import { attachTerms } from '../src/lib/resource-terms.js'
import assert from 'node:assert/strict'
import { rankResources } from '../src/lib/resource-search.js'
import { resourceIntent, resourceTarget } from '../src/lib/resource-query.js'
import { revisePrompts, mergeImageDetail } from '../src/lib/prompt-revisions.js'
import { imageResourcePresentation } from '../src/lib/image-prompts.js'

const card = (id, category, zh, fields={}) => ({ id, category, zh, en: id.replaceAll('-', ' '), ...fields })
const ids = (items, query) => rankResources(items, query).map(hit=>hit.unit.id)
const text = 'word '.repeat(90)
test('a document request can mention the publisher of a chart style', () => {
  const list = [
    card('notes','design','图文分栏规范'),
    card('frontend','design','前端体验设计',{ document:{ fileName:'SKILL.md', repository:'Anthropic/examples' } }),
    card('series','science','前端图表', {styleZh:resourceIntent('Anthropic').style}),
  ]
  assert.deepEqual(ids(list, 'Anthropic 前端 Skill'), ['frontend'])
  assert.deepEqual(ids(list, 'Anthropic 图表'), ['series'])
  assert.equal(resourceTarget('all', 'Anthropic 的前端设计 Skill').theme, 'design')
})

test('motion can affect a foreground object over a fixed picture', () => {
  const list = [
    card('spin','graphics','旋转文字遮罩',{recipe:{motion:true}}),
    card('still','graphics','静止照片贴图',{recipe:{motion:false}}),
  ]
  assert.deepEqual(ids(list,'AE 字母旋转，照片保持静止'),['spin'])
  assert.deepEqual(ids(list,'照片贴图，不要动效'),['still'])
  assert.deepEqual(ids(list,'静态照片贴图，不用 AE'),['still'])
})

test('a local effect is retrieved by object and operation together', () => {
  const list = [
    card('stats','ppt','指标对照 · 逐项推近'),
    card('card','ppt','产品卡片 · 移框定位'),
    card('other','ppt','其他流程 · 局部浮起'),
    card('details','ppt','产品卡片 · 局部浮起'),
  ]
  assert.equal(ids(list,'PPT 每张产品卡片讲到时稍微抬起来')[0], 'details')
  assert.equal(ids(list,'产品卡片用一个细框来回切换')[0], 'card')
})

test('a shared preview counts once in topical results and both records remain addressable', () => {
  const a = card('study-a','image','春季山花特写',{visualGroup:'spring'})
  const b = card('study-b','image','春季山花全景',{visualGroup:'spring'})
  const c = card('study-c','image','春季山花素描')
  const list = [a,b,c]
  assert.deepEqual(ids(list,'春季山花'),['study-a','study-c'])
  assert.deepEqual(ids(list,b.zh),['study-b'])
  assert.deepEqual(ids(list,b.id),['study-b'])
  assert.deepEqual(ids(list,'"春季山花"'),['study-a','study-b','study-c'])
})

test('multi-word body evidence can beat an isolated term in a title', () => {
  const list = [card('dune','image','海岸风光'),card('sky','image','海岸画册',{searchPassage:text+'海岸的堤坝旁出现小船和帆布篷'})]
  assert.equal(ids(list,'海岸 小船 帆布篷')[0],'sky')
  assert.equal(ids(list,'小船 帆布篷')[0],'sky')
})

test('bilingual revisions preserve order, do not reinsert a retired item and display both states', () => {
  const rows = [{id:'intro'},{id:'work',chunk:6}]
  const edit = {id:'work',titleZh:'纸上的岛屿',titleEn:'A paper island',prompt:'保留水岸线。',promptEn:'Keep the water line.',
    comparison:{kind:'separate',before:'coast.webp',after:'paper.webp'},chunk:3}
  const [,item]=revisePrompts(rows,[edit,{...edit,id:'gone'}])
  assert.deepEqual(revisePrompts(rows,[edit,{...edit,id:'gone'}]).map(r=>r.id),['intro','work'])
  assert.equal(item.chunk,undefined)
  assert.deepEqual(imageResourcePresentation(item).images.map(r=>r.src),['coast.webp','paper.webp'])
  assert.equal(rows[1].chunk,6)
  assert.throws(()=>revisePrompts(rows,[edit,edit]))
  assert.throws(()=>revisePrompts(rows,[{...edit,promptEn:''}]))
})

test('an archived body cannot revert a published label, preview or topic', () => {
  const archived = {id:'item', titleZh:'Archive', preview:'old.webp', prompt:'Body', originalDocument:{fileName:'SKILL.md'}}
  const published = {id:'item',titleZh:'Current',preview:'new.webp',chunk:1}
  const full = mergeImageDetail(published,archived)
  assert.equal(full.titleZh,published.titleZh)
  assert.equal(full.preview,published.preview)
  assert.equal(full.prompt,archived.prompt)
  assert.equal(full.originalDocument,archived.originalDocument)
  assert.equal(mergeImageDetail(published,{...archived,id:'different'}),published)
  assert.equal(mergeImageDetail(published,null),published)
})

test('vocabulary is tied to exact items or to both lesson facets without expanding the topic list',()=>{
  const grid=card('grid','ppt','网格 · 标记',{lesson:{base:'cells',op:'marker'}})
  const other=card('other','ppt','网格 · 位移',{lesson:{base:'cells',op:'pan'}})
  const third=card('third','ppt','照片 · 标记',{lesson:{base:'photo',op:'marker'}})
  const note=card('note','design','控制台')
  let reads=0
  Object.defineProperty(grid,'agentPromptZh',{get(){reads++;return 'data'}})
  const list=attachTerms([grid,other,third,note],{
    entries:{note:'业务看板'}, objects:{cells:'纸格',photo:'相片'},actions:{marker:'小书签',pan:'横向拖动'},
  })
  assert.equal(ids(list,'纸格 小书签')[0],'grid')
  assert.equal(ids(list,'PPT 纸格 横向拖动')[0],'other')
  assert.equal(ids(list,'业务看板')[0],'note')
  assert.deepEqual(ids(list,'"纸格"'),[])
  assert.equal(reads,0)
  assert.equal(list[0].agentPromptZh,'data')
  assert.equal(grid.lookupTerms,undefined)
  assert.ok(!JSON.stringify(list).includes('纸格'))
})

test('close alternatives do not fill the first page with a single base lesson',()=>{
  const variants=Array.from({length:10},(_,j)=>card('var'+j,'ppt','日程安排细节'+j,{lesson:{base:'agenda',op:String(j)}}))
  const independent=card('w','ppt','日程安排范围',{lesson:{base:'budget',sheet:{}}})
  const hits=ids([...variants,independent],'日程安排')
  assert.ok(hits.indexOf('w')>=0 && hits.indexOf('w')<=2)
  assert.equal(hits.length,11)
  assert.equal(ids([...variants,independent],'var6')[0],'var6')
})

test('a negative constraint must be a clause, not part of 别的 or 特别',()=>{
  assert.equal(resourceIntent('特别适合答辩的版式').preferred[0],'ppt')
  assert.equal(resourceIntent('有没有别的办法比较不同成本').negatives.length,0)
  assert.equal(resourceIntent('PPT 别用动画').motion,false)
})

test('the direction of an edit and its output medium survive expansion',()=>{
  const list=[card('create','graphics','做出彩色摩尔纹'),card('repair','graphics','去除摩尔纹'),
    card('letters','graphics','波浪文字',{recipe:{key:'wave',letter:true,motion:true}}),
    card('still','graphics','波浪文字静帧',{recipe:{key:'stills',letter:true,motion:false}})]
  assert.equal(ids(list,'PS 帮我去掉照片里摩尔纹')[0],'repair')
  assert.equal(ids(list,'PS 制作摩尔纹')[0],'create')
  assert.deepEqual(ids(list,'AE 波浪文字'),['letters'])
  assert.deepEqual(ids(list,'PS 波浪文字'),['still'])
})

test('a long unrelated request cannot be satisfied by an incidental two-letter match',()=>{
  const rows=[
    card('guide','design','设备页面',{searchPassage:'连接状态由蓝牙和刷新进度组成'}),
    card('one','design','地铁路线图',{searchPassage:'展示列车到站时刻'}),
  ]
  assert.deepEqual(ids(rows,'一种智能蓝牙电饭锅哪里买'),[])
  assert.deepEqual(ids(rows,'我要预约下周五的车票'),[])
  assert.equal(ids(rows,'地铁路线图')[0],'one')
  assert.equal(ids(rows,'"列车到站时刻"')[0],'one')
})


test('an ordinary transaction is different from quoted copy or a control in a design',()=>{
  for(const question of ['附近的医院','怎么退款','这款耳机多少钱','查一下明天成都的天气','服务中心的电话']){
    assert.equal(resourceIntent(question).transactions,true,question)
  }
  for(const brief of ['想看在线下单按钮的禁用状态','右侧留一行填保修电话','“怎么退款”','在底部加个区域放客服电话','上方显示今日黄金价格','预约机票的表单示例']){
    assert.equal(resourceIntent(brief).transactions,false,brief)
  }
})
