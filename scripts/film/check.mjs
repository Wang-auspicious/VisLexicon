import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('.local/film',{recursive:true})
const browser=await chromium.launch({channel:process.env.FILM_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
const base=process.argv[2]||'http://127.0.0.1:5173/'
const tag=process.argv[3]||'live'
const out='.local/film/'+tag
try {
for(const [name,width,height] of [['desktop',1440,900],['phone',390,844],['compact',320,640]]) {
  const p=await browser.newPage({viewport:{width,height},reducedMotion:name==='desktop'?'no-preference':'reduce',colorScheme:name==='phone'?'dark':'light'})
  const shot=key=>p.screenshot({path:out+'-'+key+'.jpg',quality:90,timeout:45000})
  p.on('pageerror',e=>console.log('page error',e.message))
  p.on('response',r=>{if(r.status()>=400)console.log('error',r.status(),r.url().slice(0,115))})
  await p.goto(base,{waitUntil:'domcontentloaded',timeout:100000})
  await p.waitForSelector('.cover[data-state=ready]',{timeout:55000})
  const info=()=>p.evaluate(()=>[scrollY,document.querySelector('.story-screen').getBoundingClientRect().top,document.querySelector('.story-screen').dataset.time,document.querySelector('.story-screen').dataset.chapter, document.documentElement.scrollWidth,document.getElementById('library')?.textContent.slice(0,168)])
  const settle=async at=>p.waitForFunction(at=>Math.abs(Number(document.querySelector('.story-screen').dataset.time)-at)<.08,at,{timeout:45000})
  await settle(2.36)
  await shot(name)
  console.log(name,await info())
  assert.equal(await p.locator('.vl-section-rail:visible').count(),0)
  assert.equal(await p.locator('.cover .story-water').count(),0)
  assert.equal((await info())[4],width)
  if(name==='compact') { await p.close();continue }
  if(name==='desktop') {
    await p.locator('.story-open').click()
    await settle(5.55)
    await p.mouse.move(430,440);await p.mouse.down();await p.mouse.move(920,420,{steps:12});await p.mouse.up()
    await shot('spin')
    await p.mouse.wheel(0,604)
    await p.waitForFunction(()=>document.querySelector('.story-screen').dataset.time>8)
    console.log('wheel',await info())
    await p.waitForTimeout(1000)
    await shot('wheel')
  }
  const jump=async (label,at)=>{
    const link=p.locator('.story-index').getByRole('button',{name:label,exact:true})
    if(name==='desktop') await link.click({timeout:20000})
    else await p.evaluate(t=>{
      const root=document.querySelector('.cover')
      window.scrollTo({top:(root.offsetHeight-root.firstElementChild.offsetHeight)*(t-2.36)/(54.95-2.36),behavior:'instant'})
    },at)
    await settle(at)
  }
  await jump('Sun study',38.98)
  await shot(name+'-sun')
  await p.locator('input[aria-label="Sun position"]').press('Home')
  await p.locator('input[aria-label="Rotate studio"]').press('End')
  await p.waitForTimeout(480)
  await shot(name+'-day')
  console.log('studio',await info())
  await jump('Collections',15.81)
  await shot(name+'-back')
  await p.locator('.cover-watch').click()
  const v=p.locator('.cover-theater video')
  await v.waitFor()
  await p.waitForFunction(()=>document.querySelector('.cover-theater video')?.currentTime>0.2,null,{timeout:40000})
  console.log('film',await v.evaluate(el=>[el.duration,el.currentTime,el.muted,el.videoWidth]))
  assert.ok(Math.abs(await v.evaluate(el=>el.duration)-1355/24)<.02)
  await v.evaluate(el=>{el.currentTime=39.2})
  await p.waitForTimeout(800)
  await shot(name+'-video')
  await p.keyboard.press('Escape')
  await p.locator('.cover-theater').waitFor({state:'detached'})
  await p.locator('.cover-browse').click()
  await p.waitForTimeout(780)
  await shot(name+'-library')
  assert.ok(Math.abs(await p.locator('#library').evaluate(el=>el.getBoundingClientRect().top-document.querySelector('.nav').offsetHeight))<4)
  console.log('library top', await p.locator('#library').evaluate(el=>el.getBoundingClientRect().top))
  await p.locator('.waterline').scrollIntoViewIfNeeded()
  await p.waitForTimeout(1900)
  await shot(name+'-end')
  await p.close()
}
} finally {await browser.close()}
