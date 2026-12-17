import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderMatches, planSearch } from '../src/lib/search-relevance-spoken.js'
import { componentRequests, createSpokenIndex, deferSpokenIndex } from '../src/lib/spoken-search.js'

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

test('an action needs its object and must beat an incidental action',()=>{
  for (const [text, expected] of [
    ['目录里的文件可以拽到上层文件夹','fileTree'],
    ['把本地文件拖到这里松手上传','drop'],
    ['上传照片后用鼠标裁一块下来','crop'],
    ['想给收到的消息回一个表情','reaction'],
    ['我要复选表里好几行做批量编辑','selectRows'],
    ['这几张卡片左右滑动浏览','carousel'],
    ['卡片像探探那样往右划','swipeCards'],
    ['希望有条横线提示读到文章的百分之几','reading'],
    ['有个开关可以切换按月和按年订阅','pricing'],
    ['骑手还要多久送到','order'],
    ['离开售还剩多少分钟','countdown'],
    ['相册里的图片有高有低能排得紧凑些','masonry'],
    ['滚动时让侧栏自动选中当前章节','navIndex'],
    ['聊天里还有人在打字，旁边会显示三个小点','typingStatus'],
  ])assert.equal(planSearch(text).subject,expected,text)
  for(const phrase of ['高亮','头像','目录','顺序','输入','消息']) {
    assert.ok(!['tour','presence','breadcrumb','reorder','completeInput','reaction'].includes(planSearch(phrase).subject))
  }
})

test('preference evidence stays with the requested object, not a generic tag',()=>{
  const rows=[
    row('plain','Avatar',{12:'online status 绿色'}),
    row('dot','Avatar With Status Indicator'),
    row('status','Status Badge'),
    row('notification','Notification Center'),
    row('message','Message Bubble Reactions'),
    row('single','Table Single Select'),
    row('bulk','Table Multi Select'),
  ]
  assert.equal(rank('头像旁放个小点表示在线',rows)[0],'dot')
  assert.equal(rank('长按消息可以加表情',rows)[0],'message')
  assert.equal(rank('表格里勾几行一次批量处理',rows)[0],'bulk')
})

test('scoped drawer cards use the same evidence as search and retain page boundaries',async()=>{
  const rows=[row('one','Liquid Glass Carousel'),row('two','Carousel'),row('other','Carousel Site',{1:'curation',8:'curated-site'})]
  const index=createSpokenIndex({version:'unit',size:5,
    subjects:{carousel:{url:'group',details:'components',related:'sites',count:3}},
    preview:{carousel:rows},cardPreviews:{one:['slider','/shots/{id}.jpg','image',['gallery']]},
  },async url=>({version:'unit',topic:'carousel',...{
    group:{rows},components:{details:rows.slice(0,2).map(([id])=>[id,{tags:[],codeResource:{id}}])},
    sites:{details:[['other',{tags:['website'],entryId:'entry'}]]},
  }[url]}))
  const requests=[]
  const run=componentRequests(async(path,payload)=>{requests.push([path,payload]);return null},index)
  const prepare='/api/discovery/prepare'
  const signal=new AbortController().signal
  const payload={scope:'all',query:'多张照片左右滑，带磨砂玻璃',limit:1}
  const first=await run(prepare,payload,signal)
  const preview=index.previewCards(planSearch(payload.query,'all'))
  assert.equal(preview[0].id,first.units[0].id)
  assert.equal(preview[0].previewUrl,'/shots/one.jpg')
  assert.equal(first.units[0].codeResource.id,'one')
  assert.equal(first.matchCount,3)
  assert.equal(first.retrievalMode,'subject')
  const tail=await run('/api/discovery/page?scope=all&token='+first.refineToken+'&offset=1&limit=5',null,signal)
  assert.deepEqual(tail.units.map(u=>u.id),['two','other'])
  assert.equal(tail.units[1].entryId,'entry')
  const sites=await run(prepare,{...payload,scope:'curation'},signal)
  assert.deepEqual(sites.units.map(u=>u.id),['other'])
  assert.equal(requests.length,0)
  await run(prepare,{...payload,allowedIds:['two']},signal)
  await run(prepare,{...payload,filters:{region:'other'}},signal)
  await run(prepare,{...payload,theme:'image'},signal)
  assert.equal(requests.length,3)
})

test('natural formatting, controls and passive samples keep distinct meanings',()=>{
  assert.equal(planSearch('表格底部跳到第 17 页').subject,'pagination')
  assert.equal(planSearch('手机下方的分享菜单里有取消选项').subject,'drawer')
  assert.equal(rank('想调颜色的透明度',[row('passive','Color Swatch Transparency'),row('input','Color Picker With Transparent Value')])[0],'input')
  assert.equal(rank('看包裹物流到哪一步',[row('order','AI Order Status'),row('delivery','Delivery Tracker')])[0],'delivery')
})

test('opening and an immediate input share one request and recover from a failed preload',async()=>{
  let calls=0,resolve
  const engine={preview:()=>['hit'],search:async()=>['result']}
  const deferred=deferSpokenIndex(()=>{
    calls++
    if(calls===1)return Promise.reject(Error('retry'))
    return new Promise(done=>{resolve=done})
  })
  await assert.rejects(deferred.prepare(),/retry/)
  const warm=deferred.prepare(),ctrl=new AbortController()
  const pending=deferred.search({})
  const obsolete=deferred.search({},ctrl.signal)
  assert.deepEqual(deferred.preview({}),[])
  ctrl.abort()
  resolve(engine)
  await warm
  assert.deepEqual(await pending,['result'])
  await assert.rejects(obsolete,{name:'AbortError'})
  assert.deepEqual(deferred.preview({}),['hit'])
  assert.equal(calls,2)
})

test('named detail groups preserve IDs and cannot silently cross a source filter',async()=>{
  const card={id:'sample',nameZh:'Example Item',codeResource:{id:'sample',sourceId:'sample-kit'}}
  const index=createSpokenIndex({version:1,prepared:['named']},async()=>({version:1,topic:'prepared',details:[[card.id,card]]}))
  const plan={names:[{id:card.id}]}
  assert.equal((await index.search(plan,undefined,{source:'sample-kit'}))[0].id,card.id)
  assert.deepEqual(await index.search(plan,undefined,{source:'other'}),[])
  await assert.rejects(index.search({names:[{id:'missing'}]}),/Missing named/)
})

test('a website within an interaction is different from a website to browse',()=>{
  const input=planSearch('站点底部的图标碰到鼠标时会放大')
  assert.equal(input.channel,'components')
  assert.equal(input.subject,'dock')
  assert.equal(planSearch('我想看一个轮播组件库的官网').channel,'curation')
  assert.equal(planSearch('网站顶部按下快捷键呼出搜索，这个叫什么术语').channel,'atlas')
  const examples=[row('size','Rating Size Table'),row('stars','Star Rating'),row('readonly','Star Rating Readonly')]
  assert.equal(rank('用户可以点五颗星来打分',examples)[0],'stars')
})

test('a joined resource preserves card evidence and order without fetching a second document',async()=>{
  const one=row('clip','发丝抠图',{1:'graphics',8:'creative-resource'})
  const meta={descriptionZh:'完整说明',tags:['发丝'],previewUrl:'/asset'}
  const calls=[]
  const reader=async url=>{
    calls.push(url)
    return {version:1,topic:'graphics',entries:[[one,meta]]}
  }
  const engine=createSpokenIndex({version:1,subjects:{graphics:{url:'full',count:1,joined:true,related:'combined'}}},reader)
  const list=await engine.search(planSearch('想把人像的头发丝抠出来'),undefined,{})
  assert.deepEqual(calls,['combined'])
  assert.equal(list[0].descriptionZh,meta.descriptionZh)
  assert.equal(list[0].previewUrl,meta.previewUrl)
  assert.equal(list[0].id,one[0])
})

test('resizing uses layout context and distinguishes two panels from two images',()=>{
  assert.equal(planSearch('把代码区跟预览区并列，能拉宽其中一个吗').subject,'resizer')
  assert.equal(planSearch('编辑器和输出并排，拖动调比例').subject,'resizer')
  assert.equal(planSearch('照片跟原图放一起，划过中间的分割线看区别').subject,'compare')
})
test('full card queries use complete object evidence and can recover the full inventory',async()=>{
  const one=row('a','发丝抠图',{1:'graphics',8:'creative-resource'})
  const two=row('b','主体抠图',{1:'graphics',8:'creative-resource'})
  const facet={url:'topic',related:'focus',joined:true,count:1}
  const manifest={version:1,subjects:{graphics:{url:'base',joined:true,related:'all',count:2,facets:{cue0:facet}}}}
  const requests=[]
  const index=createSpokenIndex(manifest,async name=>{
    requests.push(name)
    const rows=name==='focus'?[one]:[one,two]
    return {version:1,topic:'graphics',entries:rows.map(r=>[r,{tags:[],resourceType:r[0]}])}
  })
  const x=await index.search(planSearch('头发丝抠图'),undefined,{})
  assert.deepEqual(requests,['focus'])
  assert.deepEqual(x.map(u=>u.resourceType),['a'])
  const other=await index.search(planSearch('头发丝抠图，不要发丝抠图'),undefined,{})
  assert.deepEqual(requests,['focus','all'])
  assert.deepEqual(other.map(u=>u.resourceType),['b'])
})

test('separate spatial clauses describe a shared divider, not a screen edge swipe',()=>{
  for (const q of ['左侧导航，右侧显示详情，想拉中间调宽度','工具区放下面，画布在上面，有根分隔条能拖着改高度','代码跟画布要能拖中间那条线改变比例','right preview and left code editor with adjustable width']) {
    assert.equal(planSearch(q).subject,'resizer',q)
  }
  assert.equal(planSearch('修图前后放在左边和右边，拖中间的线看区别').subject,'compare')
})
test('explicitly disabling a requested behavior cannot boost its relevance',()=>{
  const choices=[row('no','No Drag Dropzone View'),row('ok','File Dropzone'),row('disabled','File Upload Disabled')]
  assert.deepEqual(rank('拖文件进框，放手就传',choices),['ok'])
  assert.equal(rank('File Upload Disabled',choices)[0],'disabled')
})

test('combines actions and their outcomes independently of clause order',()=>{
  for(const [query,subject] of [
    ['日历里点三号和七号，把之间整段标亮', 'rangeDate'],
    ['Pick Monday through Thursday and highlight the days in between','rangeDate'],
    ['收到的几个数字一起粘进去，每个框填一个','otp'],
    ['文章越往后看，那根横杠也越长','reading'],
    ['文档往这个区域一丢就开始传','drop'],
    ['内容出来之前用会发亮的占位条','skeleton'],
    ['往一旁甩掉最上面那张卡，露出下面的','swipeCards'],
    ['按住照片中线拖开比较两边变化', 'compare'],
    ['不需要返回顶端按钮，给我带自动播放的相册轮播','carousel'],
    ['复制链接成功以后弹个提示','toast'],
  ])assert.equal(planSearch(query).subject,subject,query)
})

test('use title evidence for an action, never borrow an incidental tag',()=>{
  for(const [q,id,a,b] of [
    ['帐号输入栏想一键清除文字','clear','Input With Clear Button','Date Input Clear Section Mode'],
    ['光标挪到头像上弹出用户资料','profile','Avatar With Hover Card','Avatar Stack Hover'],
    ['滚了好久想按一次就跳回页首','top','Back To Top Button','Affix Top Button'],
    ['还在加载时灰色占位块上面有一道亮光','shine','Skeleton Shimmer','Skeleton'],
    ['图片一组一组地左右滑，想做成冰透的质感','glass','Liquid Glass Carousel','Image Carousel'],
  ]){
    assert.equal(rank(q,[row('wrong',b,{9:1000,12:a}),row(id,a,{9:5})])[0],id,q)
  }
  assert.notEqual(planSearch('给头像加个在线小绿点').subject,'card')
  assert.notEqual(planSearch('把右上角的按钮固定在顶部').subject,'carousel')
  assert.notEqual(planSearch('这周四做个民宿的海报生成提示词').subject,'rangeDate')
})

test('numeric entry should prefer evidence of focus movement to static slot layout',()=>{
  const choices=[row('layout','Separated OTP Input'),row('entry','OTP Input',{4:'焦点自动前进，退格可以修改上一位'})]
  assert.equal(rank('短信里的数字分开填在小格子里',choices)[0],'entry')
  assert.equal(rank('Separated OTP Input',choices)[0],'layout')
})

test('distinguish keyboard actions from lighting effects and live messages from animated titles',()=>{
  for (const [q,subject] of [
    ['对面客服还在打字的时候能有点提示吗','typingStatus'],
    ['聊天时让另一端看到我在输字','typingStatus'],
    ['下载量从0翻到实际的数值','counter'],
    ['营收数字一位一位往上跳','counter'],
    ['计费金额从零开始增长到结算数字','counter'],
    ['想让合作客户的图标无休止地穿过画面','marquee'],
    ['客户品牌横排，接连从屏幕旁边经过','marquee'],
  ]) assert.equal(planSearch(q).subject,subject,q)
  assert.notEqual(planSearch('登录时有一个倒计时，从60秒到0').subject,'counter')
  const options=[row('light','Spotlight Card'),row('keys','Command Palette')]
  assert.equal(rank('按 Ctrl K 呼出面板搜索',options)[0],'keys')
  assert.equal(rank('Spotlight Card',options)[0],'light')
})

test('two visual states plus a divider mean comparison, not the upload action',()=>{
  for (const q of [
    '换背景前跟换好后都放在一张图上，拉开看变化',
    '能拖动中间那条线看照片导入之前和调色之后的差别吗',
    '上传之前跟压缩之后两张照片，分开看清楚一点',
    'Slide a divider across the photo to compare the original and edited versions',
  ]) assert.equal(planSearch(q).family,'compare',q)
  for(const q of [
    '把文件拖到上传框里，完成后给个提示',
    '照片先拖过来，上传前把文件名显示出来',
    '每次上传之前都要提示一下允许什么文件类型',
  ]) assert.notEqual(planSearch(q).family,'compare',q)
  assert.equal(planSearch('两张图叠一起拉分界线来回看，叫什么名字').channel,'atlas')
})

test('an incidental label cannot override a real action or the user’s exclusion',()=>{
  const drawers=[row('left','Drawer Left'),row('right','Drawer Right'),row('bottom','Bottom Sheet')]
  assert.equal(rank('从右侧滑出来的抽屉',drawers)[0],'right')
  assert.equal(rank('从左侧滑出来的抽屉',drawers)[0],'left')
  const rows=[row('logos','Logos Marquee',{4:'Logos Marquee 折叠与轮播容器，支持悬停反馈'}),row('other','Vertical Marquee'),row('gallery','Logo Carousel')]
  assert.equal(rank('客户的 logo 横向滚过去，不要轮播',rows)[0],'logos')
  assert.ok(!rank('客户的 logo 横向滚过去，不要轮播',rows).includes('gallery'))
  assert.equal(planSearch('相册里点按缩略图，点击以后看全屏大图').family,'lightbox')
  assert.equal(planSearch('白板里的大图需要缩放和平移').family,'zoomMap')
  assert.equal(rank('拖动一条分割线比较原图和修完的图片',[row('still','CTA Split Image'),row('real','Compare Slider')])[0],'real')
})

test('an explicit action uses only supported cards and recovers the full subject for other sources',async()=>{
  const clear=row('clear','Clear Input Field'), other=row('other','Other Input')
  const meta={componentType:'input',codeResource:{sourceId:'one'}}
  const release={version:'current',subjects:{input:{count:2,url:'full',details:'details'}}}
  const plan=planSearch('搜索框旁边放个清空按钮，方便一次清除','components')
  const calls=[]
  const read=async name=>{
    calls.push(name)
    return {version:'current',topic:'input',rows:[clear,other],details:[['clear',meta],['other',{codeResource:{sourceId:'two'}}]]}
  }
  const create=version=>createSpokenIndex(release,read,{
    '../search-snapshot/actions/input.json':async()=>({version,topic:'input',entries:[[clear,meta]]}),
  })
  const ids=rows=>rows.map(r=>r.id)
  assert.deepEqual(ids(await create('current').search(plan,null,{})),['clear'])
  assert.deepEqual(calls,[])
  assert.deepEqual(ids(await create('current').search(plan,null,{source:'two'})),['other'])
  assert.deepEqual(calls,['full','details'])
  assert.deepEqual(ids(await create('current').search(planSearch('输入框','components'),null,{})).sort(),['clear','other'])
  assert.deepEqual(ids(await create('stale').search(plan,null,{})).sort(),['clear','other'])
})

test('bind a selection to the words being changed before considering an incidental color',()=>{
  for (const text of ['在段落里圈一行字，想改字号和颜色','鼠标选两句，在哪里调粗体和文字颜色','highlight a paragraph and set color or bold']) {
    assert.equal(planSearch(text).family,'formatText',text)
  }
  assert.equal(planSearch('给画笔选一个颜色，可以调饱和度').family,'colorPicker')
})
test('a physical page turn and a slideshow need different evidence',()=>{
  const deck=[row('strip','Cover Carousel',{1:'ppt',3:'封面轮播'}),row('spread','Book seam',{1:'ppt',3:'书脊翻过跨页'})]
  assert.equal(rank('PPT 封面想要像纸质书那样翻开',deck)[0],'spread')
  assert.equal(rank('PPT 封面做自动轮播',deck)[0],'strip')
})
