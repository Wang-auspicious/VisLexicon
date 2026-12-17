// Build a filtered view over the current release. Never add new site IDs.
// node scripts/build-site-libraries.mjs CORPUS SITE_DIRECTORY REVIEWS SNAPSHOT
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {projectLibrary} from '../src/lib/site-library-search.js'

const [corpus,siteDir,reviews,snapshot]=process.argv.slice(2)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const read=file=>JSON.parse(fs.readFileSync(file))
const release=read(path.join(snapshot,'subjects.json'))
const bytes=fs.readFileSync(corpus)
assert.equal(sha(bytes).slice(0,16),release.version)
const sites=JSON.parse(bytes).units.filter(unit=>unit.channel==='curation')
assert.equal(sites.length,release.channels.curation)
assert.equal(new Set(sites.map(u=>u.id)).size,sites.length)
const observed=read(reviews)
const items=[]
for(const unit of sites) {
  assert.match(unit.id,/^site--[a-z0-9_.-]+$/i)
  const file=path.join(siteDir,unit.id.slice(6)+'.json')
  const record=fs.existsSync(file)?read(file):null
  if(record)assert.equal(unit.id,'site--'+record.entryId)
  const review=observed[unit.id]
  if(review){
    assert.equal(review.image,unit.previewUrl)
    assert.ok(review.image.startsWith('/shots/')&&!review.image.includes('..'))
    assert.equal(sha(fs.readFileSync(path.resolve(siteDir,'../..',review.image.slice(1)))),review.digest)
  }
  const item=projectLibrary(unit,record,review)
  if(item)items.push(item)
}
const target=path.join(snapshot,'libraries')
fs.mkdirSync(target,{recursive:true})
for(const [name,rows]of [['agents',items.filter(row=>row.score)],['libraries',items]]) {
  const data=JSON.stringify({version:release.version,total:sites.length,items:rows})
  assert.ok(!/file:\/\/\/|[a-z]:[\\/]+users[\\/]/i.test(data))
  fs.writeFileSync(path.join(target,name+'.json'),data)
  console.log(name,rows.length,Buffer.byteLength(data))
}
