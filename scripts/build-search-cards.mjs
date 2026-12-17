// Add the fields used by the search drawer to a verified subject snapshot.
// Existing component cards retain the source and permission data of the release.
import {titleBucket} from '../src/lib/search-titles.js'
import {unitFileName} from '../src/lib/static-search-paths.js'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import path from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [input,base,preview,out]=process.argv.slice(2)
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16)
const index=read(path.join(preview,'subjects.json'))
assert.equal(index.version,sha(readFileSync(input)))
const corpus=new Map(read(input).units.map(row=>[row.id,row]))
assert.equal(corpus.size,index.size)
mkdirSync(out,{recursive:true})
function unpack(url){
  const file=path.basename(url)
  const data=readFileSync([base,preview].map(dir=>path.join(dir,file)).find(existsSync),'utf8')
  const bytes=Buffer.from(JSON.parse(data.slice('export default '.length)),'base64')
  assert.ok(file.includes(sha(bytes)))
  const body=JSON.parse(gunzipSync(bytes))
  assert.equal(body.version,index.version)
  return body
}
const safe=(key,val)=>typeof val==='string'&&/^file:\/\/\/[a-z]:\/assets\/[\w.-]+$/i.test(val)
  ? new URL(val).pathname.slice(3) : val
function encode(data){
  const raw=JSON.stringify(data,safe)
  assert.ok(!/file:\/\/\/|[a-z]:[\\/]+users[\\/]/i.test(raw),'Invalid asset URL')
  return raw
}
function card(unit){
  const {componentType,sourceUrl,previewUrl,previewKind,thumbnail,source,sourceSiteId,entryId,
    offers,verification,relatedSites,resourceType,sectionsEn,sectionsZh,tagFacets,descriptionZh,descriptionEn,
    license,tags=[]}=unit
  return {componentType,sourceUrl,previewUrl,previewKind,thumbnail,source,sourceSiteId,entryId,
    offers,verification,relatedSites,resourceType,sectionsEn,sectionsZh,tagFacets,descriptionZh,descriptionEn,
    license,tags}
}
const previewIds=new Set(Object.values(index.preview).flat().map(row=>row[0]))
const previews=new Map()
let total=0, count=0
for(const [topic,group] of Object.entries(index.subjects)){
  const {rows}=unpack(group.url)
  assert.equal(group.count,rows.length)
  const cards=new Map(group.details ? unpack(group.details).details : [])
  const other=[]
  for(const [id,channel] of rows){
    const row=corpus.get(id)
    assert.equal(row.channel,channel)
    const item=channel==='components'?cards.get(id):card(row)
    assert.ok(item && Array.isArray(item.tags))
    if(channel!=='components')other.push([id,item])
    if(previewIds.has(id)&&!previews.has(id)){
      const {componentType,previewUrl,previewKind,resourceType,tags,codeResource}=item
      const img=previewUrl||codeResource?.poster
      // The candidate is clickable while ranking. Keep evidence and actions
      // such as the source licence on the fully loaded card only.
      previews.set(id,[componentType,img?.replaceAll(id,'{id}'),previewKind,tags.slice(0,3),resourceType])
    }
  }
  if(!other.length)continue
  // Resource cards often repeat the very same title and description. Store
  // each card next to its ranking row so compression can reuse the text.
  const joined=other.length===rows.length
  const body=joined ? {entries:rows.map((row,i)=>[row,other[i][1]])} : {details:other}
  const raw=gzipSync(encode({version:index.version,topic,...body}),{level:joined?9:6})
  const file='related-'+sha(raw)+'.js'
  writeFileSync(path.join(out,file),'export default '+JSON.stringify(raw.toString('base64')))
  group.related='/assets/'+file
  if(joined) {
    group.joined=true
    const byId=new Map(other)
    for(const facet of Object.values(group.facets || {})) {
      const records=unpack(facet.url)
      assert.equal(records.topic,topic)
      assert.equal(records.rows.length,facet.count)
      const entries=records.rows.map(row=>{
        assert.ok(byId.has(row[0]))
        return [row,byId.get(row[0])]
      })
      const packed=gzipSync(encode({version:index.version,topic,entries}),{level:9})
      const filename='related-'+sha(packed)+'.js'
      writeFileSync(path.join(out,filename),'export default '+JSON.stringify(packed.toString('base64')))
      Object.assign(facet,{related:'/assets/'+filename,joined:true})
    }
  }
  total+=raw.length
  count++
}
assert.equal(previews.size,previewIds.size)
index.cardPreviews=Object.fromEntries(previews)

// Exact component names share the prepared manifest with the global bar.
// Keep full details outside the entry module and validate all identifiers.
const [prepared,cardRoot]=process.argv.slice(6)
if(prepared && cardRoot){
  const names=read(prepared).prepared
  const buckets=Array.from({length:16},()=>[])
  for(const [id,titles] of Object.entries(names)){
    if(!Array.isArray(titles)||!titles.length)continue
    const unit=corpus.get(id)
    assert.ok(unit && unit.channel==='components',id)
    const filename=path.join(cardRoot,unitFileName(id))
    const source=existsSync(filename)?read(filename):unit
    assert.equal(source.id,id)
    assert.ok(source.codeResource,id)
    buckets[titleBucket(id)%buckets.length].push([id,{
      ...card(unit),id,nameZh:unit.nameZh,nameEn:unit.nameEn||unit.nameZh,
      channel:unit.channel,kind:unit.kind,codeResource:source.codeResource
    }])
  }
  index.prepared=buckets.map(details=>{
    const raw=gzipSync(encode({version:index.version,topic:'prepared',details}),{level:6})
    const file='names-'+sha(raw)+'.js'
    writeFileSync(path.join(out,file),'export default '+JSON.stringify(raw.toString('base64')))
    return '/assets/'+file
  })
  console.log('prepared',buckets.reduce((n,group)=>n+group.length,0))
}
writeFileSync(path.join(out,'subjects.json'),encode(index))
console.log('related',count,total,'preview cards',previews.size,gzipSync(encode(index.cardPreviews)).length)
