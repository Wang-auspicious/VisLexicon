import series from './series.js'
import review from './review.json' with { type: 'json' }

export const groups = [...new Map(series.map(r => [r.group,{zh:r.group,en:r.groupEn}])).values()]
const hold = new Set(review)
export const idFor = key => 'print-lab-' + key
export const removedPreview = id => hold.has(id)
export function promptFor(r,values,text,en=false,seconds=4) {
  const controls = r.controls.map(([label,,,,unit,english],i)=>(en?english:label)+' '+values[i]+unit).join(en?', ':'、')
  const input = r.more
    ? en ? 'Use the supplied images in order and take the aspect ratio from the first image. ' : '按顺序使用所给照片，画幅跟随第一张。'
    : en ? 'Edit the supplied image at its original aspect ratio. ' : '直接处理我上传的原图，按原比例输出'
  const label = r.letter ? (en?' Set the exact text ':' 准确排入文字 ')+JSON.stringify(text)+(en?'. ':'。') : ''
  if(en) return input+'Return the finished '+(r.motion?'video':'PNG')+'. '+r.en+'. '+r.methodEn+label+' Settings: '+controls+'. Measure pixel values on a 640 px long edge and rescale proportionally. '+(r.motion?'Render '+seconds+' seconds at 24 fps. Sample a full cycle without repeating the last frame; keep identity stable. ':'')+'Do not add a logo, watermark or unrequested type. If direct editing is unavailable use Canvas 2D or Python to process the source. If the matching offline HTML is attached use its render() function for exact coordinates.'
  return input+(r.more?'输出':'')+(r.motion?'一段 '+seconds+' 秒的循环视频':'一张 PNG 成图')+'。目标为「'+r.title+'」。'+r.method+'。'+(r.controls.length>2||r.keyframes?r.manual+'。':'')+label+'参数设为'+controls+'。像素参数以长边 640 px 为基准，按实际尺寸等比换算。'+(r.motion?'按每秒 24 帧从原片逐帧渲染，最后一帧不要重复首帧，保持主体身份稳定。':'')+'保留主体特征，不额外加字、签名或水印。'+r.fix+'。如无法直接编辑，请用 Canvas 2D 或 Python 实际执行并交付文件；附带离线 HTML 时按其中 render 函数精确复现。'
}
function example(r) {
  const values=r.controls.map(c=>c[3])
  const prompt=promptFor(r,values,'FORMA')
  const promptEn=promptFor(r,values,'FORMA',true)
  return {id:idFor(r.key),category:'graphics',type:'image-effect',resourceType:'image-effect',
    titleZh:r.title,titleEn:r.en,topicZh:r.group,topicEn:r.groupEn,preview:r.preview,
    descriptionZh:r.method+'。',descriptionEn:r.methodEn,previewWidth:420,previewHeight:420,
    tags:[r.motion?'动态预览':'可调参数',r.motion?'AE':'PS',...r.controls.map(c=>c[0]),r.letter?'文字':'照片',r.fix],
    tagsEn:[r.groupEn,r.motion?'After Effects':'Photoshop',...r.controls.map(c=>c[5])],
    comparison:{kind:'separate',before:r.source,after:r.preview},collectionAddition:true,recipe:r,
    agentPromptZh:prompt,agentPromptEn:promptEn,prompt,promptEn}
}
export function withStudio(archive) {
  const checked=[], pending=[]
  for (const item of archive) {
    if (item.id === 'gfx-halftone-dot-screen-024') continue
    if (!removedPreview(item.id)) { checked.push(item);continue }
    const { preview,comparison,previewWidth,previewHeight,...entry }=item
    pending.push({...entry, textOnly:true})
  }
  return [...series.map(example), ...checked, ...pending]
}
