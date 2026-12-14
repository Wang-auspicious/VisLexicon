import test from 'node:test'
import assert from 'node:assert/strict'
import { orderSitePage, orderSiteResults } from '../src/lib/curated-order.js'

test('section pages and full site lists keep every approved identity', () => {
  const a={entryId:'a',releaseId:'A'}, b={entryId:'b',releaseId:'A'}
  const plan={releaseId:'A',cards:{a,b},orders:{all:{a:'b',b:'a'},gallery:{a:'b',b:'a'},second:'gallery'}}
  const home={releaseId:'A',sections:[{id:'gallery',first:['a']}],items:[a]}
  const first=orderSitePage(home,'first',plan)
  assert.deepEqual(first.sections[0].first,['b'])
  assert.ok(first.items.includes(b))
  const second=orderSitePage({releaseId:'A',items:[b]},'second',plan)
  assert.deepEqual(second.items,[a])
  assert.deepEqual(orderSiteResults([a,b],plan),[b,a])
  assert.equal(orderSitePage(home,'first',{...plan,releaseId:'B'}),home)
})
