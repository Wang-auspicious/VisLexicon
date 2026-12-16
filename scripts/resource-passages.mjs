// The only build inputs are already-published documents and prompt text.
// Resolve against this checkout, including when building a sample distribution.
import { readFile, realpath } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join, sep, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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

export async function readPassages(category, root = localRoot, watch = () => {}) {
  if (!sections.includes(category)) throw Error('Invalid passage collection')
  const filename = join(root, 'src/data', category === 'design' ? 'design-documents.json' : 'image-prompts.json')
  watch(filename)
  const records = JSON.parse((await readFile(filename,'utf8')).replace(/^\uFEFF/u, ''))
  const table = Object.create(null)
  for (const item of records) {
    if (!item.id || Object.hasOwn(table, item.id)) throw Error('Invalid resource identifier')
    table[item.id] = category === 'design' ? await documentBody(root, item, watch)
      : normalize([item.prompt, item.promptEn, item.enPrompt, item.skillName, item.usageZh, item.usageEn,
        ...item.exampleQueries || [], item.originalDocument ? await documentBody(root, item, watch) : ''].filter(Boolean).join(' '))
  }
  return table
}

export function resourcePassagesPlugin() {
  let root
  return {
    name: 'taste-resource-passages',
    configResolved(config) { root = config.root },
    resolveId(id) {
      if (id.startsWith(virtual) && sections.includes(id.slice(virtual.length))) return '\0' + id
    },
    async load(id) {
      if (!id.startsWith('\0' + virtual)) return
      const category = id.slice(virtual.length + 1)
      const rows = await readPassages(category, root, path => this.addWatchFile(path))
      // Only this collection's text is requested, and only on a search.
      return 'export default JSON.parse(' + JSON.stringify(JSON.stringify(rows)) + ')'
    },
  }
}
