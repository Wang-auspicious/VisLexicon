import {sheets as previous} from './editorial.js'
import {layouts as additions} from './compositions.js'
const sheets=[...additions,...previous]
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
 const hints=extra.sheet ? ['静态排版','幻灯片布局','PPT排版','PPT布局','版式设计','单页设计'] : ['平滑过渡','翻页动画','平滑切换']
 if(!extra.sheet && group==='章节导航')hints.push('平滑导航','滚动导航','滑动导航')
 if(extra.sheet && /论文|学术|答辩|研究汇报|实验设计/.test(zh+tags+dz))hints.push('论文答辩','学术汇报','答辩排版')
 if(extra.sheet && extra.sheet.nodes.some(o=>o.src!=null))hints.push('图文排版','图片排版','摄影排版')
 item.searchHints=hints.join(' ')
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
const top=['title-window','birdwing','micro-cell','chapter','back-to-back','mapdive','stage-pass','study-grid',...previous.map(p=>p.base),...originalTop]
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
 const serial=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!=='id').map(([k,v])=>[k,k==='paths'?v.map(path=>path.map(pt=>pt.map(x=>Number(x.toFixed(4))))):typeof v==='number'?fmt(v):Array.isArray(v)?v.map(x=>typeof x==='number'?Number(x.toFixed(5)):x):v]))
 const rows=pages.map((page,i)=>{
   const items=page.nodes.map((o,j)=>{
     const obj=serial(o),prev=i?serial(pages[i-1].nodes[j]):{}
     const changes=Object.fromEntries(Object.entries(obj).filter(([k,v])=>JSON.stringify(prev[k])!==JSON.stringify(v)))
     return Object.keys(changes).length?'!!'+o.id+' '+JSON.stringify(changes):''
   }).filter(Boolean)
   return (en?'Slide ':'第 ')+(i+1)+(en?(i?' · changes':' · back to front'):(i?' 页改动':' 页，从底到顶'))+'\n'+items.join('\n')
 })
 const sourceIds=[...new Set(pages.flatMap(p=>p.nodes.map(n=>n.src).filter(id=>id!=null)))]
 const photo=sourceIds.length>0
 const roles=en?['red poppy on ivory','upward gaze, orange collar','peaks with lake reflection','amber bottle','apple and leaf','curved facade','profile in red fabric','breaking surf','interlocking metal','magnolia branches','tram at night','poppy against black','lemons and shadows']
   :['浅底红花','橙色高领仰面人像','山谷湖面与倒影','琥珀瓶与球形瓶盖','带叶红苹果','白色弧形建筑','红衣侧面人像','卷起的海浪','交叠金属环','玉兰花枝','夜色电车','黑底橙花','柠檬切面与投影']
 const sourceNote=photo?(en?'Image roles, replace with semantic equivalents. ':'示例素材的作用，按构图换成用户提供的相近素材。')+sourceIds.map(id=>'src '+id+' = '+roles[id]).join(en?', ':'，'):''
 const geometry=photo?(en?'Use user pictures for src indices. Keep the same image for the same index. Crop lists the fractions removed from left, top, right and bottom.':'用用户提供的图片替换 src 对应的素材编号，同号始终复用同图。crop 依次为左、上、右、下裁掉的比例。'):''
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
   en?'x,y,w,h are bounds. Default rectangle, no line or fill. Text is centred unless left=true or right=true. Points are relative to the bounding box.':'x、y、w、h 表示左、上、宽、高。默认无填充无描边矩形。size 为字号，ink 为字色，文字默认居中，left 为左对齐，right 为右对齐。points 为框内归一化顶点，turn 为顺时针角度，alpha 为不透明度。',
   pages[0].nodes.some(o=>o.paths)?(en?'paths are separate subpaths within the unit box. Subtract holes. open=true draws strokes only.':'paths 是同一个自定义形状内的多条轮廓。各顶点用框内的 0 到 1 坐标，依次连线闭合，反向的内圈挖空。open 为 true 时保持开口。带 src 的对象把照片按 crop 裁剪后填入轮廓，不能用矩形直接替代。'):'',
   pages[0].nodes.some(o=>o.serif)?(en?'serif=true means Georgia and SimSun.':'serif 为 true 时数字和英文用 Georgia，中文用宋体，其余正文用 Arial 和微软雅黑。'):'',
   pages.some(p=>p.nodes.some(n=>n.flipX))?(en?'flipX=true mirrors that object about its vertical centre line, after cropping.':'flipX 为 true 时，先裁切照片，再沿自身垂直中线水平翻转该对象。'):'',
   sheet?.check?(en?'Verify: ':'验收时检查')+sheet.check+'。':'',
   sourceNote,geometry,
   photo?(en?'Square crops use a shared source. Start with a square framing the subject. For [l,t,r,b], the visible box is (l,t) to (1-r,1-b). Apply the shape mask after cropping.':'先把同一素材定成一张正方形母图，同源的所有窗口共用它。若主体偏离中心，先平移母图取景框。crop = [l,t,r,b] 时，保留从 (l,t) 到 (1−r,1−b) 的区域。最后按轮廓剪裁，同一细节在主图和放大图中要能对应。'):'',
   ...rows,
   sheet?'':en?'Apply Morph by object on slides 2 and 3, '+ms+' ms each. Advance on click. Verify forwards and backwards. Use Fade only on unsupported viewers.':'第 2、3 页设置「切换 → 平滑 → 对象」，每次 '+ms+' 毫秒，单击换页。完整放映再倒放，检查移动对象连续、固定对象无跳动。仅在不支持平滑时退为淡化，并说明限制。',
   en?'Use my content in the same roles. Keep text and shapes editable. Return the file, never a flattened screenshot.':'依原有角色替换成我的文案和素材，检查长文字不遮挡。保持文字、图形可编辑，不要整页截图。'
 ].filter(Boolean).join('\n')
}
