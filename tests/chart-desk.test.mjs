import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import charts from '../src/chart-desk/catalogue.js'
import {renderChart,chartPrompt,chartProgram} from '../src/chart-desk/plate.js'
import {editableChart,chartPptx} from '../src/chart-desk/editable.js'
import {resourceHref} from '../src/lib/creative-resources.js'
import {parseRoute} from '../src/router.js'
import {USABLE_RESOURCE_TOPICS,matchesResourceTopic} from '../src/lib/usable-resource-topics.js'

test('every chart resolves to its own example, graphic, topic and data',()=>{
  const ids=new Set(),labels=new Set(),marks=new Set()
  assert.ok(charts.length)
  for(const it of charts){
    const svg=renderChart(it)
    assert.equal(parseRoute(resourceHref(it)).query.id,it.id)
    const topics=USABLE_RESOURCE_TOPICS.science.filter(t=>matchesResourceTopic(it,t.zh,'science'))
    assert.deepEqual(topics.map(t=>t.zh),[it.groupZh],it.id)
    assert.equal(it.agentPromptZh,chartPrompt(it))
    assert.ok(it.agentPromptEn.includes(chartProgram(it)))
    assert.match(it.spec.note,/^示例数据/)
    assert.ok(it.method.length>=70&&it.check.length>=38,it.id)
    assert.ok(it.agentPromptZh.includes(it.check)&&it.agentPromptZh.includes(it.method))
    assert.equal(svg,renderChart({...it,data:JSON.parse(JSON.stringify(it.data))}),it.id)
    assert.ok(!/NaN|undefined|Infinity|<image|<script|foreignObject/i.test(svg),it.id)
    const geometry=svg.split('\n').filter(l=>/^<(circle|path|rect|line)\b/.test(l))
    assert.ok(geometry.length>=5,it.id)
    ids.add(it.id);labels.add(it.zh);marks.add(geometry.join('\n'))
  }
  for(const set of [ids,labels,marks])assert.equal(set.size,charts.length)
})

test('copied instructions generate the actual SVG without frontend code or packages',()=>{
  const dir=mkdtempSync(join(tmpdir(),'chart-programs-'))
  try {
    for (const it of charts){
      const program=chartPrompt(it).split('```js\n')[1].split('\n```')[0]
      assert.equal(program,chartProgram(it))
      writeFileSync(join(dir,'chart.mjs'),program)
      execFileSync(process.execPath,['chart.mjs'],{cwd:dir,timeout:12000})
      assert.equal(readFileSync(join(dir,it.id+'.svg'),'utf8'),renderChart(it),it.id)
    }
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
})

test('the slide download has native editable text and geometry on a matching canvas',async()=>{
  for(const chart of charts){
    const {nodes}=editableChart(chart)
    assert.ok(nodes.some(n=>n.text===chart.spec.title),chart.id)
    for(const n of nodes){
      assert.ok([n.x,n.y,n.w,n.h].every(Number.isFinite)&&n.w>0&&n.h>0,chart.id)
      if(n.curves)for(const [, ...coords]of n.curves)assert.ok(coords.every(v=>v>=0&&v<=1.00001),chart.id)
    }
    const body=await (await chartPptx(chart)).text()
    assert.ok(body.includes('<p:sldSz cx="12700000" cy="'+chart.spec.height*12700+'"'),chart.id)
    assert.equal(body.split('<p:sp>').length-1,nodes.length)
    assert.equal(body.split('<a:t>').length-1,nodes.filter(n=>n.text).length)
    assert.ok(!/p:pic|<a:blip|NaN|Infinity|undefined/.test(body),chart.id)
  }
})
