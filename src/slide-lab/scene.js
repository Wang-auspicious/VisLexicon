import {advance} from './advanced.js'
// All values in points. Geometry and object names are shared by the preview, prompt and native slides.
export function scene(item,t,en=false){
 const {base,op,labels,theme}=item.lesson
 const [bg,ink,accent,pale]=palettes[theme]
 const paper='#ffffff',dark='#17202c'
 const words=en&&labels.some(s=>/[\u3400-\u9fff]/u.test(s))?['A','B','C']:labels
 const nodes=[],targets=[]
 const add=(id,x,y,w,h,options)=>nodes.push({id,x,y,w,h,...options})
 const rect=(id,x,y,w,h,fill,extra={})=>add(id,x,y,w,h,{fill,...extra})
 const txt=(id,x,y,w,h,text,size,color=ink,bold=true,left=false)=>add(id,x,y,w,h,{text,ink:color,bold,size,left})
 const dot=(id,x,y,r,fill,extra={})=>rect(id,x-r,y-r,r*2,r*2,fill,{kind:'ellipse',...extra})
 const edge=(id,x,y,x2,y2,color,l=4)=>{
   const w=Math.hypot(x2-x,y2-y)
   rect(id,(x+x2-w)/2,(y+y2-l)/2,w,l,color,{turn:Math.atan2(y2-y,x2-x)*180/Math.PI})
 }
 const photo=(id,x,y,w,h,src,u=.5,v=.5,z=1,kind='rect',extra={})=>{
   const cw=Math.min(1,w/h)/z,ch=Math.min(1,h/w)/z
   const l=Math.max(0,Math.min(1-cw,u-cw/2)),top=Math.max(0,Math.min(1-ch,v-ch/2))
   add(id,x,y,w,h,{src,kind,crop:[l,top,1-l-cw,1-top-ch],...extra})
 }
 const poly=(id,x,y,w,h,fill,points)=>rect(id,x,y,w,h,fill,{points})
 const w3=i=>[0,1,2].forEach(i)
 const inkOn=c=>parseInt(c.slice(1,3),16)*.3+parseInt(c.slice(3,5),16)*.59+parseInt(c.slice(5,7),16)*.11>156?dark:paper
 const ex=base==='chapter'
 if(item.lesson.sequence){
   advance(base,t,en,{rect,add,txt,poly,dot,edge,photo,inkOn,bg,accent,pale,ink,paper,dark})
 }else if(ex){
   const list=en?['Background','Methods','Results']:['研究背景','研究方法','研究结果']
   rect('active',45+t*290,70,282,88,accent)
   w3(i=>txt('chapter'+i,45+i*290,70,282,88,list[i],32,i===t?inkOn(accent):ink))
   rect('track',46,197,868,2,pale)
   txt('number',45,262,230,145,'0'+(t+1),104,accent)
   txt('line',298,286,620,80,(en?['What changed?','How did we test it?','What did we find?']:['问题从哪里来','怎样开展验证','得到了什么结论'])[t],46,ink,true,true)
   rect('progress',46,468,(t+1)*289,7,accent)
 }else if(base==='fold'){
   const s=[110,250,395][t],y=[116,77,38][t],f=(960-2*s)/2
   rect('panel',480-s,y,s*2,540-y*2,accent)
   txt('folio',480-s,170,s*2,134,'03',t===0?81:114,inkOn(accent))
   txt('title',480-s,307,s*2,62,en?'MATERIAL':'材料实验',t===0?24:36,inkOn(accent))
   for(const k of [-1,1]){
    const x=k<0?0:480+s,r=k<0?1:0
    poly('flap'+k,x,y,f,540-y*2,accent,[[r,0],[1-r,.14],[1-r,.86],[r,1]])
    poly('crease'+k,x,y,f,540-y*2,ink,[[r,0],[r*.79+(1-r)*.21,.03],[r*.79+(1-r)*.21,.97],[r,1]])
   }
 }else if(base==='mountain'){
   const paths=[[[224,173,71,248],[295,356,150,65],[445,79,70,342],[515,356,150,65],[665,173,71,248]],[[133,125,156,331],[289,260,112,196],[401,59,158,397],[559,260,112,196],[671,125,156,331]],Array.from({length:5},(_,i)=>[192*i,0,192,540])]
   paths[t].forEach(([x,y,w,h],i)=>add('stroke'+i,x,y,w,h,{src:2,crop:[x/960,(210+y)/960,1-(x+w)/960,1-(210+y+h)/960]}))
 }else if(['circle','side','lensline','twins','zoomstrip'].includes(base)){
   const u=[.28,.5,.72][t],v=[.36,.54,.42][t],src=base==='twins'||base==='circle'?3:base==='zoomstrip'?0:2
   if(base==='circle'||base==='zoomstrip'){
    photo('photo',0,0,960,540,src)
    if(base==='circle')photo('lens',u*960-126,v*960-210-126,252,252,src,u,v,2.2,'ellipse',{stroke:paper,line:8})
    else photo('band',0,85+t*116,960,140,src,.5,(365+t*116)/960,1.55,'rect',{stroke:paper,line:5})
   }else if(base==='twins'){
    w3(i=>{if(i<2)photo('macro'+i,42+i*458,58,418,418,src,u+(i-.5)*.27,v,1.9,'ellipse')})
   }else{
    photo('photo',35,38,464,464,src)
    const x=35+u*464,y=38+v*464
    rect('sample',x-63,y-63,126,126,null,{stroke:paper,line:5,kind:base==='side'?'rect':'ellipse'})
    if(base==='lensline')edge('leader',x+63,y,740,270,accent,5)
    photo('detail',556,86,368,368,src,u,v,464/126,base==='side'?'rect':'ellipse',{stroke:accent,line:5})
   }
 }else if(base==='scroll'){
   for(let j=0;j<7;j++){
     const y=98+(j-2*t)*118
     rect('track'+j,88,y-8,737,100,j%2?pale:accent)
     const color=inkOn(j%2?pale:accent)
     txt('number'+j,109,y,110,82,'0'+(j+1),36,color)
     txt('topic'+j,253,y,480,82,(en?['Outline','Brief','Research','Design','Build','Review','Launch']:['项目总览','问题定义','用户调研','原型设计','方案制作','效果复核','成果交付'])[j],35,color,true,true)
   }
   rect('top-cover',65,0,784,82,bg);rect('bottom-cover',65,454,784,86,bg)
   rect('track',890,72,8,396,pale);rect('thumb',890,72+132*t,8,132,accent)
 }else if(base==='zoomin')photo('camera',0,0,960,540,0,.5,.49,1+.62*t)
 else if(base==='carousel'){
   w3(i=>{const size=i===t?428:264;photo('print'+i,480+(i-t)*374-size/2,270-size/2,size,size,[1,0,2][i])})
 }else if(base==='corner'){
   photo('full',0,0,960,540,2)
   const size=[212,430,960][t],h=[212,430,540][t]
   photo('inset',[696,265,0][t],[277,55,0][t],size,h,2,.62,.42,2.25,'rect',{stroke:paper,line:5})
 }else if(base==='sweep'){
   const x=[170,480,790][t]
   add('left',0,0,x,540,{src:0,crop:[0,210/960,1-x/960,210/960]})
   add('right',x,0,960-x,540,{src:1,crop:[x/960,210/960,0,210/960]})
   rect('divider',x-3,0,6,540,paper);dot('handle',x,270,24,paper);txt('arrows',x-23,247,46,46,'↔',26,dark)
 }else if(['curtain','window','stripes'].includes(base)){
   photo('scene',0,0,960,540,base==='window'?2:1)
   const r=[.86,.52,.035][t]
   if(base==='stripes')for(let i=0;i<7;i++)rect('blade'+i,i*960/7,0,r*960/7,540,ink)
   if(base==='window')for(let i=0;i<2;i++)rect('cover'+i,0,i*(540-r*270),960,r*270,ink)
   if(base==='curtain')for(let i=0;i<2;i++)rect('door'+i,i*(960-r*480),0,r*480,540,accent)
 }else if(base==='steps'){
   w3(i=>{
    poly('arrow'+i,36+i*296,183,297,174,i===t?accent:pale,[[0,0],[.85,0],[1,.5],[.85,1],[0,1],[.15,.5]])
    txt('step'+i,71+i*296,208,230,124,(en?['Define','Test','Apply']:['提出问题','验证假设','形成结论'])[i],34,inkOn(i===t?accent:pale))
   })
 }else{
   const heights=[138,237,183],xs=[186,480,774],ys=[145,270,395]
   const label=(i,x,y,w,h,size=32,c=ink)=>txt('label'+i,x-w/2,y-h/2,w,h,words[i],size,c)
   const track=(x,y,u,v)=>edge('edge'+nodes.length,x,y,u,v,pale,10)
   const focus=(x,y,w,h)=>targets.push({x:x-w/2,y:y-h/2,w,h})
   if(['trend','route','orbit','merge','split','line','vertical','road'].includes(base)){
     let pts={trend:[352,129,256],route:[340,180,180],orbit:[358,114,358],merge:[153,375,270],split:[270,153,375],line:[270,270,270],vertical:ys,road:[360,270,165]}[base].map((y,i)=>[xs[i],y])
     if(base==='merge')pts=[[216,145],[216,395],[738,270]]
     if(base==='split')pts=[[222,270],[742,145],[742,395]]
     if(base==='vertical')pts=ys.map(y=>[360,y])
     if(base==='merge'||base==='split'){
       const hub=base==='merge'?2:0
       pts.forEach(([x,y],i)=>{if(i!==hub)track(x,y,...pts[hub])})
     }else if(base==='route'){
       track(...pts[0],480,340);track(480,340,...pts[1]);track(...pts[1],...pts[2])
     }else{
       track(...pts[0],...pts[1]);track(...pts[1],...pts[2])
       if(base==='orbit')track(...pts[2],...pts[0])
     }
     pts.forEach(([x,y],i)=>{
       if(base==='road'){rect('post'+i,x-3,y,6,440-y,pale);dot('foot'+i,x,440,9,ink)}
       dot('node'+i,x,y,base==='trend'?17:27,accent)
       if(base==='vertical'){label(i,520,y,200,55);focus(464,y,300,88)}
       else{label(i,x,y+63,176,48,30);focus(x,y+24,192,127)}
     })
   }else w3(i=>{
     const x=xs[i],y=ys[i],h=heights[i],id='unit'+i
     switch(base){
     case 'tabs':rect(id,x-128,140,256,88,pale);label(i,x,184,246,84,34,inkOn(pale));focus(x,184,256,88)
       if(!i){rect('divider',58,255,844,3,ink);rect('body',58,305,487,20,pale);rect('body2',58,354,658,20,pale)}break
     case 'rail':rect(id,130,y-37,287,74,pale);label(i,273,y,252,70,32,inkOn(pale));rect('r'+i,516,y-15,[300,230,342][i],22,accent);focus(273,y,287,74);break
     case 'folio':rect(id,x-113,373,226,3,ink);label(i,x,416,210,60,33);rect('bar'+i,x-108,76,216,227,pale);focus(x,405,226,74);break
     case 'bread':label(i,x,270,200,80,42);if(i!==2)txt(id,x+108,211,78,118,'›',65,accent);focus(x,270,198,88);break
     case 'ticket':poly(id,x-93,74,186,356,accent,[[0,0],[1,0],[1,1],[.5,.82],[0,1]]);label(i,x,203,178,76,38,inkOn(accent));focus(x,252,186,356);break
     case 'pill':rect(id,x-121,216,242,108,pale,{kind:'roundRect'});label(i,x,270,234,85,39,inkOn(pale));focus(x,270,242,108);break
     case 'number':label(i,x,270,244,185,136);focus(x,270,220,174);break
     case 'index':rect(id,557,y-39,260,78,pale);label(i,687,y,258,76,34,inkOn(pale));txt('no'+i,145,y-36,140,72,'0'+(i+1),40,accent);rect('line'+i,288,y,220,2,ink);focus(687,y,260,78);break
     case 'column':case 'stem':case 'pair':case 'bridge':{
       const top=base==='bridge'?[286,163,163][i]:389-h
       const bottom=base==='bridge'&&i===1?286:389
       const width={column:124,stem:9,pair:73,bridge:188}[base]
       rect(id,x-width/2+(base==='pair'?42:0),top,width,bottom-top,accent)
       if(base==='stem')dot('head'+i,x,top,22,accent)
       if(base==='pair')rect('rear'+i,x-78,384-h*.72,72,5+h*.72,pale)
       if(base==='bridge'&&i<2)rect('jump'+i,x+94,top,106,2,ink)
       txt('n'+i,x-90,top-(base==='stem'?82:62),180,50,(base==='bridge'?['42','+50','92']:['46','79','61'])[i],32)
       label(i,x,426,188,48,27);focus(x,(top+374)/2,205,374-top+6);break}
     case 'bars':case 'score':case 'bench':{
       label(i,168,y,176,58,30)
       if(base!=='bars')rect('base'+i,293,y-24,523,48,pale,{kind:base==='score'?'roundRect':'rect'})
       rect(id,293,y-24,h*2,48,accent,{kind:base==='score'?'roundRect':'rect'})
       if(base==='bench')rect('aim'+i,700,y-41,5,82,ink)
       focus(555,y,541,81);break}
     case 'scatter':for(let j=0;j<13;j++)dot(id+'x'+j,x+74*Math.sin(j*14),430-h+61*Math.cos(j*1.8),6+j%5,accent)
       label(i,x,450,190,46,26);focus(x,430-h,195,166);break
     case 'bubble':dot(id,x,414-h*.74,h*.42,accent);label(i,x,414-h*.74,157,48,27,inkOn(accent));focus(x,414-h*.74,h*.9,h*.9);break
     case 'range':rect(id,x-6,145,12,250,pale);rect('range'+i,x-30,385-h,60,h,accent);dot('end'+i,x,385-h,14,ink);label(i,x,434,170,48,28);focus(x,270,132,278);break
     case 'blocks':for(let j=0;j<25;j++)rect(id+'x'+j,x-97+(j%5)*40,128+Math.floor(j/5)*40,34,34,j<[9,21,15][i]?accent:pale)
       label(i,x,391,180,58,33);focus(x,225,210,210);break
     case 'table':case 'spec':case 'cell':case 'matrix':{
       rect(id,106,y+47,748,2,pale);label(i,197,y,180,54,30)
       w3(j=>{const u=407+j*173
         if(base==='matrix'){for(let k=0;k<3;k++)dot(id+'x'+j+'x'+k,u+(k-1)*31,y,11,k<((j+2*i)%3+1)?accent:pale)}
         else txt(id+'x'+j,u-65,y-25,130,50,(base==='table'?[[86,112,130],[45,52,56],[41,60,74]]:[[8,12,15],[38,75,96],[21,39,52]])[i][j]+'',32,j===2?accent:ink)
       })
       if(base==='cell')focus(407+i*173,y,125,73)
       else if(base==='spec')focus(197,y,170,79)
       else focus(480,y,750,88)
       break}
     case 'thead':label(i,x,138,223,58);rect(id,x-114,184,228,4,accent)
       w3(j=>txt(id+j,x-105,214+j*74,210,66,String(16*i+9*j+37),37))
       focus(x,266,237,342);break
     case 'plan':label(i,155,y,172,52,29);rect('row'+i,276,y-2,562,4,pale);rect(id,282+i*142,y-22,h,44,accent,{kind:'roundRect'});focus(282+i*142+h/2,y,h+14,67);break
     case 'month':w3(j=>{const u=314+j*166;rect(id+'c'+j,u-69,y-44,138,88,j===1?accent:pale);txt(id+j,u-67,y-36,134,72,String(4+i*7+j).padStart(2,'0'),38,inkOn(j===1?accent:pale))});focus(480,y,144,91);break
     case 'rise':rect(id,x-122,359-97*i,244,92,accent);label(i,x,405-97*i,234,70,33,inkOn(accent));focus(x,405-97*i,244,92);break
     case 'funnel':case 'stack':{
       const l=base==='stack'?560:736-171*i
       poly(id,480-l/2,y-46,l,92,accent,base==='stack'?[[0,0],[.92,0],[1,1],[.08,1]]:[[0,0],[1,0],[.88,1],[.12,1]])
       label(i,480,y,l*.65,64,33,inkOn(accent));focus(480,y,l,92);break}
     case 'photos':case 'round':case 'portrait':case 'contact':case 'detail':case 'arch':case 'cut':{
       const [l,q]=({photos:[268,243],round:[241,241],portrait:[232,362],contact:[241,188],detail:[220,315],arch:[243,345],cut:[240,244]})[base]
       const cy=base==='cut'?354-i*83:270
       if(base==='contact')rect('film'+i,x-134,143,268,254,ink)
       const src=base==='detail'?3:base==='photos'||base==='portrait'?2:base==='round'?0:[1,0,2][i]
       const kind=base==='round'?'ellipse':'rect'
       photo(id,x-l/2,cy-q/2,l,q,src,[.2,.5,.8][i],base==='detail'?.27+.24*i:.5,base==='detail'?2.4:base==='round'?2:base==='photos'?1.45:1,kind)
       if(base==='contact')for(let j=0;j<6;j++)rect(id+'p'+j,x-105+j*39,153,14,10,bg)
       focus(x,cy,l,q);break}
     case 'strip':photo(id,102,y-48,756,96,2,.5,.28+i*.23,1+i*.45);focus(480,y,756,96);break
     case 'quote':label(i,480,y,640,78,53,i===1?accent:ink);focus(480,y,301,87);break
     case 'formula':label(i,x,266,205,70,44);if(i<2)txt(id,x+106,226,82,80,'×',45,accent);focus(x,266,190,94);break
     case 'lineage':rect(id,x-100,111,200,260,pale)
       for(let j=0;j<3+i;j++)rect(id+'a'+j,x-77,144+43*j,j===i?148:108,j===i?22:10,j===i?accent:inkOn(pale))
       label(i,x,416,173,45,28);focus(x,242,202,265);break
     case 'caption':photo(id,x-112,91,224,253,[3,1,2][i]);label(i,x,398,220,55,32);focus(x,398,194,69);break
     case 'word':label(i,x,264,205,202,155,i===1?accent:ink);focus(x,264,204,206);break
     case 'data':label(i,x,270,262,122,76,i===1?accent:ink);focus(x,270,248,124);break
     case 'phrase':label(i,x,270,201,115,61,i===1?accent:ink);focus(x,270,204,120);break
     default:throw Error('Unknown layout '+base)
     }
   })
   const target=targets[t],{x,y,w,h}=target,cx=x+w/2,cy=y+h/2
   const signal=inkOn(bg)===paper?'#ffd945':'#cf391d'
   const ring=(id,x,y,w,h)=>rect(id,x,y,w,h,null,{stroke:signal,line:6})
   switch(op){
     case 'box':ring('frame',x-7,y-7,w+14,h+14);break
     case 'shade':{
       const mask={alpha:.67}
       rect('north',0,0,960,y,'#090d19',mask)
       rect('south',0,y+h,960,540-y-h,'#090d19',mask)
       rect('west',0,y,x,h,'#090d19',mask)
       rect('east',x+w,y,960-x-w,h,'#090d19',mask);break}
     case 'rule':rect('rule',x,y+h+8,w,10,signal);break
     case 'tag':dot('badge',x+w-12,y+1,28,signal);txt('step',x+w-39,y-26,54,54,String(t+1),26,inkOn(signal));break
     case 'bracket':for(let i=0;i<2;i++){
       const a=i?x+w+8:x-8,b=i?y+h+8:y-8
       rect('cornerX'+i,i?a-46:a,b,46,7,signal)
       rect('cornerY'+i,i?a-7:a,i?b-39:b,7,46,signal)
     }break
     case 'focus':case 'lift':{
       const zoom=op==='focus'
       const z=zoom?Math.min(2.12,846/w,408/h):1.08
       for(const o of nodes){
         const dx=o.x+o.w/2-cx,dy=o.y+o.h/2-cy
         if(!zoom&&(Math.abs(dx)>w/2+2||Math.abs(dy)>h/2+2))continue
         o.x=(zoom?480:cx)+(o.x-cx)*z;o.y=(zoom?270:cy)+(o.y-cy)*z
         o.w*=z;o.h*=z
         if(o.size){
           o.size*=z
           if(zoom&&o.x<0&&o.x+o.w>0)o.x=-o.w-8
           if(zoom&&o.x<960&&o.x+o.w>960)o.x=968
           if(zoom&&o.y<0&&o.y+o.h>0)o.y=-o.h-8
           if(zoom&&o.y<540&&o.y+o.h>540)o.y=548
         }
       }
       if(!zoom)rect('baseline',cx-w*.42,y+h*1.06+7,w*.84,6,signal)
       break}
     case 'veil':targets.forEach((q,j)=>{if(j)rect('lid'+j,q.x-3,q.y-3,q.w+6,(q.h+6)*(j>t?1:.002),bg)})
       rect('pointer',x,y+h+6,w,5,signal);break
     case 'pointer':{
       const offset=['column','pair','stem','bridge'].includes(base)?Math.min(y-45,base==='stem'?87:68):0
       poly('pointer',cx-20,Math.max(5,y-43-offset),40,37,signal,[[.32,0],[.68,0],[.68,.45],[1,.45],[.5,1],[0,.45],[.32,.45]]);break}
     case 'trail':targets.forEach((q,j)=>dot('check'+j,q.x+q.w/2,q.y+q.h+19,11,j<=t?signal:bg,{stroke:signal,line:4}))
       ring('here',cx-20,y+h,40,39);break
     default:throw Error('Unknown cue '+op)
   }
 }
 return {bg,nodes}
}
const palettes=[
 ['#f8f6f0','#1c2232','#244bbb','#dce6f2'],
 ['#fffbf0','#182611','#34644d','#d6e4ba'],
 ['#1c1b26','#fff5e9','#ff865b','#514957'],
 ['#eeefff','#181947','#5036ab','#d6cff8'],
 ['#102c31','#f7f9ee','#8de3c9','#36585e'],
 ['#fff3ea','#381b1a','#b93423','#f5cbb3']
]
