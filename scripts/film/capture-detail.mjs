import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
await mkdir('.local/film',{recursive:true})
const browser=await chromium.launch({channel:process.env.FILM_BROWSER||'chrome'})
try{
const page=await browser.newPage({viewport:{width:1540,height:1000},reducedMotion:'reduce',deviceScaleFactor:1})
page.on('pageerror',e=>console.log(e.message.slice(0,190)))
await page.goto(process.argv[2]||'http://127.0.0.1:5199/',{waitUntil:'domcontentloaded'})
await page.waitForSelector('.cover[data-state=ready]')
await page.locator('.story-open').click()
await page.locator('.story-controls select').selectOption('8')
const el=page.locator('.film-detail .dtl-shell')
await el.waitFor()
await el.frameLocator('iframe').locator('[role=slider]').waitFor()
await page.evaluate(()=>document.fonts.ready)
const ctl=el.locator('.dtl-range').first()
await ctl.focus()
for(let i=0;i<=14;i++){
  await ctl.evaluate((el,v)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v))
    el.dispatchEvent(new Event('input',{bubbles:true}))
  },Math.round(50+32*Math.sin(i*.32)))
  await page.waitForTimeout(190)
  await el.screenshot({path:'.local/film/move-'+i+'.jpg',quality:96})
}
await el.getByRole('tab',{name:'Code',exact:true}).click()
await page.waitForTimeout(500)
await el.locator('.cv-toggle').nth(2).click()
await el.getByText(/BeforeAfterSliderProps/).first().waitFor()
await page.waitForTimeout(460)
await el.screenshot({path:'.local/film/detail-2.jpg',quality:94})
console.log('source',await el.locator('.hl-line').count())
}finally{await browser.close()}