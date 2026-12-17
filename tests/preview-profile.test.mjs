import test from 'node:test'
import assert from 'node:assert/strict'
import {previewProfile,isIsolatedResponse} from '../src/lib/preview-profile.js'

const runtime='/component-sandbox/vendor/runtime.mjs'
const html=expression=>'<head><link rel="modulepreload" href="'+runtime+'"></head><script type="module">\nimport * as __RT__ from "'+runtime+'";\nimport { React, LucideReact } from "'+runtime+'";\n'+expression+'\n</script>'
const profile={icons:['Eye'],profile:{controls:['React','LucideReact'],scene:['React','LucideReact','Three']}}
test('resolve a preview only if all static imports and icons are present',()=>{
  assert.equal(previewProfile(html('LucideReact.Eye'),profile),'controls')
  assert.equal(previewProfile(html('const object=__RT__.Three;'),profile),'scene')
  for(const unsupported of ['__RT__[name]', 'const ns=__RT__', 'LucideReact.Star', 'LucideReact[x]','__RT__.Icons', 'import("./other.js")', 'import a from "/other.mjs";','import { Three as alias } from "'+runtime+'";']) {
    assert.equal(previewProfile(html(unsupported),profile),null,unsupported)
  }
  assert.equal(previewProfile(html('').replace('modulepreload','preload'),profile),null)
})
test('unrecognised policies, redirects and different origins keep native preview navigation',()=>{
  const url='https://example.org/component-sandbox/?id=sample'
  const policy="sandbox allow-scripts; base-uri 'none'; form-action 'none'; connect-src https://taste-mode.com; frame-ancestors 'self'"
  const make=p=>({ok:true,headers:new Headers({'Content-Security-Policy':p,'Content-Type':'text/html; charset=utf-8'}),url})
  assert.equal(isIsolatedResponse(make(policy),url),true)
  assert.equal(isIsolatedResponse(make(policy+'; script-src none'),url),false)
  assert.equal(isIsolatedResponse({...make(policy),redirected:true},url),false)
  assert.equal(isIsolatedResponse(make(policy),'https://example.org'),false)
})
