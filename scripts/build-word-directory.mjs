// Derive the browser's two on-demand directories from the released index.
// Retain the full directory as a fallback for older releases and new scripts.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync, brotliCompressSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {termGroup, decodeDirectory} from '../src/lib/word-directory.js'

const [archive, snapshot] = process.argv.slice(2)
const release = JSON.parse(fs.readFileSync(path.join(snapshot,'subjects.json')))
const filename = path.basename(release.lexicon)
const payload = fs.readFileSync(path.join(archive,filename),'utf8')
const bytes = Buffer.from(JSON.parse(payload.slice('export default '.length)), 'base64')
assert.ok(filename.includes(createHash('sha256').update(bytes).digest('hex').slice(0,16)))
const {version, directory} = JSON.parse(gunzipSync(bytes))
assert.equal(version,release.version)
const out = path.join(snapshot,'terms')
fs.mkdirSync(out,{recursive:true})
const groups = {han:[],latin:[]}
for (const entry of directory) {
  const group = termGroup(entry[0])
  if (group) groups[group].push(entry)
}
let verified = 0
for (const [group, rows] of Object.entries(groups)) {
  rows.sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)
  let previous = 0
  const binary = []
  function append(n) {
    assert.ok(Number.isSafeInteger(n) && n>=0 && n<=0xffffffff)
    while (n>=128) {
      binary.push((n%128)+128)
      n=Math.floor(n/128)
    }
    binary.push(n)
  }
  for (const [word,slot,count] of rows) {
    if (group==='han') {
      const key=word.charCodeAt(0)*65536+word.charCodeAt(1)
      append(key-previous)
      previous=key
    } else {
      assert.ok(word.length<=255)
      binary.push(word.length,...Buffer.from(word,'ascii'))
    }
    assert.ok(slot>=0 && slot<512 && slot<release.words.length)
    binary.push(slot%256)
    append((count-1)*2+Math.floor(slot/256))
  }
  const text=JSON.stringify({version,group,packed:Buffer.from(binary).toString('base64'),size:rows.length})
  const decoded=decodeDirectory(JSON.parse(text),version,release.words.length)
  for (const [word,slot,count] of rows) assert.deepEqual(decoded.get(word),{slot,count})
  fs.writeFileSync(path.join(out,group+'.json'),text)
  verified+=decoded.size
  console.log(group,decoded.size,'Brotli',brotliCompressSync(text).length)
}
console.log('verified',verified,'original fallback',directory.length-verified)
