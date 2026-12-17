// Facets are independent. “or” joins alternatives of the same kind; a
// preference, negation, or conjunction in another clause cannot relax it.
const optional=/(?:最好(?:是)?|优先|尽量|偏好|如果可以|可选|能有更好|\bprefer(?:ably|red)?\b|\bideally\b|\boptional\b|\bif possible\b)/iu
const ignore=/(?:不限|无所谓|不要求|无须|无需|不强求|不必|不需要|\bany\b|\bneed not\b|\bnot necessarily\b)\s*$/iu
const denied=/(?:不要|不想要?|不含|排除|禁止|别给我?|不接受|不能(?:是|有|用|带|含)?|不支持|不用|不用给我|没有|不带|只排除|\bwithout\b|\bexcept\b|\bnot\b|\bno\b|\bexclude\b)\s*(?:有|带|用|是)?\s*$/iu
const required=/(?:只想要|只要|只看|必须|一定|严格|仅限|限定|硬性|只接受|\bonly\b|\bmust\b|\brequired\b)/iu
const alternative=/^(?:\s*(?:框架|协议|许可|授权|版|的|都行|也行|任选|either|licenses?)\s*)*\s*(?:或者|或是?|还是|斜杠|\/|\||\bor\b)\s*(?:用|是|选|要)?\s*$/iu
const part=/[，,。;；！？!?\n]|但(?:是)?|不过|\bbut\b|(?=最好|优先|必须|一定要|只要|只看|限定|仅限|尽量|\bprefer|\bonly\b|\bmust\b)/iu

export function conditions(text) {
  return (text||'').split(part).map(s=>s.trim()).filter(Boolean)
    .map(text=>({text,optional:optional.test(text),strict:required.test(text)}))
}

export function facets(text,definitions) {
  const clauses=[],strict=[],no=[],prefer=[]
  for(const clause of conditions(text)){
    const hits=[]
    for(const [key,re] of definitions) {
      for(const found of clause.text.matchAll(new RegExp(re.source,'giu'))){
        hits.push({key,start:found.index,end:found.index+found[0].length})
      }
    }
    hits.sort((a,b)=>a.start-b.start || b.end-a.end)
    let last=null,group,exclude=false
    for(const hit of hits){
      if(last&&last.end>hit.start)continue
      const left=clause.text.slice(last?.end||0,hit.start)
      const right=clause.text.slice(hit.end)
      if(ignore.test(left)||/^\s*(?:不限|无所谓|不强求|都可以的?|都行吗)/u.test(right)&&!last)continue
      const either=Boolean(last&&alternative.test(left))
      if(!last||!either&&!/^\s*(?:和|以及|及|、|\band\b)\s*$/i.test(left))exclude=denied.test(left)
      if(exclude)no.push(hit.key)
      else if(clause.optional||/^\s*(?:优先|更好|也可以|可选)/u.test(right))prefer.push(hit.key)
      else if(either&&group)group.push(hit.key)
      else {group=[hit.key];clauses.push(group);if(clause.strict)strict.push(group)}
      last=hit
    }
  }
  return {clauses,strict,yes:[...new Set(clauses.flat())],no:[...new Set(no)],prefer:[...new Set(prefer)]}
}
export function accepts(values,terms){
  return terms.clauses.every(group=>group.some(k=>values.includes(k)))&&!terms.no.some(k=>values.includes(k))
}
