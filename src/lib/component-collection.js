const headers = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../collection-data/{index,sources}.js', { eager: true }) : {}
const sheets = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../collection-data/{s[0-9]*,runtime,utility}.js') : {}
const sources = headers['../collection-data/sources.js']?.default ?? {}
const records = headers['../collection-data/index.js']?.default ?? []
const behavior = {
  hover: ['移入控件，查看悬停反馈。','Move the pointer over the control.'],
  toggle: ['点击控件，比较选中与未选中的状态。','Click to compare selected and unselected states.'],
  input: ['在示例框中输入文字，查看焦点和输入反馈。','Type sample text to see how the field responds.'],
  motion: ['打开预览查看原始 CSS 动画。','Open the preview to see the original CSS animation.'],
}
const size = {key:'size', prop:'size', kind:'slider', type:'number', label:'Size', labelZh:'尺寸', labelEn:'Size', min:24, max:180, step:2, default:80}
function iconControls(lib) {
  if (lib === 'p') return [size, {key:'weight',prop:'weight',label:'Weight',labelZh:'字重',labelEn:'Weight',kind:'segmented',options:['regular','bold'],default:'regular'}]
  const prop = lib === 't' ? 'stroke' : 'strokeWidth'
  return [size, {key:prop,prop,kind:'slider',type:'number',label:'Stroke',labelZh:'线宽',labelEn:'Stroke',min:0.5,max:4,step:0.25,default:1.5}]
}
const byId = new Map()
export const collectionItems = mapCollection(records, sources, byId)

export function mapCollection(records, sources, byId) {
  return records.map(([id,lib,title,zh,en,kind,author,path,words],position) => {
    const [name,sourceId,license,prefix] = sources[lib]
    const url = prefix + path.split('/').map(encodeURIComponent).join('/')
    const vector = kind === 'vector'
    const type = vector ? 'vector-symbol' : kind === 'motion' ? 'css-motion' : 'html-control'
    const label = lib==='p' ? ['调整图标大小，切换常规和粗体。','Adjust size and switch between regular and bold weights.']
      : ['调整图标大小和描边线宽。','Adjust the size and stroke width.']
    const [descriptionZh, descriptionEn] = vector ? label : behavior[kind]
    const controls = vector ? iconControls(lib) : []
    const codeResource={id,sourceId,sourceName:name,sourceUrl:url,controls,controlsReady:true,license,sourceAvailable:true,
      previewStatus:'verified',previewUrl:'/component-sandbox/?id='+id,detailUrl:'/data/component-code/items/'+id+'.json'}
    const item={id,kind:'website-component',componentType:type,channel:'components',nameZh:title,nameEn:title,
      source:{name,nameEn:name,url},sourceUrl:url,descriptionZh,descriptionEn,
      tags:[zh,en,vector?name:author,...words.split(',').filter(Boolean)],codeResource,
      previewUrl:'collection:'+id,previewKind:'image',offers:[{scope:'source-code',sourceAvailable:true,license,sourceCost:'free',access:'free'}]}
    byId.set(id,{item,lib,position,path,author})
    return item
  })
}

async function assets(position) {
  const key = 's'+String(Math.floor(position/64)).padStart(3,'0')
  const module = await sheets['../collection-data/'+key+'.js']()
  return module.default[position%64]
}

export async function collectionPoster(id) {
  const {lib,position}=byId.get(id)
  const [image]=await assets(position)
  if (lib==='u') return 'data:image/webp;base64,'+image
  const svg=image.replace(/<svg[^>]*>/,tag=>tag.replace(/width="80"/,'width="360"').replace(/height="80"/,'height="224"')
    .replace(/viewBox="0 0 (\d+) (\d+)"/,(_,w,h)=>'viewBox="'+[-w*2,-h*1.055,w*5,h*3.11].join(' ')+'"'))
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}

export async function collectionDetail(id) {
  const record=byId.get(id)
  if(!record)return null
  const {item,lib,position,path,author}=record
  const [name,pkg,spdx,prefix,text]=sources[lib]
  const raw=await assets(position)
  const component=lib==='t' ? author : lib==='p'?author+'Icon':author.split('-').map(word=>word[0]?.toUpperCase()+word.slice(1)).join('')
  const exported=component.match(/^[0-9]/)?'Icon'+component:component
  const source=lib==='u'?raw[1]:'import { '+exported+' } from '+JSON.stringify(pkg)+'\n\nexport default function Preview() {\n  return <'+exported+' size={80} '+(lib==='p'?'weight="regular"':lib==='t'?'stroke={1.5}':'strokeWidth={1.5}')+' />\n}'
  return {...item.codeResource,title:{zh:item.nameZh,en:item.nameEn},description:{zh:item.descriptionZh,en:item.descriptionEn},
    files:[{path:lib==='u'?path:'Preview.jsx',content:source}],author:lib==='u'?author:name,
    sourceUrl:item.sourceUrl,license:{spdx,text,url:lib==='u'?prefix+'LICENSE':prefix+'LICENSE'}}
}

const loaders=new Map()
export function collectionStage(id) {
  const record=byId.get(id)
  if (!record)return null
  if (!loaders.has(id)) loaders.set(id,async()=>{
    const {lib,position,item,author}=record
    // All icon stages share the same runtime. Download it while the icon sheet loads.
    const [sheet, runtime] = await Promise.all([
      assets(position),
      lib === 'u' ? null : sheets['../collection-data/runtime.js'](),
    ])
    const [,data,bg,scale,utility] = sheet
    const policy="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-stageRuntime'; img-src data:; base-uri 'none'; form-action 'none'"
    const head='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'">'
    const container='html,body{margin:0}body{display:grid;place-items:center;min-height:100vh;background:'+(bg||'#f5f3f0')+';font:16px system-ui;color:#141414}'
    let html
    if(lib==='u'){
      const classes=utility?(await sheets['../collection-data/utility.js']()).default:''
      const script='document.addEventListener("submit",e=>e.preventDefault(),true);document.addEventListener("click",e=>{if(e.target.closest("a"))e.preventDefault()},true);window.__SANDBOX_STATUS__={ok:true};parent.postMessage({type:"vislexicon:ready"},"*")'
      html=head+'<style>'+classes+container+'body>main{display:grid;place-items:center;width:max-content;max-width:100%;box-sizing:border-box;zoom:'+scale+'}</style></head><body><main>'+data+'</main><script nonce="stageRuntime">'+script+'</script></body></html>'
    }else{
      const payload=JSON.stringify([lib,author,data]).replaceAll('<','\\u003c')
      html=head+'<style>'+container+'</style></head><body><div id="root"></div><script nonce="stageRuntime">window.item='+payload+';'+runtime.default.replaceAll('</script','<\\/script')+'</script></body></html>'
    }
    return {default:{document:{html,controls:item.codeResource.controls}}}
  })
  return loaders.get(id)
}
