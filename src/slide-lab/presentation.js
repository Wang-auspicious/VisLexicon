import {scene} from './scene.js'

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
