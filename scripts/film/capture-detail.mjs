import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir='.local/film'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.FILM_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1540,height:1000},reducedMotion:'reduce',deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // The standalone stage is part of the local production tools only.
  const stage=new URL('/scripts/film/globe.html',process.argv[2] || 'http://127.0.0.1:5173/')
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(stage.hostname))
  await page.goto(stage.href,{waitUntil:'domcontentloaded'})
  const el=page.locator('#film-globe .dtl-shell')
  const globe=el.frameLocator('iframe').locator('canvas')
  await globe.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const box=await globe.boundingBox()
  const x=box.x+box.width*.78,y=box.y+box.height*.49
  const tilt=el.getByLabel('Tilt',{exact:true})
  await page.waitForTimeout(650)
  for(let i=0;i<60;i++){
    if(i===4){await page.mouse.move(x,y);await page.mouse.down()}
    if(i>=4&&i<=30){
      const d=(i-4)/26
      await page.mouse.move(x-330*d*d*(3-2*d),y)
    }
    if(i===31)await page.mouse.up()
    if(i>=35&&i<53){
      await tilt.evaluate((input,value)=>{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(value))
        input.dispatchEvent(new Event('input',{bubbles:true}))
      },.25-(i-34)*.05)
      await page.waitForTimeout(125)
    }
    await el.screenshot({path:dir+'/turn-'+i+'.jpg',quality:96})
  }
  assert.equal(Number(await tilt.inputValue()),-.65)
  await el.getByRole('tab',{name:'Code',exact:true}).click()
  await el.locator('.cv-toggle').nth(2).click()
  await el.getByText(/CobeVariant/).first().waitFor()
  await page.waitForTimeout(460)
  await el.screenshot({path:dir+'/globe-code.jpg',quality:94})
  assert.deepEqual(errors,[])
  console.log('Globe frames 60, code lines',await el.locator('.hl-line').count())
}finally{await browser.close()}
