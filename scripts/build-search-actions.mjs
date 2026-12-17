// Project specific actions from the same release rows and their original
// cards. Bare input/button requests still search the complete subject.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {normalizeText} from '../src/lib/search-intent.js'
const [snapshot,...archives] = process.argv.slice(2)
const index = JSON.parse(fs.readFileSync(path.join(snapshot,'subjects.json')))
function read(url,topic) {
  const paths = archives.map(dir=>path.join(dir,path.basename(url)))
  const file = paths.find(item=>fs.existsSync(item))
  const content = fs.readFileSync(file,'utf8')
  const compressed = Buffer.from(JSON.parse(content.slice('export default '.length)), 'base64')
  assert.ok(url.includes(createHash('sha256').update(compressed).digest('hex').slice(0,16)))
  const part = JSON.parse(gunzipSync(compressed))
  assert.equal(part.version,index.version)
  assert.equal(part.topic,topic)
  return part
}
const evidence={
  input:/clearable|clear (?:button|input|search|trigger|value)|with clear|allow ?clear|show clear|on clear|clear icon|清空|清除|一键删除/,
  button:/\b(?:back|scroll|return|go) ?(?:to )?top\b|回到顶部|返回顶部|一键回顶|回顶|返回页首/,
}
const directory=path.join(snapshot,'actions')
fs.mkdirSync(directory,{recursive:true})
for(const [topic,pattern] of Object.entries(evidence)) {
  const group=index.subjects[topic]
  const {rows}=read(group.url,topic)
  assert.equal(rows.length,group.count)
  const details=new Map([group.details,group.related].filter(Boolean).flatMap(url=>read(url,topic).details))
  const entries=[]
  for(const row of rows) {
    const [id,,zh,en,summary,description,,,,,,,,props]=row
    assert.ok(details.has(id))
    const data=normalizeText([zh,en,summary,description,props].join(' '))
    if(pattern.test(data))entries.push([row,details.get(id)])
  }
  assert.ok(entries.length>0 && entries.length<rows.length)
  const part={version:index.version,topic,entries}
  const text=JSON.stringify(part)
  assert.ok(!/file:\/\/\/|[a-z]:[\\/]+users[\\/]/i.test(text))
  fs.writeFileSync(path.join(directory,topic+'.json'),text)
  console.log('verified actions',topic,entries.length,'of',rows.length)
}
