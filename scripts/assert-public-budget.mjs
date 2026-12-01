import fs from 'node:fs'
import path from 'node:path'
import {assertSiteSample} from './site-sample-budget.mjs'

const root = process.cwd()
const readJson = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'))
const fail = message => { throw new Error(`PUBLIC_BUDGET_FAILED: ${message}`) }

const prompts = readJson('src/data/image-prompts.json')
if (!Array.isArray(prompts) || prompts.length > 12) fail(`image prompt examples: ${prompts.length}`)
if (prompts.some(item => /xhs[-_]|小红书/iu.test(JSON.stringify(item)))) fail('private social collection marker found in prompt examples')

const release = readJson('public/release.json')
const siteIndex = readJson('public/data/site-index.json')
if (!Array.isArray(siteIndex.items)) fail('site items missing')
assertSiteSample(siteIndex, release)

for (const scope of ['curation', 'atlas', 'skills', 'ppt', 'science', 'graphics']) {
  const index = readJson(`public/data/discovery/scopes/${scope}.json`)
  if (!Array.isArray(index.units)) fail(`${scope} discovery units missing`)
  const siteIds = new Set(siteIndex.items.map(item => item.entryId))
  const siteUnits = index.units.filter(item => item.kind === 'curated-site')
  if (scope === 'curation' && (siteUnits.length !== siteIds.size ||
      new Set(siteUnits.map(item => item.entryId)).size !== siteIds.size ||
      siteUnits.some(item => !siteIds.has(item.entryId)))) fail('Discovery site sample does not match the release')
  if (index.units.length - (scope === 'curation' ? siteUnits.length : 0) > 12) fail(`${scope} discovery examples exceed the sample budget`)
}

const forbidden = [
  'public/data/harvest-v4',
  'public/data/discovery/v4-full-private',
  'public/images/image-prompts/xhs-',
  'public/images/image-prompts/xhs-liked-',
  'public/images/image-prompts/xhs-meituhub-',
]
for (const relative of forbidden) {
  if (fs.existsSync(path.join(root, relative))) fail(`private path present: ${relative}`)
}

const imageDir = path.join(root, 'public/images/image-prompts')
const imageCount = fs.existsSync(imageDir) ? fs.readdirSync(imageDir).length : 0
if (imageCount > 24) fail(`image prompt assets: ${imageCount}`)

console.log(`Public sample verified: ${prompts.length} prompts, ${siteIndex.items.length} sites, ${imageCount} prompt images.`)
