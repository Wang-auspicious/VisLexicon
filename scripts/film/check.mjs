import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {chapters,duration,filterSelection} from '../../src/lib/gallery-camera.js'
const base=process.argv[2]||'http://127.0.0.1:5199/'
const tag=process.argv[3]||'site'
const output='.local/film/'+tag
const readJson=async name=>JSON.parse(await readFile(new URL('../../src/assets/film/'+name+'.json',import.meta.url)))
const plan=await readJson('composer-plan')
const samples=await readJson('component-index')
const resources=await readJson('collection/index')
const globe=await readJson('globe')
assert.equal(new Set(samples.rows.map(row=>row.id)).size,20)
assert.equal(new Set(samples.rows.map(row=>row.file)).size,20)
assert.equal(filterSelection(samples.rows,3)[0].id,globe.id)
assert.ok(samples.rows.every(row=>row.source.startsWith('https://')))
assert.ok(resources.every(r=>r.prompt&&r.source&&r.publishedAt&&r.credit))
assert.deepEqual([0,1,2,3].map(level=>filterSelection(samples.rows,level).length),[20,9,6,1])
await mkdir('.local/film',{recursive:true})
const browser=await chromium.launch({channel:process.env.FILM_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const [name,width,height] of [['phone',390,844],['compact',320,640],['desktop',1440,900]]){
  const p=await browser.newPage({viewport:{width,height},colorScheme:name==='phone'?'dark':'light',reducedMotion:name==='desktop'?'no-preference':'reduce'})
  const errors=[]
  p.setDefaultTimeout(20000)
  p.on('pageerror',error=>{console.log(error.message);errors.push(error.message)})
  const shot=key=>p.screenshot({path:output+'-'+name+'-'+key+'.jpg',quality:91,timeout:45000})
  const button=label=>p.getByRole('button',{name:label,exact:true})
  const settle=async t=>p.waitForFunction(v=>Math.abs(+document.querySelector('.story-screen')?.dataset.time-v)<.045,t,{timeout:30000})
  const jump=async i=>{
    await p.locator('.story-controls select').selectOption(String(i))
    await settle(chapters[i][0])
  }
  const locate=async(x,y)=>{
    const b=await p.locator('.story-canvas').boundingBox()
    const mobile=b.width/b.height<1.06
    const w=mobile?820:1920,h=mobile?1160:1080,k=Math.min(b.width/w,b.height/h)
    return [b.x+b.width/2+k*(x-w/2),b.y+b.height/2+k*(y-h/2)]
  }
  await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000})
  await p.waitForSelector('.cover[data-state=ready]',{timeout:55000})
  await settle(chapters[0][0])
  assert.ok(await p.evaluate(()=>document.fonts.check('400 36px "Anthropic Serif"')))
  await shot('start')
  assert.equal(await p.locator('.vl-section-rail:visible').count(),0)
  await p.locator('.story-open').click()
  await settle(chapters[1][0])
  await shot('orbit')
  if(name==='desktop'){
    await p.mouse.move(630,435)
    await p.mouse.down()
    await p.mouse.move(1030,435,{steps:9})
    await p.mouse.up()
    await p.mouse.wheel(0,604)
    await p.waitForFunction(()=>+document.querySelector('.story-screen').dataset.time>7.4)
    await button('Pause motion').click()
  }
  console.log(name,'orbit and fonts OK')
  const mobile=name!=='desktop'
  for(const i of [2,3,4,5,6,7,8]){await jump(i);await shot('shot'+i)}
  const detail=p.locator('.film-detail')
  const frame=detail.frameLocator('iframe')
  const earth=frame.locator('canvas')
  await earth.waitFor()
  await p.waitForTimeout(500)
  const box=await earth.boundingBox()
  assert.ok(box.width>120&&Math.abs(box.height-box.width)<1)
  const before=await earth.screenshot()
  await shot('detail')
  assert.ok(await p.evaluate(()=>{
    const panel=document.querySelector('.film-detail .dtl-side').getBoundingClientRect()
    const tools=document.querySelector('.story-tools').getBoundingClientRect()
    return panel.bottom<=tools.top
  }))
  const x=box.x+box.width*.78,y=box.y+box.height*.49
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x-box.width*.52,y,{steps:8})
  await p.mouse.up()
  await p.waitForTimeout(360)
  const turned=await earth.screenshot()
  assert.ok(!before.equals(turned),'globe changed on drag')
  const tilt=detail.getByLabel('Tilt',{exact:true})
  await tilt.press('End')
  assert.equal(await tilt.inputValue(),'0.8')
  await p.waitForTimeout(320)
  assert.ok(!turned.equals(await earth.screenshot()),'globe changed with tilt')
  await shot('globe')
  await detail.getByRole('tab',{name:'Code',exact:true}).click()
  await detail.locator('.cv-toggle').nth(2).click()
  await detail.getByText(/CobeVariant/).first().waitFor()
  await shot('code')
  await detail.getByRole('tab',{name:'Preview',exact:true}).click()
  console.log(name,'globe, tilt and source OK')
  for(const i of [9,10]){await jump(i);await shot('shot'+i)}
  const agent=p.getByRole('textbox',{name:'Agent message',exact:true})
  assert.match(await agent.inputValue(),/Refine this composer/)
  assert.equal(await p.locator('.prompt-composer').count(),0)
  await agent.fill('/')
  assert.equal(await p.locator('.skill-menu button').count(),9)
  if(mobile){
    const menu=await p.locator('.skill-menu').boundingBox()
    const first=await p.locator('.skill-menu button').first().boundingBox()
    const footer=await p.locator('.story-instruction').boundingBox()
    assert.ok(menu.y+menu.height<=footer.y&&first.height>=39,'command menu fits above controls')
  }
  await shot('commands')
  await agent.fill('/taste-mo')
  await agent.press('Enter')
  assert.equal(await p.locator('.skill-chip').innerText(),'/taste-mode')
  await button('Add site reference').click()
  await p.locator('.skill-menu button').first().click()
  await shot('edit')
  await button('Send to agent').click()
  await settle(chapters[11][0])
  await shot('shot11')
  for(const i of [12,13,14]){await jump(i);await shot('shot'+i)}
  const prompt=p.getByRole('textbox',{name:'Prompt',exact:true})
  assert.equal(await prompt.getAttribute('placeholder'),'Ask anything')
  assert.equal(await prompt.inputValue(),'')
  assert.equal(await p.locator('.skill-chip,.film-agent').count(),0)
  const geometry=await p.locator('.prompt-composer').evaluate(el=>{
    const root=el.getBoundingClientRect()
    return [el,...['textarea','.prompt-composer__attach','.prompt-composer__mic','.prompt-composer__send'].map(s=>el.querySelector(s))].map(node=>{
      const r=node.getBoundingClientRect()
      return [r.x-root.x,r.y-root.y,r.width,r.height].map(x=>Math.round(x*560/root.width))
    })
  })
  assert.deepEqual(geometry,plan.nodes.map(n=>[n.x,n.y,n.w,n.h]))
  await button('Try voice example').click()
  assert.equal(await prompt.inputValue(),'Interactive globe')
  await button('Send message').waitFor()
  await prompt.fill('')
  await button('Try dictation example').click()
  assert.equal(await prompt.inputValue(),'Image slider')
  await prompt.fill('')
  await button('Attach file').click()
  assert.equal(await p.locator('.composer-menu button').count(),3)
  await shot('plus')
  const choice=p.waitForEvent('filechooser')
  await button('Attach a file').click()
  await (await choice).setFiles({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from('Example')})
  await button('Remove attachment').click()
  await prompt.fill('Find a photo slider.')
  await shot('typed')
  await jump(15);await shot('ruler')
  await jump(16);await shot('layers')
  const select=p.getByLabel('Inspect a layer',{exact:true})
  const panel=p.locator('.film-inspector')
  for(const [key,x,y] of (mobile?
    [['surface',394,927],['field',382,779],['attachment',192,674],['mic',597,421]]:
    [['surface',944,913],['field',925,752],['attachment',645,656],['mic',1226,344]])){
    await p.mouse.click(...await locate(x,y))
    await panel.waitFor()
    assert.equal(await panel.getAttribute('data-layer'),key)
    await button('Close inspector').click()
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  }
  const send=await locate(mobile?645:1291,mobile?258:161)
  await p.mouse.click(...send)
  await panel.waitFor()
  assert.equal(await panel.getAttribute('data-layer'),'send')
  console.log(name,'direct activation',await panel.getAttribute('data-layer'))
  await panel.waitFor()
  for(const label of ['Button size','Corner radius','Icon size']){
    const range=panel.getByLabel(label,{exact:true})
    await range.press(label==='Corner radius'?'Home':'End')
  }
  await p.getByRole('switch',{name:'Loading'}).click()
  await shot('send')
  const sep=p.getByLabel('Separation',{exact:true})
  await sep.press('Home')
  assert.equal(await sep.inputValue(),'0')
  await p.getByLabel('Tilt',{exact:true}).press('End')
  await select.selectOption('field')
  await shot('field')
  await button('Close inspector').click()
  console.log(name,'composer and layers OK')
  for(const i of [17,18,19,20,21,22,23,24,25,26,27]){
    await jump(i)
    await shot('shot'+i)
    if(i>=19&&i<=21){
      const index=i-18
      await p.mouse.click(...await locate(mobile?410:1515,mobile?747:540))
      const modal=p.locator('dialog.prompt-study')
      await modal.waitFor()
      assert.equal(await modal.locator('h2').textContent(),resources[index].title)
      assert.equal(await modal.locator('p').textContent(),resources[index].prompt)
      assert.equal(await modal.locator('a').getAttribute('href'),resources[index].source)
      if(i===20)await shot('prompt')
      await p.keyboard.press('Escape')
      await modal.waitFor({state:'detached'})
    }
    if(i===18){
      const row=await locate(mobile?375:226,mobile?221:647)
      await p.mouse.click(...row)
      await settle(chapters[19][0])
      await p.mouse.click(...row)
      await settle(80.78)
      await p.mouse.click(...row)
      await settle(chapters[23][0])
      await p.mouse.click(...await locate(mobile?375:226,mobile?69:433))
      await settle(80.78)
      console.log(name,'forward and reverse menu OK')
    }
    if(i===22){
      for(const [index,t] of [80.78,82.74,84.56].entries()){
        await p.getByLabel('Slide technique').selectOption(String(index))
        await settle(t)
        await shot('technique'+index)
      }
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  const compare=p.getByLabel('Compare page designs')
  await compare.press('End')
  await p.mouse.move(width*.5,height*.5)
  await p.mouse.down()
  await p.mouse.move(width*.68,height*.5,{steps:5})
  await p.mouse.up()
  assert.ok(Number(await compare.inputValue())>.5&&Number(await compare.inputValue())<1)
  await compare.press('Home')
  await p.mouse.move(width*.5,height*.5)
  await p.mouse.down()
  await p.mouse.move(width*.33,height*.5,{steps:5})
  await p.mouse.up()
  assert.ok(Number(await compare.inputValue())>0&&Number(await compare.inputValue())<.5)
  await jump(28)
  await shot('archive')
  await jump(29)
  await shot('outro')
  assert.deepEqual(errors,[])
  console.log('Scenes OK',name)
  if(name!=='compact'&&!process.argv.includes('--layout')){
    await p.locator('.cover-watch').click()
    const v=p.locator('.cover-theater video')
    await p.waitForFunction(()=>document.querySelector('.cover-theater video')?.currentTime>.1)
    console.log('film',await v.evaluate(el=>[el.duration,el.currentTime,el.muted,el.videoWidth]))
    assert.ok(Math.abs(await v.evaluate(el=>el.duration)-duration)<.02)
    assert.deepEqual(await v.evaluate(el=>[el.videoWidth,el.videoHeight]),[1920,1080])
    await v.evaluate(el=>{el.currentTime=59.8})
    await p.waitForFunction(()=>!document.querySelector('video.cover-theater, .cover-theater video').seeking)
    await shot('video')
    await p.keyboard.press('Escape')
    await v.waitFor({state:'detached'})
  }
  await p.locator('.cover-browse').click()
  assert.ok(Math.abs(await p.locator('#library').evaluate(el=>el.getBoundingClientRect().top-document.querySelector('.nav').offsetHeight))<5)
  assert.ok(resources.every(row=>row.prompt&&row.href))
  await p.close()
}
}finally{await browser.close()}
