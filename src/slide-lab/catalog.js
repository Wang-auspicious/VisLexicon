import {scene} from './scene.js'
import {features,layouts,cues} from './recipes.js'

const topics={
 '章节导航':'Navigation','切换与显影':'Reveals','局部放大':'Magnification','图表讲解':'Charts',
 '表格标注':'Tables','流程拆解':'Diagrams','图片取景':'Photo framing','文字强调':'Typography'
}
export const slideTopics=Object.entries(topics).map(([zh,en])=>({zh,en}))
const cards=[]
function entry(base,op,zh,en,dz,de,group,tags,theme,labels=[]){
 const lesson={base,op,labels,theme,ms:base==='chapter'?2000:900}
 const item={id:'slide-'+base+(op?'-'+op:''),category:'ppt',type:'presentation-resource',resourceKind:'technique',collectionAddition:true,lesson,
   zh,en,dz,de,titleZh:zh,titleEn:en,groupZh:group,groupEn:topics[group],kz:[group,...tags.split(' '),'平滑','翻页'],kw:[topics[group],'Morph',base,op],outputFormat:'PPTX'}
 Object.defineProperties(item,{agentPromptZh:{get:()=>brief(item,false)},agentPromptEn:{get:()=>brief(item,true)}})
 return item
}
for(const [i,[key,zh,en,dz,de,tags]] of features.entries()){
 const group=key==='chapter'?'章节导航':key==='steps'?'流程拆解':tags.includes('局部放大')?'局部放大':'切换与显影'
 cards.push(entry(key,'',zh,en,dz,de,group,tags,[0,3,2,1,4,5,0,3][i%8]))
}
for(let pass=0;pass<cues.length;pass++) for(let j=0;j<layouts.length;j++){
 const index=(j*17)%layouts.length
 const [base,object,other,labels,group,guide]=layouts[index]
 const [op,action,name,how,explain,tags]=cues[(pass+index*3)%cues.length]
 const steps=labels.split(' ')
 const dz=guide+'，'+how
 cards.push(entry(base,op,object+' · '+action,other+' · '+name,dz,explain+' in the '+other.toLowerCase()+'.',group,tags+' '+object,(index+pass)%6,steps))
}
const top=['chapter','fold','mountain','circle','scroll','steps','zoomstrip','carousel','table-shade','column-box','window','side','phrase-rule','line-trail','lensline','curtain','triptych','twins','bread-pointer','sweep','stripes','plan-bracket','zoomin','corner']
const rank=id=>{const i=top.indexOf(id.slice(6));return i<0?top.length:i}
cards.sort((a,b)=>rank(a.id)-rank(b.id))
export default cards

export const pagesFor=(item,en=false)=>[0,1,2].map(n=>scene(item,n,en))
export function brief(item,en=false,ms=item.lesson.ms){
 const pages=pagesFor(item,en)
 const fmt=n=>Number(n.toFixed(2))
 const serial=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!=='id').map(([k,v])=>[k,typeof v==='number'?fmt(v):Array.isArray(v)?v.map(x=>typeof x==='number'?Number(x.toFixed(5)):x):v]))
 const rows=pages.map((page,i)=>{
   const items=page.nodes.map((o,j)=>{
     const obj=serial(o),prev=i?serial(pages[i-1].nodes[j]):{}
     const changes=Object.fromEntries(Object.entries(obj).filter(([k,v])=>JSON.stringify(prev[k])!==JSON.stringify(v)))
     return Object.keys(changes).length?'!!'+o.id+' '+JSON.stringify(changes):''
   }).filter(Boolean)
   return (en?'Slide ':'第 ')+(i+1)+(en?(i?' · changes':' · back to front'):(i?' 页改动':' 页，从底到顶'))+'\n'+items.join('\n')
 })
 const photo=pages[0].nodes.some(o=>o.src!=null)
 const geometry=photo?(en?'Use user pictures for src indices. Keep the same image for the same index. Crop lists the fractions removed from left, top, right and bottom.':'用用户提供的图片替换 src 对应的素材编号，同号始终复用同图。crop 依次为左、上、右、下裁掉的比例，先把原图居中裁成正方形。'):''
 return [
   (en?'Build a three-slide editable PowerPoint detail. ':'请直接交付三页可编辑的 PPTX，只制作这个局部效果。')+(en?item.en:item.zh),
   en?item.de:item.dz+'。',
   item.lesson.op&&!en?'依次聚焦'+item.lesson.labels.join('、')+'。图表示意数据只作演示，替换后按实际数值重算几何比例。':'',
   (en?'Use 960 × 540 pt, origin top left. Background ':'画布 960 × 540 磅，左上角为原点。背景 ')+pages[0].bg,
   en?'Use the listed objects in order. Duplicate the previous slide and apply only the changes. Keep each !! name unique and unchanged.':'按顺序插入原生对象，后两页逐页复制上一页，只改列出的属性。在选择窗格保留 !! 名称，每页内不可重名。',
   en?'x,y,w,h are bounds. Default rectangle, no line or fill. Text is centred unless left=true. Points are relative to the bounding box.':'x、y、w、h 表示左、上、宽、高。默认无填充无描边矩形。size 为字号，ink 为字色，文字默认居中，left 为左对齐。points 为框内归一化顶点，turn 为顺时针角度，alpha 为不透明度。',
   geometry,...rows,
   en?'Apply Morph by object on slides 2 and 3, '+ms+' ms each. Advance on click. Verify forwards and backwards. Use Fade only on unsupported viewers.':'第 2、3 页设置「切换 → 平滑 → 对象」，每次 '+ms+' 毫秒，单击换页。完整放映再倒放，检查移动对象连续、固定对象无跳动。仅在不支持平滑时退为淡化，并说明限制。',
   en?'Use my content in the same roles. Keep text and shapes editable. Return the file, never a flattened screenshot.':'依原有角色替换成我的文案和素材，检查长文字不遮挡。保持文字、图形可编辑，不要整页截图。'
 ].filter(Boolean).join('\n')
}
