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
const collection=JSON.parse(await readFile(join(root,'src/assets/film/collection/index.json'),'utf8'))
const assets=['src/assets/film/pocket.webp']
for (const {file} of gallery) assets.push('src/assets/film/gallery/'+file)

for(const {file} of collection)assets.push('src/assets/film/collection/'+file)
for(const {file} of selection.rows)assets.push('src/assets/film/components/'+file)
const detailFiles=Array.from({length:60},(_,i)=>'turn-'+i+'.jpg').concat('globe-code.jpg')
const files = new Set(['collection-film','film-icons','gallery-camera','aqua-light','component-search','composer-drawing','skill-sequence'].map(k=>'/src/lib/'+k+'.js'))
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
    if(['/fonts/anthropic-sans-roman.woff2','/fonts/anthropic-serif-roman.woff2','/fonts/anthropic-serif-italic.woff2'].includes(path))
      return route.fulfill({path:join(root,'public',path),contentType:'font/woff2'})
    if(!files.has(path)) return route.abort()
    return route.fulfill({ path:join(root,path),contentType:'text/javascript' })
  })
  await page.goto('http://film.localhost/')
  await page.evaluate(async ({sources,gallery,selection,plan,collection})=>{
    for(const style of ['normal','italic']){
      const kind=style==='normal'?'roman':'italic'
      const face=new FontFace('Anthropic Serif','url(/fonts/anthropic-serif-'+kind+'.woff2)',{style,weight:'300 800'})
      document.fonts.add(await face.load())
    }
    document.fonts.add(await new FontFace('Anthropic Sans','url(/fonts/anthropic-sans-roman.woff2)',{weight:'300 800'}).load())
    await document.fonts.ready
    const {galleryCamera}=await import('/src/lib/gallery-camera.js')
    const canvas=document.querySelector('canvas')
    const images=await Promise.all(sources.map(async src=>{
      const el=new Image()
      el.src=src
      await el.decode()
      return el
    }))
    const works=gallery.map((g,i)=>({...g,image:images[i+1]}))
    const library=collection.map((row,i)=>({...row,image:images[i+1+works.length]}))
    const offset=1+works.length+library.length
    const rows=selection.rows.map((row,i)=>({...row,image:images[offset+i]}))
    const art={collection:library,works,plan,search:{rows},pocket:images[0],detail:images.slice(offset+rows.length)}
    const frame=galleryCamera(canvas.getContext('2d',{alpha:false,willReadFrequently:true}),works,art)
    window.renderTime=t=>{
      frame(t)
      return canvas.toDataURL('image/jpeg',.963).split(',')[1]
    }
  }, {gallery,plan,selection,collection,sources:await Promise.all([...assets.map(f=>join(root,f)),...detailFiles.map(f=>join(dir,f))].map(async f=>'data:image/'+(f.endsWith('.jpg')?'jpeg':'webp')+';base64,'+(await readFile(f)).toString('base64')))})
  const render = async t => Buffer.from(await page.evaluate(t=>window.renderTime(t),t),'base64')
  if(proof) {
    let number=0
    for (const t of [2.28,6.48,10,13.24,17.99,20.28,22.57,24.75,26.4,27.8,29.32,32.72,34.98,36.15,37.38,38.94,39.56,40.73,41.54,43.03,44.94,46.66,47.82,49.86,51.2,53.61,58.1,60.3,63.88,66.22,70.45,74.33,77.51,80.78,82.74,84.56,87.47,90.24,98.25,102.42,105.41,107.5,109.36,110.72,113.5]) {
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
    for (let i=0;i<2760;i++){
      if(!encode.stdin.write(await render(i/24))) await once(encode.stdin,'drain')
      if(i%96===0) console.log('Rendered',i,'/ 2760')
    }
    encode.stdin.end()
    if((await done)[0]!==0) throw Error('Master encode failed')
    // Reserve room for the score under the static host's per-file limit.
    for(const pass of [1,2]){
      const target=pass===1?['-an','-f','null','-']:
        ['-c:a','copy','-movflags','+faststart',join(root,'src/assets/film/taste-mode.mp4')]
      const web=spawn('ffmpeg',['-loglevel','error','-y','-i',join(dir,'Taste-Mode.mp4'),'-c:v','libx264',
        '-b:v','1440k','-preset','medium','-pass',String(pass),'-passlogfile',join(dir,'web-encode'),...target],{stdio:'inherit'})
      if((await once(web,'exit'))[0]!==0)throw Error('Web encode failed on pass '+pass)
    }
  }
} finally {
  await browser.close()
}
