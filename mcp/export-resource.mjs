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

async function renderPhoto(item,source,edit) {
  const settingsList=edit?.steps || [{id:item.id,...(edit||{})}]
  if(!Array.isArray(settingsList)||!settingsList.length||settingsList.length>10)throw Error('Use 1–10 image operations')
  const steps=[]
  for(const step of settingsList){
    const r=(await findResource(step.id,'graphics')).recipe
    if(!r)throw Error('This resource is instructions only. Pick an interactive entry for rendering.')
    steps.push(settings(r,step))
  }
  const renderer=await contents('process/render.js')
  const ext=path.extname(source).toLowerCase()
  if(!['.jpg','.jpeg','.png','.webp'].includes(ext))throw Error('Use a JPEG, PNG or WebP image')
  const input=await readFile(source)
  const files={'steps.json':json(settingsList),'render.mjs':renderer}
  return withBrowser(async page=>{
    await page.addScriptTag({content:renderer.replace('export function render','function render')})
    const list=await page.evaluate(async ({b,steps,ext})=>{
      const img=new Image()
      img.src='data:image/'+(ext==='.jpg'?'jpeg':ext.slice(1))+';base64,'+b
      await img.decode()
      if(img.naturalWidth*img.naturalHeight>24000000)throw Error('Use an input smaller than 24 megapixels')
      const made=[]
      let layer=img
      for(const step of steps){
        const canvas=document.createElement('canvas')
        canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
        const {values:v,text,id,phase}=step
        globalThis.render(canvas,layer,id,v[0],v[1],text,phase,v.slice(2))
        made.push(canvas.toDataURL().split(',')[1])
        layer=canvas
      }
      return made
    },{b:input.toString('base64'),steps,ext})
    list.forEach((data,index)=>{files['step-'+String(index+1).padStart(2,'0')+'.png']=Buffer.from(data,'base64')})
    return files
  })
}

export async function exportResource(id,folder,{edit,photo}={}) {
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
    Object.assign(files,await renderPhoto(item,photo,settingsFile))
  }else if(item.category==='science')Object.assign(files,await exportChart(item,settingsFile))
  else if(item.category==='ppt')Object.assign(files,await exportSlide(item,settingsFile,edit?path.join(path.dirname(edit),'images'):null))
  else if(item.recipe){
    files['render.mjs']=await contents('process/render.js')
    files['editable.json']=json({...settings(item.recipe,settingsFile || {}),id:item.id})
  }
  await mkdir(destination,{recursive:true})
  for(const [name,data]of Object.entries(files))await writeFile(path.join(destination,name),data,{flag:'wx'})
  return { id, title:item.zh, files:Object.keys(files), url:detail.url }
}
