import { chromium } from 'playwright-core'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dir = join(root,'.local/film')
const gallery=JSON.parse(await readFile(join(root,'src/assets/film/gallery.json'),'utf8'))
const selection=JSON.parse(await readFile(join(root,'src/assets/film/component-index.json'),'utf8'))
const plan=JSON.parse(await readFile(join(root,'src/assets/film/composer-plan.json'),'utf8'))
const assets=['src/assets/film/folder.webp']
for (const {file} of gallery) assets.push('src/assets/film/gallery/'+file)
for(const {file} of selection.rows)assets.push('src/assets/film/components/'+file)
const files = new Set(['gallery-camera','aqua-light','optical-specimen','composer-drawing','skill-sequence'].map(k=>'/src/lib/'+k+'.js'))
const proof = process.argv.includes('--proof')
const browser = await chromium.launch({
  channel: process.env.FILM_BROWSER || 'chrome',
  args:['--disable-gpu'],
})
try {
  await mkdir(dir,{recursive:true})
  const page = await browser.newPage()
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if(path==='/') return route.fulfill({contentType:'text/html',body:'<canvas width="1920" height="1080"></canvas>'})
    if(!files.has(path)) return route.abort()
    return route.fulfill({ path:join(root,path),contentType:'text/javascript' })
  })
  await page.goto('http://film.localhost/')
  await page.evaluate(async ({sources,gallery,selection,plan})=>{
    const {galleryCamera}=await import('/src/lib/gallery-camera.js')
    const canvas=document.querySelector('canvas')
    const images=await Promise.all(sources.map(async src=>{
      const el=new Image()
      el.src=src
      await el.decode()
      return el
    }))
    const works=gallery.map((g,i)=>({...g,image:images[i+1]}))
    const rows=selection.rows.map((row,i)=>({...row,image:images[i+1+works.length]}))
    const art={folder:images[0],works,plan,search:{...selection,rows}}
    const frame=galleryCamera(canvas.getContext('2d',{alpha:false,willReadFrequently:true}),works,art)
    window.renderTime=t=>{
      frame(t)
      return canvas.toDataURL('image/jpeg',.963).split(',')[1]
    }
  }, {gallery,plan,selection,sources:await Promise.all(assets.map(async f=>'data:image/webp;base64,'+(await readFile(join(root,f))).toString('base64')))})
  const render = async t => Buffer.from(await page.evaluate(t=>window.renderTime(t),t),'base64')
  if(proof) {
    let number=0
    for (const t of [32.14,35.4,37,38.9,40.73,42.07,44.2,46.2,49.69,54.12,56.3,61.2,66.45,69.9,72.85,74.35,76.29,77.65,79.78,83.52,86.18,91.5,94.86,98.8]) {
      await writeFile(join(dir,'test-'+(number++)+'.jpg'),await render(t))
    }
  } else {
    const score = join(dir,'full-score.wav')
    await readFile(score)
    const encode=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0',
      '-i',score,'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-crf','15','-preset','fast',
      '-c:a','aac','-b:a','224k','-movflags','+faststart',join(dir,'Taste-Mode.mp4')],{stdio:['pipe','inherit','inherit']})
    const done=once(encode,'exit')
    for (let i=0;i<2400;i++){
      if(!encode.stdin.write(await render(i/24))) await once(encode.stdin,'drain')
      if(i%96===0) console.log('Rendered',i,'/ 2400')
    }
    encode.stdin.end()
    if((await done)[0]!==0) throw Error('Master encode failed')
    const web=spawn('ffmpeg',['-loglevel','error','-y','-i',join(dir,'Taste-Mode.mp4'),'-vf','scale=1440:810:flags=lanczos',
      '-c:v','libx264','-crf','20','-preset','fast','-c:a','copy','-movflags','+faststart',join(root,'src/assets/film/taste-mode.mp4')],{stdio:'inherit'})
    if((await once(web,'exit'))[0]!==0) throw Error('Web encode failed')
  }
} finally {
  await browser.close()
}
