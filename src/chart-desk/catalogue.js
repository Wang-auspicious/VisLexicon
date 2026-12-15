import {chartPrompt} from './plate.js'
import {collection} from './collection.js'

import {subjects, editions, styleQueries} from './editions.js'

export function prepare(row) {
  const {slug,topic,style,name:zh,en,why:dz,title,sub,method,check,data:seed,sample,draw}=row
  const [groupZh,groupEn]=subjects[topic]
  const [styleZh,styleEn,paper,ink,muted,rule,colors,serif]=editions[style]
  const item = {
    id:'chart-'+slug,category:'science',type:'chart',collectionAddition:true,
    zh,en,titleZh:zh,titleEn:en,dz,de:row.caption || styleEn+' · '+groupEn,
    groupZh,groupEn,style,styleZh,styleEn,
    kz:[groupZh,styleZh,title,sub,...row.tags.split(' ')],
    kw:[groupEn,styleEn,'SVG','PPTX','PNG','JSON',slug],outputFormat:'SVG',
    searchHints:'图表 数据可视化 数据图表 统计图 信息图 可视化图表 chart dataviz visualization '+styleQueries[style]
      +(row.tags.includes('气泡')?' 气泡图':'')+(row.tags.includes('散点')?' 散点图':'')+(row.tags.includes('热图')?' 热力图':'')
      +(row.tags.includes('网络')?' 关系图':'')+(row.tags.includes('流向')?' 流向图':'')
      +(row.tags.includes('堆叠')?' 堆积图 堆叠图':'')+(row.tags.includes('折线')?' 折线图':'')
      +(row.tags.includes('分布')?' 分布图':''),
    method,check,seed,sample,data:sample?sample(seed):seed,draw,
    spec:{
      width:1000,height:row.h||760,headSize:row.headSize||38,
      title,subtitle:sub,note:'示例数据　·　'+row.note,
      paper:'#'+paper,ink:'#'+ink,muted:'#'+muted,rule:'#'+rule,serif,
      colors:colors.split(' ').map(s=>'#'+s),
      ...row.spec
    }
  }
  Object.defineProperties(item,{
    agentPromptZh:{get:()=>chartPrompt(item)},agentPromptEn:{get:()=>chartPrompt(item,true)}
  })
  return item
}
export default collection.map(prepare)
