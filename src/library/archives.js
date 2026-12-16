import {ZipWriter} from '../lib/zip-writer.js'
import {describeResource} from '../lib/resource-search.js'
import slides, {pagesFor} from '../slide-lab/catalog.js'
import {pictures,getImage} from '../slide-lab/pictures.js'
import {toPptx} from '../slide-lab/package.js'
import charts from '../chart-desk/catalogue.js'
import {renderChart, chartProgram} from '../chart-desk/plate.js'
import {chartPptx} from '../chart-desk/editable.js'

const code = import.meta.glob([
  '../lib/zip-writer.js', '../lib/edition-search.js', '../lib/resource-search.js',
  '../lib/discovery-scopes.js','../lib/resource-query.js','../slide-lab/package.js',
  '../chart-desk/editions.js','../chart-desk/editable.js','../chart-desk/plate.js','../chart-desk/paths.js',
], {query:'?raw',import:'default',eager:true})
const cli = import.meta.glob('./select.mjs',{query:'?raw',import:'default',eager:true})
const examples = import.meta.glob('./examples/*.json',{import:'default',eager:true})
const safe = name => String(name).replace(/[\\/:*?"<>|]/g, ' ').trim()
const asText = x => JSON.stringify(x,null,2)+'\n'
const escapeHTML = text => String(text).replace(/[<>&"']/g, c => '&#'+c.charCodeAt(0)+';')
const drawSource = item => {
  const draw = item.draw.toString()
  // Method shorthand is not valid standalone JavaScript.
  return /^(?:async )?[\w$]+\s*\(/.test(draw) && !draw.startsWith('function') ? 'function '+draw : draw
}
const sample = item => examples['./examples/'+item.id+'.json']
const pictureCache = () => {
  const cache=new Map()
  return i => {
    if (!cache.has(i)) cache.set(i,getImage(i))
    return cache.get(i)
  }
}
const grouped = item => item.groupZh==='章节导航'?'封面与导航':item.groupZh

function record(item) {
  const chart=item.type==='chart'
  if (!/^[\w-]+$/.test(item.id)) throw Error('Invalid case identifier')
  return {
    id:item.id,kind:chart?'图表':'PPT',zh:item.zh,en:item.en,group:grouped(item),category:item.category,
    type:chart?item.styleZh:item.lesson.sheet?'单页版式':'平滑动效',desc:item.dz,
    url:'https://taste-mode.com/'+item.category+'/'+item.id,profile:describeResource(item),
  }
}

function instructions(rows, ids) {
  const charts=rows.filter(r=>r.kind==='图表').length
  const slides=rows.length-charts
  const lines=[
    '# 图表与演示文稿复现工具','',
    '本包包含 '+slides+' 个 PPT 细节和 '+charts+' 张图表。示例数据只供演示。解压后在本目录用 Node.js 24 运行，无须安装第三方包。','',
    '## 发给 Agent 的任务','',
    '> 先阅读整份原稿，按章节记录每页要说明的问题和必须保留的事实。用 select.mjs find 分别检索导航、版式、局部强调与数据关系，比较几种做法。每章选择互补的细节，保持字体、配色和阅读顺序统一。用 prompt 读取完整操作，用 make 生成参考样例。复制 editable.json 后修改，保留输入原件，交付可编辑 PPTX。实际渲染每页并检查裁切、重叠、数字和翻页。','',
    '## 在本地检索','',
    '    node select.mjs find 章节切换时高亮色块滑到下一个标题',
    '    node select.mjs find 图表 采购额和占比',
    '    node select.mjs prompt '+rows[0].id,
    '    node select.mjs make '+rows[0].id+' original','',
    '没有 Node.js 时，在 index.json 找编号，直接读取 prompts 下的同名文本。原始案例链接也在目录中。','',
    '## 替换内容','',
    '生成的 editable.json 可直接修改。原始页的坐标单位是磅。三页平滑动画保留同名对象和图层顺序，在第二、第三页调整位置与裁切，用支持平滑切换的 PowerPoint 放映验证。替换照片时在新 JSON 的同级 images 文件夹放入正方形 PNG，文件名使用图像编号，如 1.png。','',
    '图表修改 data 后同时复核 spec 的标题、图例、单位、分母、标注和结论。reviewLabels 列出图中文字，需调整的静态文案可在 spec.labels 中用原文映射新文案。图表由原生形状和文字组成，数据更新后请重新生成。','',
    '把修改文件作为 make 的第三个参数。每次使用空目录。参考指令里的示例读数不能当作新数据的结论。',
  ]
  for(const id of ids) lines.push('', '    node select.mjs make '+id+' example-'+id+' examples/'+id+'.json')
  return lines.join('\n')+'\n'
}

function next(signal, progress, step, total) {
  signal.throwIfAborted()
  progress(step,total)
}

export async function toolArchive(signal, progress) {
  const zip = new ZipWriter()
  const dataset = [...charts,...slides], rows = dataset.map(record)
  const ids = dataset.filter(item=>sample(item)).map(item=>item.id)
  const image = pictureCache()
  for(const [path, source] of Object.entries(code)){
    const file = 'lib/'+path.split('/').at(-1).replace('.js','.mjs')
    await zip.add(file,source.replace(/from (['"])(?:\.{1,2}\/(?:[\w-]+\/)?)([\w-]+)\.js\1/g, "from './$2.mjs'"))
  }
  await zip.add('select.mjs',cli['./select.mjs'])
  await zip.add('index.json',JSON.stringify(rows))
  await zip.add('README.md',instructions(rows,ids))
  for(const [i, src] of pictures.entries()){
    if (!src) continue
    signal.throwIfAborted()
    zip.store('images/'+i+'.png',await image(i))
  }
  if (ids.includes('slide-dust-jacket')) zip.store('examples/images/1.png',await image(6))
  for (const [j,item] of dataset.entries()){
    next(signal,progress,j,dataset.length)
    if(sample(item)) await zip.add('examples/'+item.id+'.json',asText(sample(item)))
    await zip.add('prompts/'+item.id+'.txt', item.agentPromptZh)
    if(item.type==='chart'){
      await zip.add('charts/'+item.id+'.mjs','export const draw = '+drawSource(item)+'\nexport const example = '+JSON.stringify({data:item.data,spec:item.spec})+'\n')
    } else {
      const pages = pagesFor(item).map(({bg,nodes})=>({bg,nodes}))
      await zip.add('pages/'+item.id+'.json',JSON.stringify({pages,ms:item.lesson.sheet?0:item.lesson.ms}))
    }
  }
  next(signal,progress,dataset.length,dataset.length)
  return zip.finish()
}

function contents(title, list) {
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHTML(title)+'</title>'+
    '<style>body{background:#f7f5ef;color:#27251f;margin:4vw;font:16px/1.55 system-ui}h1{font-size:1.5em}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(380px,100%),1fr));gap:36px 22px}article{content-visibility:auto;contain-intrinsic-size:auto 370px}svg{width:100%;height:auto;display:block}h2{font-size:1.08em;margin:14px 0 4px}a{color:#793b18;margin-right:16px}p{margin:6px 0 12px}</style><h1>'+escapeHTML(title)+'</h1><main>'+list.join('')+'</main></html>'
}

export async function editionArchive(entries, signal, progress) {
  if (!entries.length) throw Error('Empty export')
  const charts = entries[0].type === 'chart'
  const zip = new ZipWriter(), list = [], manifest = []
  const image = pictureCache(), used = new Set()
  const render = charts ? null : await import('./slide-cover.jsx')
  const title = (charts ? '图表' : 'PPT')+' · '+entries.length
  for (const [j,item] of entries.entries()) {
    next(signal,progress,j,entries.length)
    const tag = String(j + 1).padStart(3,'0')+' '+safe(item.zh)
    const info = record(item)
    const links = {PPTX:'PPTX/'+tag+'.pptx',指令:'指令/'+tag+'.txt'}
    let preview
    if (charts) {
      preview = renderChart(item)
      links.SVG = 'SVG/'+item.id+'.svg'
      links.JSON = 'data/'+item.id+'.json'
      links.MJS = 'scripts/'+item.id+'.mjs'
      await zip.add(links.SVG,preview)
      await zip.add(links.JSON,asText(item.data))
      await zip.add(links.MJS,chartProgram(item))
      await zip.add(links.PPTX,await chartPptx(item))
    } else {
      const pages=pagesFor(item)
      preview=render.offlineCover(item,pictures,used)
      await zip.add(links.PPTX,await toPptx(pages,item.lesson.sheet?0:item.lesson.ms,image))
    }
    await zip.add(links.指令,item.agentPromptZh)
    manifest.push({...info,links})
    const actions = Object.entries(links).map(([key,path])=>'<a href="'+escapeHTML(encodeURI(path).replaceAll('#','%23'))+'">'+key+'</a>').join('')
    list.push('<article>'+preview+'<h2>'+escapeHTML(tag)+'</h2><p>'+escapeHTML(item.dz)+'</p>'+actions+'</article>')
  }
  for (const n of used) zip.store('images/'+n+'.png',await image(n))
  await zip.add('index.html',contents(title,list))
  await zip.add('index.json',JSON.stringify(manifest))
  next(signal,progress,entries.length,entries.length)
  return zip.finish()
}

export async function workedExample(id) {
  const edit = examples['./examples/'+id+'.json']
  if (edit.pages) return toPptx(edit.pages, edit.ms, i=>getImage(i===1 && id==='slide-dust-jacket'?6:i))
  const example=charts.find(chart=>chart.id===id)
  return chartPptx({...example,...edit})
}
