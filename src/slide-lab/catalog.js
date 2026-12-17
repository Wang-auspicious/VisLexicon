import {sheets as previous} from './editorial.js'
import {layouts as additions} from './compositions.js'
const sheets=[...additions,...previous]
import {motions} from './motions.js'
import {brief} from './presentation.js'
export {brief,pagesFor} from './presentation.js'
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
