// Build a local, read-only MCP projection. Only controls already bound to
// the same published ID by the search catalogue are eligible.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {gunzipSync} from 'node:zlib'

const [directory,input,output]=process.argv.slice(2)
assert(directory&&input&&output,'Expected catalog directory, verified definitions and a new database path')
assert(!existsSync(output),'Choose a new output file before switching versions')
const manifest=JSON.parse(readFileSync(path.join(directory,'catalog.json'),'utf8'))
const definitions=new Map(JSON.parse(readFileSync(input,'utf8')).items.map(r=>[r.id,r]))
function read(url){
  assert(/^\/assets\/(?:cards|lex)-[a-f0-9]{16}\.js$/u.test(url))
  const source=readFileSync(path.join(directory,path.basename(url)),'utf8')
  assert(source.startsWith('export default '))
  const packed=Buffer.from(JSON.parse(source.slice(15)),'base64')
  assert(url.endsWith(createHash('sha256').update(packed).digest('hex').slice(0,16)+'.js'))
  const result=JSON.parse(gunzipSync(packed))
  assert.equal(result.version,manifest.version)
  return result
}
const {keys,lists}=read(manifest.properties)
const slots=new Map()
for(const [i,key] of keys.entries()){
  for(const index of lists[i]){
    if(!slots.has(index))slots.set(index,new Set())
    slots.get(index).add(key)
  }
}
const db=new DatabaseSync(output)
try{
  db.exec('CREATE TABLE release(catalog TEXT, properties TEXT); CREATE TABLE controls(id TEXT PRIMARY KEY, document TEXT NOT NULL) WITHOUT ROWID; BEGIN')
  db.prepare('INSERT INTO release VALUES(?,?)').run(manifest.version,manifest.properties)
  const save=db.prepare('INSERT INTO controls VALUES(?,?)')
  let exact=0,partial=0,skipped=0
  for(const file of manifest.cards){
    const {offset,items}=read(file)
    for(const [i,unit]of items.entries()){
      const allowed=slots.get(offset+i)
      if(!allowed)continue
      assert.equal(unit.channel,'components')
      const {id,nameZh,nameEn,codeResource:code}=unit
      const record=code?.id===id&&code?.controlsReady&&Array.isArray(code.controls)?code:definitions.get(id)
      if(!record||record.id!==id||(record.sourceId&&code?.sourceId&&record.sourceId!==code.sourceId)){
        skipped++
        continue
      }
      const controls=(record.controls||[]).filter(c=>allowed.has(c.key||c.prop||c.name))
      if(!controls.length){skipped++;continue}
      if(controls.length===allowed.size)exact++
      else partial++
      save.run(id,JSON.stringify({id,nameZh,nameEn,sourceUrl:unit.sourceUrl,previewUrl:unit.previewUrl,
        description:unit.descriptionZh,sourceId:code?.sourceId,controls}))
    }
  }
  assert.equal(exact+partial+skipped,slots.size)
  assert.equal(partial+skipped,0,'Incomplete control evidence; do not activate this projection')
  db.exec('COMMIT')
  console.log(JSON.stringify({records:slots.size,exact,partial,skipped}))
}finally{
  db.close()
}
