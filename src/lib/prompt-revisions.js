const chunks = import.meta.env?.VITE_CURATED_ADDITIONS === '1'
  ? import.meta.glob('../curated-additions/prompt-revisions.json', { import: 'default' }) : {}

// Editors correct an existing record in place. This never inserts a new item,
// promotes it ahead of a curated pick, or brings a withdrawn record back.
export function revisePrompts(rows, revisions) {
  if (!revisions?.length) return rows
  const edits = new Map()
  for (const item of revisions) {
    if (!item.id || !item.titleZh?.trim() || !item.titleEn?.trim() ||
        !item.prompt?.trim() || !item.promptEn?.trim() || edits.has(item.id)) {
      throw new Error('Invalid bilingual prompt revision ' + item.id)
    }
    const edited = { ...item }
    delete edited.chunk
    edits.set(item.id, edited)
  }
  return rows.map(item => edits.get(item.id) ?? item)
}

export async function promptRevisions() {
  if (import.meta.env) return chunks['../curated-additions/prompt-revisions.json']?.()
  // JSON is reread after publication. Importing an ES module per release
  // would keep the old catalogue resident for the entire server lifetime.
  const node = 'node:fs/promises'
  const { readFile } = await import(/* @vite-ignore */ node)
  const relative = '../curated-additions/prompt-revisions.json'
  const url = new URL(relative, import.meta.url)
  try {
    return JSON.parse(await readFile(url, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

// The small card is the publication record. Its title and artwork may have
// changed since the much larger body was archived.
export function mergeImageDetail(card, detail) {
  if (!detail || detail.id !== card.id) return card
  const merged = { ...detail }
  for (const key of Object.keys(card)) {
    if (card[key] !== undefined && card[key] !== null && card[key] !== '') merged[key] = card[key]
  }
  return merged
}

// The featured catalogue can change independently of the base index.
// Its JS uses relative assets, so only refresh this local module on change.
export async function localImageCatalogue(archive) {
  const node = 'node:fs/promises'
  const { readFile, stat } = await import(/* @vite-ignore */ node)
  const source = '../curated-additions/prompts.js'
  const file = new URL(source, import.meta.url)
  const [data, info] = await Promise.all([
    readFile(new URL(archive, import.meta.url), 'utf8'),
    stat(file,{ bigint:true }).catch(error=>{
      if (error.code === 'ENOENT') return null
      throw error
    }),
  ])
  let extra
  if (info) {
    file.searchParams.set('published', [info.ino, info.mtimeNs, info.size].join('-'))
    extra = await import(/* @vite-ignore */ file.href)
  }
  return [JSON.parse(data.replace(/^\uFEFF/u, '')), extra]
}
