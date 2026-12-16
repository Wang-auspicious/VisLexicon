import {useEffect, useRef, useState} from 'react'
import './downloads.css'

const works = [
  ['slide-chapter','经营汇报平滑导航','Sliding chapter bar'],
  ['chart-supply-mosaic','出版采购矩形图','Print procurement mosaic'],
]

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export default function Downloads({entries, en, category}) {
  const [job,start] = useState(null)
  const [info,show] = useState('')
  const controller=useRef(null)
  const chooser=useRef(null)
  const title = category === 'ppt' ? 'PPT' : en ? 'Charts' : '图表'
  useEffect(() => () => controller.current?.abort(),[])
  const exportFile=async(id,label)=>{
    if (controller.current) return
    const action=new AbortController()
    controller.current=action
    start(id)
    show(en?'Preparing…':'正在准备…')
    try {
      const {toolArchive,editionArchive,workedExample} = await import('./archives.js')
      const { signal }=action
      signal.throwIfAborted()
      const progress=(n,total)=>{
        if(n%5===0 || n===total)show((en?'Preparing ':'正在打包 ')+n+' / '+total)
      }
      const data = await (id==='tool' ? toolArchive(signal, progress)
        : id==='collection' ? editionArchive(entries,signal,progress) : workedExample(id))
      signal.throwIfAborted()
      download(data,label+(['tool','collection'].includes(id)?'.zip':'.pptx'))
      show((en?'Download started · ':'已开始下载 · ')+(data.size/1048576).toFixed(1)+' MB')
    } catch(error) {
      if(!action.signal.aborted) {
        console.error(error)
        show(en?'Could not prepare the files. Please retry.':'未能生成文件，请重试。')
      }
    } finally {
      if(action===controller.current) {
        controller.current=null
        start(null)
      }
    }
  }
  return <div className="rl-files">
    <button type="button" className="rl-model-pill" onClick={()=>{show('');chooser.current.showModal()}}>
      <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 12v4h14v-4"/></svg>
      {en?'Download files':'下载合集与工具'}
    </button>
    <dialog ref={chooser} aria-label={en?'Download files':'下载合集与工具'} className="rl-download-sheet" onClose={()=>{controller.current?.abort();controller.current=null;start(null)}}>
      <header>
        <h2>{en?'Download files':'下载合集与工具'}</h2>
        <button type="button" aria-label={en?'Close':'关闭'} onClick={()=>chooser.current.close()}>×</button>
      </header>
      <p>{en?'Built in this browser. Keep this panel open during export.':'文件在本机生成。打包时请保持面板打开。'}</p>
      <button type="button" className="rl-file-row" disabled={!!job || !entries.length} onClick={()=>exportFile('collection',title+'-'+entries.length)}>
        <b>{title} · {entries.length.toLocaleString()} {en?'selected':'项'}</b><span>ZIP ↓</span>
        <small>{en?'All matching pages, previews, instructions and editable slides.':'含所有符合筛选条件的条目、预览、指令与可编辑 PPTX。'}
          {category==='science'?(en?' Includes SVG, JSON and source code.':'附 SVG、数据和绘图脚本。'):entries.length>300 ? (en?' Large archive. Filter by topic to reduce its size.':'整库文件较大，可先按主题筛选。'):''}</small>
      </button>
      <button type="button" className="rl-file-row" disabled={!!job} onClick={()=>exportFile('tool','Taste-Agent')}>
        <b>{en?'Offline Agent toolkit':'Agent 离线复现工具'}</b><span>ZIP ↓</span>
        <small>{en?'All charts and slide details. Search and edit offline with Node.js.':'包含全部图表和 PPT 细节。解压后可用 Node.js 检索、改稿和生成文件。'}</small>
      </button>
      <h3>{en?'Worked examples':'改稿示例'}</h3>
      {works.map(([id,zh,label])=><button key={id} type="button" className="rl-file-row" disabled={!!job} onClick={()=>exportFile(id,en?label:zh)}>
        <b>{en?label:zh}</b><span>PPTX ↓</span>
      </button>)}
      <footer><span role="status">{info}</span>{job&&<button type="button" onClick={()=>{controller.current?.abort();show(en?'Cancelled':'已取消')}}>{en?'Cancel':'取消打包'}</button>}</footer>
    </dialog>
  </div>
}
