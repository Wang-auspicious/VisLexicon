// Editorial vocabulary stays with its collection. ID-specific language and
// reusable object/action descriptions are separate from display tags.
const dictionaries = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/terms/*.json', { import: 'default' }) : {}

const supported = new Set(['ppt', 'science', 'graphics', 'design', 'image'])
export async function resourceTerms(category) {
  if (!supported.has(category)) throw Error('Invalid resource category')
  const path = '../curated-additions/terms/' + category + '.json'
  if (import.meta.env) return dictionaries[path]?.()
  const node = 'node:fs/promises'
  const { readFile } = await import(/* @vite-ignore */ node)
  try {
    return JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

export function attachTerms(entries, dictionary) {
  if (!dictionary) return entries
  const {entries: byId = {}, objects = {}, actions = {}} = dictionary
  const lookup = (map, key) => key && Object.hasOwn(map, key) ? map[key] : ''
  return entries.map(item => {
    const terms = lookup(byId, item.id)
    const subject = lookup(objects, item.lesson?.base)
    const action = lookup(actions, item.lesson?.op)
    if (!terms && !subject && !action) return item
    // Retain lazy prompt getters. Search-only metadata must not become a
    // visible topic or end up in the agent's document or page instructions.
    const row = Object.create(Object.getPrototypeOf(item), Object.getOwnPropertyDescriptors(item))
    Object.defineProperty(row, 'lookupTerms', { value: { terms, subject, action } })
    return row
  })
}

export async function withResourceTerms(category, library) {
  const [entries, vocabulary] = await Promise.all([library, resourceTerms(category)])
  return attachTerms(entries, vocabulary)
}
