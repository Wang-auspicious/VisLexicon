import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {families,effects,normalizeText} from '../src/lib/search-intent.js'
import {language, representativeVariants} from '../src/lib/search-relevance-spoken.js'

// Build projection lists from the exact same evidence as the parent subject.
// A subject can choose a smaller posting only for a named object with proof.
const out=process.argv[2]
const dest=process.argv[3]||out
const index=JSON.parse(fs.readFileSync(path.join(out,'subjects.json')))
const read=url=>JSON.parse(gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(path.join(out,path.basename(url)),'utf8').slice(15)),'base64')))
const terms=[...effects,...language.map(([,re],i)=>['cue'+i,re])]
const names=new Set(['image','design','graphics','science','ppt'])
const map=new Map()
fs.mkdirSync(dest,{recursive:true})
for(const [key,group] of Object.entries(index.subjects)){
 const {rows}=read(group.url)
 if(names.has(key)){
  const entries=rows.map(r=>({r,title:normalizeText(r[2]+' '+r[3]),all:normalizeText([r[2],r[3],r[4],r[5],r[12]].join(' '))}))
  const head=new Set()
  for(const [name,re] of [...terms,...families]){
   const subset=entries.filter(e=>re.test(e.all))
   if(!subset.length) continue
   const best=subset.filter(e=>re.test(e.title)).sort((a,b)=>b.title.length-a.title.length)
   const choices = best.length ? best : subset
   for(const e of choices.slice(0,2)) head.add(e.r)
   if(['drink','float','glass','cue0','cue1'].includes(name)){
    const related=choices.slice().sort((a,b)=>terms.filter(([,test])=>test.test(b.title)).length-terms.filter(([,test])=>test.test(a.title)).length)
    for(const e of related.slice(0,3))head.add(e.r)
   }
  }
  if(key==='image'||key==='graphics'){
   group.facets={}
   for(const [name,re] of terms) {
    if(!['drink','logo','cover','cue0','cue1','cue2','cue5','cue8','cue9'].includes(name)) continue
    const filtered=entries.filter(e=>re.test(e.all)).map(e=>e.r)
    if(filtered.length<8 || filtered.length>rows.length*.45)continue
    const raw=gzipSync(JSON.stringify({topic:key,version:index.version,rows:filtered}),{level:6})
    const file='subject-'+createHash('sha256').update(raw).digest('hex').slice(0,16)+'.js'
    fs.writeFileSync(path.join(dest,file),'export default '+JSON.stringify(raw.toString('base64')))
    group.facets[name]={url:'/assets/'+file,count:filtered.length}
    if(raw.length<=8900)group.facets[name].inline=filtered
   }
  }
  map.set(key,[...head])
 }else{
  for (const channel of ['curation','atlas']) {
    const results=rows.filter(r=>r[1]===channel)
    const family=families.find(f=>f[0]===key)
    const direct=results.filter(r=>family?.[1].test(normalizeText(r[2]+' '+r[3])) &&
      (key!=='stickyTable' || /table|column|表头|列名|表格/i.test(r[2]+' '+r[3])))
    const candidates=direct.length?direct:results
    map.set(key+'/'+channel,candidates.length?[...new Set([...candidates.slice(0,2),candidates.slice().sort((a,b)=>a[2].length-b[2].length)[0]])]:[])
  }
  if(rows.length<=12) index.preview[key]=rows.filter(r=>r[1]==='components')
  const previews=index.preview[key]??=[]
  const existing=new Set(previews.map(row=>row[0]))
  for(const variant of representativeVariants(key,rows)) {
    if(!existing.has(variant[0]))previews.push(variant)
  }
  // Select the strongest published variant of the same named component,
  // keeping its rights and the evidence used during the full comparison.
  const byName=new Map()
  for (const entry of rows) {
    if (entry[1]!=='components')continue
    const k=JSON.stringify([entry[2],entry[6],entry[10]])
    if (!byName.has(k) || byName.get(k)[9]<entry[9]) byName.set(k,entry)
  }
  index.preview[key]=index.preview[key].map(entry=>{
    const candidate=byName.get(JSON.stringify([entry[2],entry[6],entry[10]]))
    return candidate && candidate[0]!==entry[0] ? candidate : entry
  })
 }
}
for(const [key,rows]of map) {
 if(!rows.length)continue
 index.preview[key]=rows.map(row=>{
  const r=row.slice()
  r[4]=r[4].slice(0,65)
  r[5]=r[11]=r[12]=r[13]=''
  return r
 })
}
fs.writeFileSync(path.join(dest,'subjects.json'),JSON.stringify(index))
console.log('projection subjects',Object.keys(index.preview).length, 'preview bytes',gzipSync(JSON.stringify(index.preview)).length)
