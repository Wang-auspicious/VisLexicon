import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {toPptx} from './lib/package.mjs'
import {chartPptx} from './lib/editable.mjs'
import {chartProgram,renderChart,plate} from './lib/plate.mjs'
const base=fileURLToPath(new URL('.',import.meta.url))
const get=(...parts)=>fs.readFileSync(path.join(base,...parts),'utf8')
const index=JSON.parse(get('index.json'))
import { rankResources } from './lib/resource-search.mjs'
export function search(words) {
 const query=words.join(' ')
 return rankResources(index,query).map(hit=>hit.unit)
}
function entry(id){
 const item=index.find(it=>it.id===id)
 if(!item||!/^[a-z0-9_-]+$/i.test(id))throw Error('目录中找不到该编号。请先运行 find。')
 return item
}
function serialize(x){return JSON.stringify(x,null,2)+'\n'}
const bytes=async b=>Buffer.from(await b.arrayBuffer())
export async function materialize(id, adjustment, imageDir){
 const item=entry(id)
 const prompt=get('prompts',id+'.txt')
 const files=adjustment?{'reference-prompt.txt':prompt}:{'prompt.txt':prompt}
 if(item.kind==='图表'){
  const {draw,example}=await import('./charts/'+id+'.mjs')
  const input=adjustment||example
  const chart={...input,id,draw}
  if(!chart.data||!chart.spec?.width||!chart.spec?.height)throw Error('缺少 data 或 spec 画布。')
  // List chart text drawn outside the data table so it can be reviewed after a change of subject.
  const labels=[]
  plate(chart.spec,chart.data,chart.draw,(kind,attrs,value)=>{
    if(kind==='text' && typeof value==='string' && /[a-z\u4e00-\u9fff]/iu.test(value))labels.push(value)
  })
  const spec={...chart.spec,labels:chart.spec.labels||{}}
  files['editable.json']=serialize({data:chart.data,spec,reviewLabels:[...new Set(labels)]})
  files['data.json']=serialize(chart.data)
  files[id+'.svg']=renderChart(chart)
  // Retain compact deterministic examples for the shipped chart. An edited chart uses supplied data.
  const code=prompt.split('```js\n')[1]?.split('\n```')[0]
  files[id+'.mjs']=!adjustment&&code ? code : chartProgram(chart)
  files[id+'.pptx']=await bytes(await chartPptx(chart))
 }else{
  const json=adjustment||JSON.parse(get('pages',id+'.json'))
  const {pages,ms}=json
  if(![1,3].includes(pages?.length)||!Number.isFinite(ms))throw Error('需要一页静态布局或三页演示以及毫秒时长。')
  const required=new Set(pages[0].nodes.map(o=>o.id))
  if(!required.size||required.size!==pages[0].nodes.length)throw Error('对象标识不能重复。')
  for(const page of pages){
    const ids=new Set(page.nodes.map(n=>n.id))
    if(ids.size!==page.nodes.length||ids.size!==required.size||[...ids].some(k=>!required.has(k)))throw Error('相邻页对象名必须一一对应。')
    for(const node of page.nodes){
      if(![node.x,node.y,node.w,node.h].every(Number.isFinite)||node.w<=0||node.h<=0)throw Error('检查对象几何尺寸。')
      if(node.src!=null&&(!Number.isInteger(node.src)||node.src<0||node.src>12))throw Error('图片编号限 0 到 12。')
    }
  }
  files['editable.json']=serialize(json)
  const image=n=>{
    const alt=imageDir&&path.join(imageDir,n+'.png')
    if(!alt || !fs.existsSync(alt))return fs.readFileSync(path.join(base,'images',n+'.png'))
    const data=fs.readFileSync(alt)
    if(data.length<24||data.readUInt32BE(0)!==0x89504e47||!data.readUInt32BE(16)||data.readUInt32BE(16)!==data.readUInt32BE(20))throw Error('替换照片需为正方形 PNG，编号 '+n)
    return data
  }
  files[id+'.pptx']=await bytes(await toPptx(pages,ms,image))
 }
 return files
}
function write(dir,files){
 const out=path.resolve(dir)
 if(fs.existsSync(out)&&(!fs.statSync(out).isDirectory()||fs.readdirSync(out).length))throw Error('请选择新目录或空目录，已有文件保持不变。')
 fs.mkdirSync(out,{recursive:true})
 for(const [file,content] of Object.entries(files))fs.writeFileSync(path.join(out,file),content,{flag:'wx'})
 process.stdout.write(JSON.stringify(Object.keys(files))+'\n')
}
async function main([cmd,...args]){
 if(cmd==='find'){
  if(!args.length)throw Error('请给出一个用途或关键词。')
  const matches=search(args)
  console.log(serialize({total:matches.length,examples:matches.slice(0,12).map(({id,zh,type,group,desc,url})=>({id,zh,type,group,desc,url}))}))
 }else if(cmd==='prompt'){
  const item=entry(args[0]);process.stdout.write(get('prompts',item.id+'.txt')+'\n')
 }else if(cmd==='make'){
  if(args.length!==2&&args.length!==3)throw Error('用法为 node select.mjs make 编号 输出目录 [editable.json]')
  const [id,folder,input]=args
  const edit=input?JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,'')):null
  write(folder,await materialize(id,edit,input?path.resolve(path.dirname(input),'images'):null))
 }else{
  console.log('node select.mjs find 关键词 …\nnode select.mjs prompt 编号\nnode select.mjs make 编号 新目录 [editable.json]')
 }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
