import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { browseComponents } from '../server/discovery-browse.mjs'

export function writeComponentBrowse(directory, index) {
  function write(label, value) {
    const body = JSON.stringify(value)
    const digest = createHash('sha256').update(body).digest('hex').slice(0, 16)
    const name = `browse-${label}.${digest}.json`
    writeFileSync(path.join(directory, name), body)
    return name
  }
  const size = 48
  const first = browseComponents(index, { limit: size })
  const files = []
  for (let page = 1; page <= first.pages; page++) {
    const { units } = page === 1 ? first : browseComponents(index, { page, limit: size })
    files.push(write('page', units))
  }
  const { scope, indexVersion, allCount, sources, types } = first
  return { count: allCount, file: write('catalog', { scope, indexVersion, allCount, sources, types, size, files }) }
}
