import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import series from '../src/process/series.js'
import { withStudio, promptFor } from '../src/process/catalog.js'
import review from '../src/process/review.json' with { type: 'json' }

test('each effect has unique art, a readable method and bounded reproducible controls', () => {
  const entries = withStudio([])
  assert.equal(new Set(entries.map(item => item.id)).size,series.length)
  assert.equal(new Set(series.map(r => r.preview)).size, series.length)
  assert.ok(new Set(series.map(r => r.source)).size >= 4)
  for (const r of series) {
    assert.ok(existsSync(new URL(r.source)) && existsSync(new URL(r.preview)),r.key)
    for (const k of ['manual','method','fix','methodEn']) assert.ok(r[k].length>6,r.key)
    assert.equal(r.controls.length,r.key.includes('-') ? 4 : 2)
    if(r.key.includes('-')) assert.ok(series.some(row=>row.key===r.key.split('-')[0]))
    for (const [,min,max,value] of r.controls) assert.ok(min < max && value >= min && value <= max,r.key)
    const values=r.controls.map(c=>c[2])
    for (const en of [true,false]) {
      const prompt=promptFor(r,values,'New letters',en,7)
      assert.equal(prompt.includes('New letters'),r.letter)
      if (r.motion) assert.ok(prompt.includes(en?'7 seconds':'7 秒'))
      for(const [zh,,max,,unit,label] of r.controls)assert.ok(prompt.includes((en?label:zh)+' '+max+unit))
    }
  }
})
test('retire a superseded entry without losing the text of unverified results',()=>{
  const list=withStudio([{id:'gfx-halftone-dot-screen-024'}, {id:'kept'},...review.map(id=>({id,preview:'out.png',comparison:{after:'out.png'},prompt:'notes'}))])
  assert.equal(list.length,series.length+1+review.length)
  assert.equal(list[series.length].id,'kept')
  for(const item of list.slice(series.length+1)){
    assert.ok(item.textOnly && !item.preview && !item.comparison)
    assert.equal(item.prompt,'notes')
  }
})
