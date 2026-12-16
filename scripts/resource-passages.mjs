// The only build inputs are already-published documents and prompt text.
// Resolve against this checkout, including when building a sample distribution.
import { readFile, realpath } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join, sep, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const localRoot = fileURLToPath(new URL('..', import.meta.url))
const virtual = 'virtual:taste-passages/'
const sections = ['design', 'image']
const normalize = text => String(text || '').normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim()

async function documentBody(root, item, watch) {
  const { asset, sha256 } = item.document || item.originalDocument
  if (!/^\/(?:design-md|design-documents|image-skills)\/[^?#]+\.md$/u.test(asset)) throw Error('Invalid markdown asset for ' + item.id)
  const folder = await realpath(join(root, 'public', asset.split('/')[1]))
  const path = await realpath(resolve(root, 'public', asset.slice(1)))
  if (!path.startsWith(folder + sep)) throw Error('Markdown outside its collection')
  watch(path)
  const bytes = await readFile(path)
  if (!sha256 || createHash('sha256').update(bytes).digest('hex') !== sha256) throw Error('Markdown digest mismatch for ' + item.id)
  return normalize(bytes.toString('utf8'))
}

// With a private edition active, do not ship replaced or withdrawn text
// in the browser's fallback index. Some featured cards still rely on the
// archived body, so a matching ID alone is not grounds to drop a passage.
async function inlineImageIds(root, watch) {
  const folder = join(root, 'src/curated-additions')
  const revisions = join(folder, 'prompt-revisions.json')
  const picks = join(folder, 'prompts.js')
  const omitted = new Set()
  watch(revisions)
  watch(picks)
  try {
    const rows = JSON.parse(await readFile(revisions, 'utf8'))
    for (const row of rows) if (row.prompt && row.promptEn) omitted.add(row.id)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const url = pathToFileURL(picks)
  try {
    const source = await readFile(picks)
    url.searchParams.set('edition', createHash('sha256').update(source).digest('hex'))
    const catalogue = await import(url.href)
    for (const id of catalogue.withdrawn || []) omitted.add(id)
    for (const row of catalogue.default) if (row.prompt || row.promptEn) omitted.add(row.id)
  } catch (error) {
    if (error.code !== 'ENOENT' || error.path !== picks) throw error
  }
  return omitted
}

export async function readPassages(category, root = localRoot, watch = () => {}, curated = false) {
  if (!sections.includes(category)) throw Error('Invalid passage collection')
  const filename = join(root, 'src/data', category === 'design' ? 'design-documents.json' : 'image-prompts.json')
  watch(filename)
  const records = JSON.parse((await readFile(filename,'utf8')).replace(/^\uFEFF/u, ''))
  const omitted = curated && category === 'image' ? await inlineImageIds(root, watch) : null
  const seen = new Set()
  const table = Object.create(null)
  for (const item of records) {
    if (!item.id || seen.has(item.id)) throw Error('Invalid resource identifier')
    seen.add(item.id)
    if (omitted?.has(item.id)) continue
    table[item.id] = category === 'design' ? await documentBody(root, item, watch)
      : normalize([item.prompt, item.promptEn, item.enPrompt, item.skillName, item.usageZh, item.usageEn,
        ...item.exampleQueries || [], item.originalDocument ? await documentBody(root, item, watch) : ''].filter(Boolean).join(' '))
  }
  return table
}

export function resourcePassagesPlugin() {
  let root, curated
  return {
    name: 'taste-resource-passages',
    configResolved(config) {
      root = config.root
      curated = config.env?.VITE_CURATED_ADDITIONS === '1'
    },
    resolveId(id) {
      if (id.startsWith(virtual) && sections.includes(id.slice(virtual.length))) return '\0' + id
    },
    async load(id) {
      if (!id.startsWith('\0' + virtual)) return
      const category = id.slice(virtual.length + 1)
      const rows = await readPassages(category, root, path => this.addWatchFile(path), curated)
      // Only this collection's text is requested, and only on a search.
      return 'export default JSON.parse(' + JSON.stringify(JSON.stringify(rows)) + ')'
    },
  }
}
