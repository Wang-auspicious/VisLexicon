import {sheets} from './editorial.js'
import {motions} from './motions.js'
import {scene} from './scene.js'
import {features,layouts,cues} from './recipes.js'

const topics={
 '章节导航':'Navigation','切换与显影':'Reveals','局部放大':'Magnification','图表讲解':'Charts',
 '表格标注':'Tables','流程拆解':'Diagrams','图片取景':'Photo framing','文字强调':'Typography'
}
export const slideTopics=Object.entries(topics).map(([zh,en])=>({zh,en}))
const cards=[]
function entry(base,op,zh,en,dz,de,group,tags,theme,labels=[],extra={}){
 const lesson={base,op,labels,theme,ms:base==='chapter'?2000:900,...extra}
 const item={id:'slide-'+base+(op?'-'+op:''),category:'ppt',type:'presentation-resource',resourceKind:'technique',collectionAddition:true,lesson,
   zh,en,dz,de,titleZh:zh,titleEn:en,groupZh:group,groupEn:topics[group],kz:[group,...tags.split(' '),...(extra.sheet?['静态','单页','版式','构图','布局']:['平滑','翻页','动效'])],kw:[topics[group],extra.sheet?'Layout':'Morph',base,op],outputFormat:'PPTX'}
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
 const move=['图表讲解','流程拆解','图片取景','文字强调'].includes(group)
 const topic=move&&op==='focus'?'局部放大':move&&op==='veil'?'切换与显影':group
 cards.push(entry(base,op,object+' · '+action,other+' · '+name,dz,explain+' in the '+other.toLowerCase()+'.',topic,group+' '+tags+' '+object,(index+pass)%6,steps))
}
const originalTop=['chapter','fold','mountain','circle','scroll','steps','zoomstrip','carousel','table-shade','column-box','window','side','phrase-rule','line-trail','lensline','curtain','triptych','twins','bread-pointer','sweep','stripes','plan-bracket','zoomin','corner']
const front=["ridgebook","circlepress","decisiongrid","typegrid","leadchart","nestedframe","mapdive","macrosteps","orchard","statmargin","quoteform","handover","chapter","anchorprint","grouphead","planes","slivers","twinchart","method","locator","splitseason","sideindex","horizonlens","beforeafter","shareddot","stackreport","talltype","opening","chapterlist","ramp","funnelreport","sequence","maggrid","orbitstudy","timelineboard","contrast","flyout","timelinezoom","mountain","curtain"]
const top=[...front,...originalTop]
const rank=id=>{const i=top.indexOf(id.slice(6));return i<0?top.length:i}
const classic=cards.splice(0)
const singles=sheets.map((sheet,i)=>entry(sheet.base,'',sheet.zh,sheet.en,sheet.dz,'One editable slide · '+sheet.en,sheet.group,sheet.tip+' '+sheet.nodes.map(o=>o.text||'').join(' '),i%6,[],{sheet,tip:sheet.tip}))
const sequences=motions.map(([key,zh,en,dz,tip,group],i)=>entry(key,'',zh,en,dz,'Three editable states · '+en,group,tip,i%6,[],{sequence:true,ms:1200,tip}))
for(let i=0;i<Math.max(singles.length,sequences.length);i++){
 if(singles[i])cards.push(singles[i])
 if(sequences[i])cards.push(sequences[i])
}
cards.push(...classic)
cards.sort((a,b)=>rank(a.id)-rank(b.id))
export default cards

export const pagesFor=(item,en=false)=>item.lesson.sheet?[item.lesson.sheet]:[0,1,2].map(n=>scene(item,n,en))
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
 const sheet=item.lesson.sheet
 const program=sheet?(en?'Make one editable PowerPoint slide. ':'请制作一页可编辑的 PPTX，不添加切换动画。'):(en?'Build a three-slide editable PowerPoint detail. ':'请直接交付三页可编辑的 PPTX，只制作这个局部效果。')
 return [
   program+(en?item.en:item.zh),
   en?item.de:item.dz+'。',
   item.lesson.tip?(en?'Layout note (Chinese): ':'')+item.lesson.tip+'。':'',
   sheet?(en?'Preserve grouping, white space and alignment. Use my data to recalculate plotted shapes.':'先识别标题、主图和辅助说明的位置。替换内容时先按语义换行，再调整栏宽，不压扁图片。示例数据不能当作事实，按实际数值重算图形比例。'):'',
   item.lesson.op&&!en?'依次聚焦'+item.lesson.labels.join('、')+'。图表示意数据只作演示，替换后按实际数值重算几何比例。':'',
   (en?'Use 960 × 540 pt, origin top left. Background ':'画布 960 × 540 磅，左上角为原点。背景 ')+pages[0].bg,
   sheet?(en?'Use native objects in the specified stacking order.':'从底到顶建立原生对象。图形与文字保持分层，不能把整个版面铺成底图。'):en?'Use the listed objects in order. Duplicate the previous slide and apply only the changes. Keep each !! name unique and unchanged.':'按顺序插入原生对象，后两页逐页复制上一页，只改列出的属性。在选择窗格保留 !! 名称，每页内不可重名。',
   en?'x,y,w,h are bounds. Default rectangle, no line or fill. Text is centred unless left=true. Points are relative to the bounding box.':'x、y、w、h 表示左、上、宽、高。默认无填充无描边矩形。size 为字号，ink 为字色，文字默认居中，left 为左对齐。points 为框内归一化顶点，turn 为顺时针角度，alpha 为不透明度。',
   geometry,...rows,
   sheet?'':en?'Apply Morph by object on slides 2 and 3, '+ms+' ms each. Advance on click. Verify forwards and backwards. Use Fade only on unsupported viewers.':'第 2、3 页设置「切换 → 平滑 → 对象」，每次 '+ms+' 毫秒，单击换页。完整放映再倒放，检查移动对象连续、固定对象无跳动。仅在不支持平滑时退为淡化，并说明限制。',
   en?'Use my content in the same roles. Keep text and shapes editable. Return the file, never a flattened screenshot.':'依原有角色替换成我的文案和素材，检查长文字不遮挡。保持文字、图形可编辑，不要整页截图。'
 ].filter(Boolean).join('\n')
}
