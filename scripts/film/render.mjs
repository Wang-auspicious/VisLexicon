import { chromium } from 'playwright-core'
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join, resolve } from 'node:path'
import { duration } from '../../src/lib/gallery-camera.js'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dir = join(root,'.local/film')
const out = resolve(process.env.TASTE_FILM_OUTPUT || join(dir,'editions'))
const fps = 60
const frames = duration * fps
const recorded = process.env.TASTE_FILM_SITE
const shots = recorded ? await readdir(recorded) : []
const segments = Array.from({ length: 18 }, (_,i)=>shots.filter(f=>f.startsWith(i+'-')&&f.endsWith('.jpg'))
  .sort((a,b)=>a.localeCompare(b,'en',{ numeric:true })))
if(recorded && (segments.some(group=>!group.length) || !shots.includes('19-0.jpg'))) throw Error('Incomplete page study')
const printFile = process.env.TASTE_FILM_PRINTS
const gallery=JSON.parse(await readFile(join(root,'src/assets/film/gallery.json'),'utf8'))
const selection=JSON.parse(await readFile(join(root,'src/assets/film/component-index.json'),'utf8'))
const plan=JSON.parse(await readFile(join(root,'src/assets/film/composer-plan.json'),'utf8'))
const collection=JSON.parse(await readFile(join(root,'src/assets/film/collection/index.json'),'utf8'))
const publicTitles = [
  ['Portrait','in green.', 'Keep the freckles.', 'Warm the shadows.'],
  ['Vintage','packaging.', 'Let the color show', 'through worn paint.'],
  ['Inside the','machine.', 'Trace each part,', 'from bean to cup.'],
  ['A winter','tale.', 'Keep the character', 'across scenes.'],
  ['Midnight','neon.', 'Let light spill onto', 'wet pavement.'],
  ['Paper','sculpture.', 'Trace the folds', 'with soft shadows.'],
]
const prints = printFile ? JSON.parse(await readFile(resolve(printFile),'utf8')) :
  collection.slice(0,6).map(({file},i)=>({file:join(root,'src/assets/film/collection',file),heading:publicTitles[i]}))
if(prints.length!==6 || new Set(prints.map(x=>x.file)).size!==6) throw Error('Six distinct image prompts required')
const assets=['src/assets/film/pocket.webp']
for (const {file} of gallery) assets.push('src/assets/film/gallery/'+file)

for(const {file} of collection)assets.push('src/assets/film/collection/'+file)
for(const {file} of selection.rows)assets.push('src/assets/film/components/'+file)
const detailFiles=Array.from({length:60},(_,i)=>'turn-'+i+'.jpg').concat('globe-code.jpg')
const files = new Set(['collection-film','print-reel','page-study','film-icons','gallery-camera','aqua-light','component-search','composer-drawing','skill-sequence'].map(k=>'/src/lib/'+k+'.js'))
const proof = process.argv.includes('--proof')
const browser = await chromium.launch({
  channel: process.env.FILM_BROWSER || 'chrome',
  args:['--disable-gpu'],
})
try {
  await mkdir(out,{recursive:true})
  const page = await browser.newPage()
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if(path==='/') return route.fulfill({contentType:'text/html',body:'<canvas width="1920" height="1080"></canvas>'})
    if(['/fonts/anthropic-sans-roman.woff2','/fonts/anthropic-serif-roman.woff2','/fonts/anthropic-serif-italic.woff2'].includes(path))
      return route.fulfill({path:join(root,'public',path),contentType:'font/woff2'})
    if (recorded && /^\/steps\/\d+-\d+\.jpg$/.test(path)) {
      return route.fulfill({path:join(recorded,path.split('/').pop()),contentType:'image/jpeg'})
    }
    if(!files.has(path)) return route.abort()
    return route.fulfill({ path:join(root,path),contentType:'text/javascript' })
  })
  await page.goto('http://film.localhost/')
  await page.evaluate(async ({sources,gallery,selection,plan,collection,headings,segments})=>{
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
    const detail=images.slice(offset+rows.length, -headings.length)
    const prints=images.slice(-headings.length).map((image,i)=>({image,heading:headings[i]}))
    const art={collection:library,works,plan,search:{rows},pocket:images[0],detail,prints}
    const frame=galleryCamera(canvas.getContext('2d',{alpha:false,willReadFrequently:true}),works,art)
    const {selectEdit} = await import('/src/lib/page-study.js')
    const decoded = new Map()
    async function loadFrame(file) {
      if (!decoded.has(file)) {
        const image = new Image()
        image.src = '/steps/' + file
        decoded.set(file,image.decode().then(()=>image))
      }
      return decoded.get(file)
    }
    window.renderTime=async t=>{
      if (segments[0].length && t>88.31 && t<105.58) {
        const {i,progress} = selectEdit(t)
        const group=segments[i], pos=progress*(group.length-1)
        const names=['0-0.jpg','19-0.jpg',group[Math.floor(pos)],group[Math.ceil(pos)]]
        for (const file of decoded.keys()) if (!names.includes(file)) decoded.delete(file)
        art.project=[...await Promise.all(names.map(loadFrame)),pos%1]
      }
      frame(t)
      return canvas.toDataURL('image/jpeg',.975).split(',')[1]
    }
  }, {gallery,plan,selection,collection,segments,headings:prints.map(p=>p.heading||null),sources:await Promise.all([...assets.map(f=>join(root,f)),...detailFiles.map(f=>join(dir,f)),...prints.map(p=>resolve(p.file))].map(async f=>'data:image/'+(f.endsWith('.jpg')?'jpeg':'webp')+';base64,'+(await readFile(f)).toString('base64')))})
  const render = async t => Buffer.from(await page.evaluate(t=>window.renderTime(t),t),'base64')
  if(proof) {
    let number=0
    for (const t of [2.28,6.48,10,13.24,17.99,20.28,22.57,24.75,26.4,27.8,29.32,32.72,34.98,35.78,36.15,37.38,38.94,39.56,40.73,41.54,43.03,44.94,46.66,47.82,48.78,49.86,51.2,53.61,58.1,60.3,63.88,64.83,65.02,65.43,66.25,67.55,68.75,71.25,73.75,76.25,78.75,79.72,80,80.32,80.78,82.74,84.56,87.47,88.35,90.02,90.76,91.61,92.35,92.99,93.53,94.13,95.26,95.78,96.46,97.02,97.65,98.65,99.31,99.93,100.54,101.18,101.89,102.75,103.34,104.16,105.41,107.5,109.36,110.72,113.5]) {
      await writeFile(join(out,'test-'+(number++)+'.jpg'),await render(t))
    }
  } else {
    const score = join(dir,'full-score.wav')
    await readFile(score)
    const encode=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-i',score,'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-crf','15','-preset','fast','-threads','6',
      '-c:a','aac','-b:a','224k','-movflags','+faststart',join(out,'Taste-Mode.mp4')],{stdio:['pipe','inherit','inherit']})
    const done=once(encode,'exit')
    for (let i=0;i<frames;i++){
      if(!encode.stdin.write(await render(i/fps))) await once(encode.stdin,'drain')
      if(i%(fps*4)===0) console.log('Rendered',i,'/',frames)
    }
    encode.stdin.end()
    if((await done)[0]!==0) throw Error('Master encode failed')
    const web = spawn('ffmpeg', ['-loglevel','error','-y','-i',join(out,'Taste-Mode.mp4'),
      '-c:v','libx264','-crf','21','-preset','medium','-threads','6',
      '-c:a','copy','-movflags','+faststart',join(out,'Taste-Mode-web.mp4')],{stdio:'inherit'})
    if((await once(web,'exit'))[0]!==0) throw Error('Web encode failed')
  }
} finally {
  await browser.close()
}
