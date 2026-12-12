import { chromium } from 'playwright-core'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dir = join(root,'.local/film')
const gallery=JSON.parse(await readFile(join(root,'src/assets/film/gallery.json'),'utf8'))
const assets=['splash','pool','iris','folder','poppy'].map(n=>'src/assets/film/'+n+'.webp')
for (const {file} of gallery) assets.push('src/assets/film/gallery/'+file)
const files = new Set(['/src/lib/gallery-camera.js','/src/lib/solar-studio.js'])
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
  await page.evaluate(async ({sources,gallery})=>{
    const {galleryCamera}=await import('/src/lib/gallery-camera.js')
    const canvas=document.querySelector('canvas')
    const images=await Promise.all(sources.map(async src=>{
      const el=new Image()
      el.src=src
      await el.decode()
      return el
    }))
    const frame=galleryCamera(canvas.getContext('2d',{alpha:false,willReadFrequently:true}),gallery.map((g,i)=>({...g,image:images[i+5]})),images.slice(0,5))
    window.renderTime=t=>{
      frame(t)
      return canvas.toDataURL('image/jpeg',.963).split(',')[1]
    }
  }, {gallery,sources:await Promise.all(assets.map(async f=>'data:image/webp;base64,'+(await readFile(join(root,f))).toString('base64')))})
  const render = async t => Buffer.from(await page.evaluate(t=>window.renderTime(t),t),'base64')
  if(proof) {
    let number=0
    for (const t of [0.42,1.29,2.34,3.33,4.06,4.7,5.65,7.47,8.8,10.7,14.45,15.71,16.88,19.16,21.24,22.3,23.56,25.52,28.6,31.6,33.58,35.56,38.92,41.36,43.7,45.8,47.98,49.78,51.7,53.8,55.5]) {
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
    for (let i=0;i<1355;i++){
      if(!encode.stdin.write(await render(i/24))) await once(encode.stdin,'drain')
      if(i%96===0) console.log('Rendered',i,'/ 1355')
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
