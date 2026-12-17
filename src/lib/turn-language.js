// Quantized linear model trained on generic examples of dialogue edits.
// It only proposes an edit. Amounts, eligibility, the topic and the actual
// result IDs still come from the query parser and the published index.
import model from './turn-language.json' with {type:'json'}

function atoms(text) {
  const words=text.normalize('NFKC').toLowerCase()
    .replace(/[0-9]+|[二两三四五六七八九十]+|一(?=[个条项套种张份家款])|\b(?:two|three|four|five|six|seven|eight|nine|ten)\b/gu,'#')
    .match(/[a-z]+|[\u3400-\u9fff]|#/gu)||[]
  const result=new Set(words)
  for(const [i,word] of words.entries()){
    if(i)result.add(words[i-1]+'_'+word)
    if(i>1&&word.charCodeAt(0)>127)result.add(words[i-2]+'_'+words[i-1]+'_'+word)
    if(word.length>5)result.add(word.slice(0,4)+'~')
  }
  if(words.length){result.add('^'+words[0]);result.add(words.at(-1)+'$')}
  return result
}
export function predictEdit(text){
  const sums=model.labels.map(()=>0)
  let known=0
  for(const token of atoms(text)){
    if(!Object.hasOwn(model.weights,token))continue
    known++
    const vector=model.weights[token]
    for(let j=0;j<sums.length;j++)sums[j]+=vector[j]
  }
  const scores=sums.map((v,i)=>(v/Math.sqrt(known||1)+model.bias[i])/model.scale)
  const order=scores.map((v,i)=>i).sort((a,b)=>scores[b]-scores[a])
  const [first,second]=order
  return {intent:model.labels[first],strength:scores[first],gap:scores[first]-scores[second],known}
}
