import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { findResource, resourceDetail, libraryFile, libraryRoot } from './resource-tools.mjs'

const json = obj => JSON.stringify(obj,null,2)+'\n'
const bytes = async blob => Buffer.from(await blob.arrayBuffer())
const moduleAt = name => import(libraryFile('src/'+name))
const contents = file => readFile(path.join(libraryRoot,'src',file),'utf8')

async function withBrowser(fn) {
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({headless:true,chromiumSandbox:true,
    ...(process.platform==='win32'?{channel:'msedge'}:{})})
  try{
    const page=await browser.newPage()
    await page.route('**/*',r=>r.abort())
    return await fn(page)
  } finally { await browser.close() }
}

async function png(bytes) {
  return withBrowser(async page=>Buffer.from(await page.evaluate(async b=>{
    const img=new Image()
    img.src='data:image/webp;base64,'+b
    await img.decode()
    const c=document.createElement('canvas')
    c.width=img.naturalWidth
    c.height=img.naturalHeight
    c.getContext('2d').drawImage(img,0,0)
    return c.toDataURL().split(',')[1]
  },bytes.toString('base64')),'base64'))
}

async function imageData(i,imageDir){
  if(!Number.isInteger(i)||i<0||i>12)throw Error('Invalid image number')
  const alt=imageDir&&path.join(imageDir,i+'.png')
  const cache=process.env.TASTE_PICTURES&&path.join(process.env.TASTE_PICTURES,i+'.png')
  const from=alt&&existsSync(alt)?alt:cache&&existsSync(cache)?cache:null
  const data=from?await readFile(from):await png(await readFile(path.join(libraryRoot,'src/process/media','source-'+i+'.webp')))
  if(data.length<24||data.readUInt32BE(0)!==0x89504e47||!data.readUInt32BE(16)||data.readUInt32BE(16)!==data.readUInt32BE(20))throw Error('Supply square PNG images')
  return data
}

async function exportSlide(item,edit,imageDir) {
  const {pagesFor}=await moduleAt('slide-lab/catalog.js')
  const {toPptx}=await moduleAt('slide-lab/package.js')
  const model=edit||{pages:pagesFor(item).map(({bg,nodes})=>({bg,nodes})),ms:item.lesson.sheet?0:item.lesson.ms}
  if(![1,3].includes(model.pages?.length)||!Number.isFinite(model.ms)||model.ms<0)throw Error('Expected one still or three matched slides')
  const ids=new Set(model.pages[0].nodes.map(node=>node.id))
  for(const page of model.pages){
    if(!ids.size||ids.size!==page.nodes.length||new Set(page.nodes.map(n=>n.id)).size!==ids.size)throw Error('Object IDs must be unique and stable')
    for(const o of page.nodes){
      if(!ids.has(o.id)||![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0)throw Error('Invalid slide object')
    }
  }
  return {'editable.json':json(model),'slide.pptx':await bytes(await toPptx(model.pages,model.ms,i=>imageData(i,imageDir)))}
}

async function exportChart(item,edit){
  const {plate,chartProgram,renderChart}=await moduleAt('chart-desk/plate.js')
  const {chartPptx}=await moduleAt('chart-desk/editable.js')
  const {data,spec}=edit||item
  if(!data||!spec?.height||!spec?.width)throw Error('Missing chart data or canvas size')
  const chart={...item,data,spec}
  const labels=new Set()
  plate(spec,data,chart.draw,(kind,attrs,text)=>{
    if(kind==='text'&&typeof text==='string'&&/[a-z\u4e00-\u9fff]/iu.test(text))labels.add(text)
  })
  return {
    'editable.json':json({data,spec:{...spec,labels:spec.labels||{}},reviewLabels:[...labels]}),
    'data.json':json(data),'chart.svg':renderChart(chart),'chart.mjs':chartProgram(chart),
    'chart.pptx':await bytes(await chartPptx(chart)),
  }
}

function settings(r,options={}){
  const controls=r.controls.map(([label,min,max,value],j)=>{
    const n=Number(options.values?.[j]??value)
    if(!Number.isFinite(n)||n<min||n>max)throw Error(label+' must be within '+min+'–'+max)
    return n
  })
  if(options.values && (!Array.isArray(options.values)||options.values.length>controls.length))throw Error('Unexpected control')
  const phase=Number(options.phase??.35)
  if(!Number.isFinite(phase)||phase<0||phase>1)throw Error('Phase must be in [0,1]')
  return {id:r.key,values:controls,text:String(options.text??'FORMA'),phase}
}

async function localPhoto(filename) {
  const ext=path.extname(filename).toLowerCase()
  if (!['.jpg','.jpeg','.png','.webp'].includes(ext)) throw Error('Use a JPEG, PNG or WebP image')
  const image=await readFile(filename)
  if (image.length>30*1024*1024) throw Error('Use photos under 30 MB each')
  return 'data:image/'+(ext==='.jpg'?'jpeg':ext.slice(1))+';base64,'+image.toString('base64')
}

async function renderPhoto(item,source,edit,more) {
  const settingsList=Array.isArray(edit)?edit:edit?.steps || [{...edit,id:item.id}]
  if(!Array.isArray(settingsList)||!settingsList.length||settingsList.length>10)throw Error('Use 1–10 image operations')
  const steps=[]
  for(const step of settingsList){
    const r=(await findResource(step.id,'graphics')).recipe
    if(!r)throw Error('This resource is instructions only. Pick an interactive entry for rendering.')
    const capacity=r.more?.length || 0
    if(capacity && (!more.length||more.length>capacity))throw Error('Supply 1–'+capacity+' additional photos after the settings file or -')
    steps.push({...settings(r,step),motion:r.motion,capacity})
  }
  if(more.length&&!steps.some(step=>step.capacity))throw Error('This operation uses just one photo')
  const motion=steps.some(step=>step.motion)
  const seconds=edit?.seconds ?? 4
  if(motion && (!Number.isInteger(seconds)||seconds<2||seconds>8))throw Error('Use a whole duration from 2 to 8 seconds')
  const renderer=await contents('process/render.js')
  const files={'steps.json':json({steps:steps.map((step,i)=>({
    id:settingsList[i].id,values:step.values,text:step.text,phase:step.phase,
  })),...(motion?{seconds}:{})}),'render.mjs':renderer}
  const inputs=await Promise.all([source,...more].map(localPhoto))
  if(motion)files['video.mjs']=await contents('process/video.js')
  return withBrowser(async page=>{
    // WebCodecs needs a secure context. Fulfil the one document in memory.
    if(motion) {
      await page.route('https://render.invalid/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Local render</title>'}))
      await page.goto('https://render.invalid/')
      await page.addScriptTag({content:'globalThis.makeLoop=(()=>{'+files['video.mjs'].replace('export async function encodeLoop','async function encodeLoop')+'\nreturn encodeLoop})()'})
    }
    await page.addScriptTag({content:renderer.replace('export function render','function render')})
    const {list,film}=await page.evaluate(async ({inputs,steps,seconds,motion})=>{
      const images=[]
      let area=0
      for(const uri of inputs){
        const img=new Image()
        img.src=uri
        await img.decode()
        const pixels=img.naturalWidth*img.naturalHeight
        area+=pixels
        if(pixels>24000000||area>75000000)throw Error('Use at most 24 megapixels per photo and 75 megapixels total')
        images.push(img)
      }
      const [first,...other]=images
      const canvases=scale=>steps.map(()=>{
        const c=document.createElement('canvas')
        c.width=Math.max(1,Math.round(first.naturalWidth*scale))
        c.height=Math.max(1,Math.round(first.naturalHeight*scale))
        return c
      })
      const apply=(canvas,previous,step,phase)=>{
        const {values:v,text,id}=step
        globalThis.render(canvas,previous,id,v[0],v[1],text,phase,v.slice(2),other)
      }
      const list=[]
      // Keep only the previous pass and current pass at source resolution.
      let layer=first
      for(const step of steps){
        const c=document.createElement('canvas')
        c.width=first.naturalWidth
        c.height=first.naturalHeight
        apply(c,layer,step,step.phase)
        list.push(c.toDataURL().split(',')[1])
        if(layer!==first)layer.width=0
        layer=c
      }
      if(!motion)return {list}
      layer.width=0
      const slides=canvases(Math.min(1,1280/Math.max(first.width,first.height)))
      const from=steps.findIndex(step=>step.motion)
      const draw=(k,phase)=>apply(slides[k],k?slides[k-1]:first,steps[k],phase)
      for(let k=0;k<from;k++)draw(k,steps[k].phase)
      const movie=await globalThis.makeLoop(slides.at(-1),seconds,t=>{
        for(let k=from;k<steps.length;k++)draw(k,steps[k].motion?t:steps[k].phase)
      },new AbortController().signal,()=>{})
      const film=await new Promise((ok,fail)=>{
        const reader=new FileReader()
        reader.onload=()=>ok(reader.result.split(',')[1])
        reader.onerror=()=>fail(reader.error)
        reader.readAsDataURL(movie)
      })
      return {list,film}
    },{inputs,steps,motion,seconds})
    list.forEach((data,index)=>{files['step-'+String(index+1).padStart(2,'0')+'.png']=Buffer.from(data,'base64')})
    if(film)files['loop.webm']=Buffer.from(film,'base64')
    return files
  })
}

export async function exportResource(id,folder,{edit,photo,more=[]}={}) {
  if(!id || !folder)throw Error('Expected an ID and an empty output directory')
  const destination=path.resolve(folder)
  if(existsSync(destination)&&(await readdir(destination)).length)throw Error('Use an empty output directory')
  const item=await findResource(id)
  const detail=await resourceDetail({id,scope:item.category})
  const settingsFile=edit?JSON.parse((await readFile(edit,'utf8')).replace(/^\uFEFF/,'')):null
  const files={'resource.json':json(detail)}
  if(detail.document)files['original.md']=detail.document
  if(detail.prompt)files[edit?'reference-prompt.txt':'prompt.txt']=detail.prompt
  if(detail.usage)files['usage.txt']=detail.usage
  if(photo){
    if(item.category!=='graphics'||!item.recipe)throw Error('Choose an interactive image operation')
    Object.assign(files,await renderPhoto(item,photo,settingsFile,more))
  }else if(item.category==='science')Object.assign(files,await exportChart(item,settingsFile))
  else if(item.category==='ppt')Object.assign(files,await exportSlide(item,settingsFile,edit?path.join(path.dirname(edit),'images'):null))
  else if(item.recipe){
    files['render.mjs']=await contents('process/render.js')
    if(item.recipe.motion)files['video.mjs']=await contents('process/video.js')
    files['editable.json']=json({...settings(item.recipe,settingsFile || {}),id:item.id})
  }
  await mkdir(destination,{recursive:true})
  for(const [name,data]of Object.entries(files))await writeFile(path.join(destination,name),data,{flag:'wx'})
  return { id, title:item.zh, files:Object.keys(files), url:detail.url }
}
