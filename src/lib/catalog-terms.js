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
