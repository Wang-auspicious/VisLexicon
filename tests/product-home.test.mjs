import { test } from 'node:test'
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import prints from '../src/assets/home/prints.js'
import { parseRoute } from '../src/router.js'
import { pageEdits, selectEdit } from '../src/lib/page-study.js'

test('each cover print has a usable picture and links to its own prompt', async () => {
  assert.equal(prints.length, 6)
  for (const key of ['id', 'titleZh', 'prompt', 'preview']) {
    assert.equal(new Set(prints.map(record => record[key])).size, 6)
  }
  for (const record of prints) {
    const { name, params } = parseRoute('#/skills/image/' + record.id)
    assert.equal(name, 'skills')
    assert.equal(params.resourceType, 'image')
    assert.equal(params.itemId, record.id)
    assert.ok(record.prompt.trim())
    const url = record.preview.startsWith('file:') ? new URL(record.preview) : new URL('../public' + record.preview, import.meta.url)
    await access(url)
  }
  const inventory = JSON.parse(await readFile(new URL('../src/data/image-prompts.json', import.meta.url), 'utf8'))
  const byId = new Map(inventory.map(row => [row.id, row]))
  for (const row of prints) assert.equal(byId.get(row.id)?.prompt, row.prompt)
})

test('the travel site comparison plays the original and every edit once, in order', () => {
  const seen = new Set()
  let prev = -1
  for (let tick = 88*60; tick <= 106*60; tick++) {
    const { i, progress } = selectEdit(tick/60)
    assert.ok(i >= prev && i <= prev + 1 && progress >= 0 && progress <= 1)
    seen.add(i)
    prev = i
  }
  assert.equal(pageEdits.length, 18)
  assert.deepEqual([...seen], Array.from({length:18}, (_, i) => i))
})
