import {styleQueries, editions} from '../chart-desk/editions.js'

const normalize = value => String(value || '').normalize('NFKC').trim().toLowerCase()
const aliases = Object.entries(editions).map(([key,[name]])=>[name,key])
for (const key of ['report','news','field','journal']){
  const words=styleQueries[key].split(' ')
  aliases.push([words[0],key],...words.filter(w=>/^(?:mckinsey|wsj|scmp)$/.test(w)).map(w=>[w,key]))
}
aliases.push(['wall street journal','news'], ['south china morning post','field'])
aliases.sort(([a],[b])=>b.length-a.length)

// Keep repeated channel names, style filters and subject words separate.
export function splitEditionQuery(raw) {
  const q=normalize(raw).replace(/^(?:ppt|图表|数据可视化)(?=\p{Script=Han}{2})/u,'')
  const match=aliases.find(([term])=>q===term||q.startsWith(term) && !/[a-z]/.test(q[term.length]||''))
  const rest=match ? q.slice(match[0].length).replace(/^(?:式|风格|风|的|图表|[\s,，·])+/, '') : q
  return {style:match?.[1], terms:rest.split(/\s+/u).filter(Boolean)}
}

export function matchesEdition({style,terms}, text, chart, group) {
  if(style && (!chart || group!==editions[style][0]))return false
  return terms.every(term=>{
    if(text.includes(term))return true
    const short=chart&&term.length>2?term.replace(/(?:图表|图|风格)$/u,''):term
    return Boolean(short&&text.includes(short))
  })
}

// Exact editorial names and compound styles take precedence over bigram recall.
// General library queries and offer constraints continue through the existing ranker.
export function phraseCandidates(query,units,limit) {
  if(!units.length || !query.trim())return null
  const kind=units[0].previewKind
  if(!['vector-chart','slide-layout'].includes(kind)||!units.every(u=>u.previewKind===kind))return null
  const parsed=splitEditionQuery(query)
  const chart=kind==='vector-chart'
  if(!parsed.terms.length&&!parsed.style)return null
  const rows=[]
  for(const unit of units){
    const text=normalize([unit.nameZh,unit.nameEn,unit.descriptionZh,unit.descriptionEn,unit.searchEn,...(unit.tags||[])].filter(Boolean).join(' '))
    if(!matchesEdition(parsed,text,chart,chart ? unit.styleZh : null))continue
    const score=normalize(query)===normalize(unit.nameZh)||normalize(query)===normalize(unit.nameEn)?100:1
    rows.push({unit,score,matched:[query],conflicts:[]})
  }
  if(!rows.length&&!parsed.style)return null
  return rows.sort((a,b)=>b.score-a.score).slice(0,limit)
}
