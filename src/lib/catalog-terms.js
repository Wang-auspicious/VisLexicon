// Word boundaries are shared by the release compiler and the browser.
// Consecutive Han characters are also searchable without a dictionary.
export function words(text) {
  return String(text||'').normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2')
    .toLowerCase().match(/[a-z0-9][a-z0-9+#]{0,43}|[\p{Script=Han}]+/gu)||[]
}
export function terms(value) {
  const out=[]
  for(const token of words(value)){
    if(/^[a-z0-9]/.test(token)) {
      if(token.length>1)out.push(token)
    } else for(let i=1;i<token.length;i++)out.push(token.slice(i-1,i+1))
  }
  return out
}
export function slot(key,count) {
  let n=2166136261
  for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619)
  return (n>>>0)%count
}
export const canonical = value=>words(value).join(' ')
export function termId(t) {
  return slot(t,4294967296)
}

// The compiler and the query planner must agree on word boundaries and bits.
// The low four bits are reserved for a single framework, never inferred from
// an adjacent result or from a phrase in the user's query.
export const frameworks = ['', 'react', 'vue', 'svelte', 'angular', 'solid', 'preact',
  'react-native', 'astro', 'html', 'svg', 'javascript', 'vanilla', 'css']
export const traits = Object.freeze(Object.fromEntries([
  'adjustable','icon','animated','static','paired','dark','light','minimal',
  'monochrome','colorful','red','orange','yellow','green','cyan','blue','purple','pink',
  'glass','gradient','responsive','headless','repository',
].map((key,i)=>[key,2**(i+4)])))

export function phrases(text,max=4) {
  const tokens=words(text)
  const result=[]
  for(let i=0;i<tokens.length;i++){
    if(!/^[a-z0-9]/.test(tokens[i]))continue
    let key=tokens[i]
    for(let j=i+1;j<Math.min(i+max,tokens.length);j++){
      if(!/^[a-z0-9]/.test(tokens[j]))break
      key+=' '+tokens[j]
      if(key.length<=44)result.push(key)
    }
  }
  return result
}

// Exact identifiers have a separate namespace. Whitespace, case and code
// separators do not change identity. Keep '+', '#' and every numeral.
export function identity(value){
  return String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}+#]/gu,'')
}
export function identityKey(value){
  const key=identity(value)
  if(key.length<2||key.length>140)return ''
  return '='+termId(key).toString(36)+termId(' '+key).toString(36)
}

export function spellingKey(value){
  return termId(String(value||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')).toString(36)
}
