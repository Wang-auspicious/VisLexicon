import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute, hashToPath, CURATION_LINK, isListRoute } from '../src/router.js'

test('the brand opens the product while the two site lists stay addressable', () => {
  for (const url of ['', '#/', '#/?utm_source=launch', '#/#sponsor']) assert.equal(parseRoute(url).name, 'home')
  assert.equal(hashToPath('#/'), '/')
  assert.equal(hashToPath(CURATION_LINK), '/sites?view=curation')
  assert.equal(parseRoute(CURATION_LINK).name, 'curation')
  assert.equal(parseRoute('#/#library').name, 'curation')
  assert.equal(parseRoute('#/?q=letters').name, 'curation')
  assert.equal(parseRoute('#/sites?q=letters').name, 'sites')
  assert.equal(parseRoute('#/site/project').params.entryId, 'project')
  assert.equal(isListRoute('curation'), true)
  assert.equal(isListRoute('home'), false)
  assert.equal(parseRoute('#/missing').name, 'notfound')
})

test('gallery links keep the exact component and slide identity', () => {
  assert.equal(parseRoute('#/components?component=study').query.component, 'study')
  assert.equal(parseRoute('#/ppt/slide-slivers').query.id, 'slide-slivers')
  assert.equal(hashToPath('#/skills/design?id=layout'), '/skills/design/layout')
})
