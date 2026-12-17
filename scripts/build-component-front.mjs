import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { prioritizeComponents, decorateComponentPage } from '../src/lib/component-order.js'
import { mapCollection } from '../src/lib/component-collection.js'

const src=path.resolve(process.argv[2],'src')
const destination=path.join(src,'search-snapshot')
const input=JSON.parse(readFileSync(path.join(destination,'first.json'),'utf8'))
const data=async file=>(await import(pathToFileURL(path.join(src,file)))).default
const entries=await data('curated-additions/extra-components.js')
const order=await data('curated-additions/components.js')
const collection=mapCollection(await data('collection-data/index.js'),await data('collection-data/sources.js'),new Map())
const extra=entries.concat(collection)
assert.equal(new Set(extra.map(r=>r.id)).size,extra.length)
assert.equal(order.version,input.result.indexVersion)
assert.ok(entries.length>=input.result.limit)
assert.ok(collection.every(r=>/^(ui-[a-f0-9]{18}|mark-[tlp]-[a-f0-9]{16})$/.test(r.id)))
const first=prioritizeComponents(input.result,'',order)
const result=decorateComponentPage(first,'',first,extra)
assert.equal(result.allCount,input.result.allCount+extra.length)
assert.equal(result.units.length,first.limit)
const projection={result,previews:input.previews,extraIds:entries.map(e=>e.id)}
const assets=[]
const literal=JSON.stringify(projection,(key,value)=>{
  if(typeof value!=='string'||!value.startsWith('file:'))return value
  const url=fileURLToPath(value)
  const relative=path.relative(src,url).replaceAll('\\','/')
  assert.ok(!relative.startsWith('..') && existsSync(url) && /^[-\w/]+\.(?:png|webp|svg|jpg)$/.test(relative),relative)
  assets.push('../'+relative)
  return '@@front'+(assets.length-1)
}).replace(/"@@front(\d+)"/g,(_,i)=>'new URL('+JSON.stringify(assets[Number(i)])+',import.meta.url).href')
assert.ok(!/file:\/\/|[a-z]:[\\/]+users[\\/]/i.test(literal))
const output=path.join(destination,'component-front.js')
writeFileSync(output,'export default '+literal+'\n')
writeFileSync(path.join(destination,'component-count.json'),JSON.stringify(result.allCount))
assert.deepEqual((await import(pathToFileURL(output))).default,projection)
console.log('front verified', result.allCount, result.units.length, assets.length, literal.length)

// A full deployment has a release-wide inventory. Its counts describe
// the same publications as the category browsers, including replacements.
const manifest=path.join(destination,'subjects.json')
const counts={}
if(existsSync(manifest)) {
  const {subjects,channels}=JSON.parse(readFileSync(manifest,'utf8'))
  assert.equal(channels.components,result.allCount)
  for(const name of ['graphics','ppt','science','image','design']) {
    assert.ok(Number.isSafeInteger(subjects[name]?.count))
    counts[name]=subjects[name].count
  }
  assert.equal(counts.design+counts.image,channels.skills)
  for(const name of ['graphics','ppt','science'])assert.equal(counts[name],channels[name])
}
const {atlas,opening,previews}=input
writeFileSync(path.join(destination,'section-front.json'),JSON.stringify({atlas,opening,previews,counts}))
