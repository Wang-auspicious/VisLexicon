import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { titleBucket, titleKey } from '../src/lib/search-titles.js'
import { discoveryDetailHref } from '../src/lib/discovery-links.js'

// Input is the deployed worker's complete /index?scope=all, not a sample of top results.
const [corpus, archive, out, rankedFile, stageDirectory] = process.argv.slice(2)
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const rows = read(corpus).units
const seen = new Map()
const buckets = Array.from({length:128}, () => [])
for (const row of rows) {
  if (!row.id || seen.has(row.id)) throw Error('Invalid or repeated id')
  const {id, channel, nameZh, nameEn} = row
  const href = discoveryDetailHref(row)
  const record = [id,channel,nameZh,nameEn,channel === 'components' || channel === 'curation' ? '' : href]
  seen.set(id,record)
  const keys = new Set([nameZh, nameEn].filter(Boolean).map(titleKey).map(titleBucket))
  for (const bucket of keys) buckets[bucket].push(record)
}
fs.mkdirSync(out, {recursive:true})
function save(prefix, data) {
  const bytes = gzipSync(JSON.stringify(data),{level:9})
  const key = createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const name = prefix+'-'+key+'.js'
  fs.writeFileSync(path.join(out,name),'export default "'+bytes.toString('base64')+'"')
  return '/assets/'+name
}
const rankings = buckets.map(() => Object.create(null))
if (rankedFile) {
  for (const line of fs.readFileSync(rankedFile,'utf8').trim().split('\n')) {
    const [query, ids] = JSON.parse(line)
    const key = titleKey(query)
    const result = ids.map(id => seen.get(id))
    if (result.some(row => !row)) throw Error('Stale ranking snapshot')
    rankings[titleBucket(key)][key] = result
  }
}
// A bounded starter set for the first paint. Never used for exclusions,
// availability, counts or the final ranking.
const quick = {rows:[],terms:Object.create(null)}
const positions = new Map()
function remember(row) {
  if (!positions.has(row[0])) positions.set(row[0],quick.rows.push(row)-1)
  return positions.get(row[0])
}
const staged = new Set(stageDirectory ? fs.readdirSync(stageDirectory).map(file => path.basename(file,'.js')) : [])
for (const item of rows) {
  if (item.kind === 'design-document' || item.id.startsWith('seed-') ||
      (item.channel === 'components' && staged.has(item.id))) {
    remember(seen.get(item.id))
  }
}
for (const map of rankings) {
  for (const [term,hits] of Object.entries(map)) quick.terms[term] = hits.slice(0,2).map(remember)
}
// Include compact terms across all atlas branches, preserving every
// existing row position referenced by the initial title suggestions.
for (const item of rows) {
  if (item.channel==='atlas' && item.id.startsWith('atlas-term--') &&
      (item.nameZh||'').replace(/\s+[a-z0-9].*$/i,'').length<=5) remember(seen.get(item.id))
}
fs.writeFileSync(path.join(out,'quick.json'), JSON.stringify(quick))
const titles = buckets.map((names,i) => save('titles',{names,ranked:rankings[i]}))
const parts = {}
for (const scope of ['all','components','atlas','curation']) {
  const directory = path.dirname(archive)
  const manifest = read(archive).scopes[scope]
  const index = read(path.join(directory, manifest.file))
  const files = index.unitParts || [manifest.file]
  const packed = []
  let size = 0, group = [], count = 0, retained = 0
  function flush(){
    if (!group.length) return
    packed.push(save('lookup', group))
    group = []
    size = 0
  }
  for (const file of files) {
    const units = read(path.join(directory,file)).units
    for (const unit of units) {
      count++
      // The released resource channels are rebuilt by currentIndex, including their full passages.
      if (scope === 'all' && ['skills','graphics','science','ppt'].includes(unit.channel || unit.theme)) continue
      const row = unit.kind === 'website-component' ? packComponent(unit) : unit
      retained++
      group.push(row)
      size += JSON.stringify(row).length
      if (size > 9000000) flush()
    }
  }
  flush()
  if (count !== manifest.units) throw Error('Mismatched '+scope+' release')
  const {units:_units, unitParts:_parts, ...header} = index
  parts[scope] = {file:manifest.file,header,packed,retained}
}
fs.writeFileSync(path.join(out,'search.json'), JSON.stringify({titles,parts,count:seen.size}))
console.log('indexed',seen.size, 'assets',fs.readdirSync(out).length)

// Retain every ranking field, verified offer and original address. Full cards
// are still read through the normal hydration path for display and export.
function packComponent(u) {
  return [u.id,u.nameZh,u.nameEn,u.componentType,u.tags,u.descriptionZh,u.descriptionEn,
    u.searchEn,u.flagshipScore,u.offers,u.visual,u.interaction,
    u.dimension,u.prompt,u.relatedSites,u.source,u.sourceUrl,u.previewUrl,u.codeResource,
    u.theme,u.themes,u.detailUrl,u.previewKind]
}
