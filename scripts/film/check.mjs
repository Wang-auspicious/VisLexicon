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
assert.deepEqual([0,1,2].map(level=>filterSelection(samples.rows,level).length),[12,5,1])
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
  for(const i of [2,3,4,5,6,7]){
    await jump(i);await shot('shot'+i)
    if(i===4){
      await p.mouse.click(...await locate(mobile?158:340,365))
      await p.locator('.component-study img').waitFor()
      await button('Close preview').click()
    }
  }
  const strength=p.getByLabel('Hover strength',{exact:true})
  await strength.press('End')
  assert.equal(await strength.inputValue(),'1')
  await button('Close inspector').click()
  await p.mouse.move(width*.46,height*.43)
  await shot('focus')
  console.log(name,'lens OK')
  for(const i of [8,9,10,11,12,13]){await jump(i);await shot('shot'+i)}
  const prompt=p.getByRole('textbox',{name:'Prompt',exact:true})
  assert.equal(await prompt.getAttribute('placeholder'),'Ask anything')
  assert.equal(await prompt.inputValue(),'')
  await prompt.fill('/')
  assert.equal(await p.locator('.skill-menu button').count(),9)
  await shot('commands')
  await prompt.fill('/taste-mo')
  await prompt.press('Enter')
  assert.equal(await p.locator('.skill-chip').innerText(),'/taste-mode')
  if(!mobile){
    const geometry=await p.locator('.prompt-composer').evaluate(el=>{
      const root=el.getBoundingClientRect()
      return [el,...['textarea','.skill-chip','.prompt-composer__attach','.prompt-composer__send'].map(s=>el.querySelector(s))].map(node=>{
        const r=node.getBoundingClientRect()
        return [r.x-root.x,r.y-root.y,r.width,r.height].map(Math.round)
      })
    })
    assert.deepEqual(geometry,plan.nodes.map(n=>[n.x,n.y,n.w,n.h]))
  }
  await button('Add site reference').click()
  await p.locator('.skill-menu button').first().click()
  await shot('edit')
  await jump(14);await shot('ruler')
  await jump(15);await shot('layers')
  const select=p.getByLabel('Inspect a layer',{exact:true})
  const panel=p.locator('.film-inspector')
  for(const [key,x,y] of (mobile?
    [['surface',410,846],['field',400,716],['command',235,608],['attachment',247,508]]:
    [['surface',944,811],['field',946,677],['command',710,565],['attachment',717,484]])){
    await p.mouse.click(...await locate(x,y))
    await panel.waitFor()
    assert.equal(await panel.getAttribute('data-layer'),key)
    await button('Close inspector').click()
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  }
  const send=await locate(mobile?642:1292,mobile?344:284)
  await p.mouse.click(...send)
  await panel.waitFor()
  assert.equal(await panel.getAttribute('data-layer'),'send')
  console.log(name,'direct activation',await panel.getAttribute('data-layer'))
  await panel.waitFor()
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
  for(const i of [16,17,18,19,20,21,22,23,24,25,26]){
    await jump(i)
    await shot('shot'+i)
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
  await jump(27)
  await shot('outro')
  assert.deepEqual(errors,[])
  console.log('Scenes OK',name)
  if(name!=='compact'&&!process.argv.includes('--layout')){
    await p.locator('.cover-watch').click()
    const v=p.locator('.cover-theater video')
    await p.waitForFunction(()=>document.querySelector('.cover-theater video')?.currentTime>.1)
    console.log('film',await v.evaluate(el=>[el.duration,el.currentTime,el.muted,el.videoWidth]))
    assert.ok(Math.abs(await v.evaluate(el=>el.duration)-duration)<.02)
    await v.evaluate(el=>{el.currentTime=59.8})
    await p.waitForFunction(()=>!document.querySelector('video.cover-theater, .cover-theater video').seeking)
    await shot('video')
    await p.keyboard.press('Escape')
    await v.waitFor({state:'detached'})
  }
  await p.locator('.cover-browse').click()
  assert.ok(Math.abs(await p.locator('#library').evaluate(el=>el.getBoundingClientRect().top-document.querySelector('.nav').offsetHeight))<5)
  assert.equal(resources.length,12)
  await p.close()
}
}finally{await browser.close()}
