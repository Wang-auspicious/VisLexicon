import test from 'node:test'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import series from '../src/process/series.js'
import { promptFor } from '../src/process/catalog.js'

test('motion samples include an executable description, existing source photos and a seam check', () => {
  const keys = ['drape', 'ringroll', 'typeswell', 'blocksmear']
  const generated = series.filter(r => keys.includes(r.key))
  assert.equal(generated.length, keys.length)
  for (const r of generated) {
    assert.equal(r.motion, true)
    const values = r.controls.map(([, , , value]) => value)
    const prompt = promptFor(r, values, 'BREEZE', false, 3)
    assert(prompt.includes(r.manual))
    assert(prompt.includes('3 秒') && prompt.includes('24 帧'))
    const extra = r.more || []
    assert.equal(extra.length, r.key === 'ringroll' ? 7 : r.key === 'drape' ? 1 : 0)
    assert.equal(new Set([r.sample, ...extra]).size, 1 + extra.length)
    for (const index of extra) {
      assert.ok(Number.isInteger(index) && index >= 0)
      assert(existsSync(new URL('../src/process/media/source-'+index+'.webp', import.meta.url)))
    }
    assert.equal(prompt.includes('BREEZE'), r.letter)
  }
})
