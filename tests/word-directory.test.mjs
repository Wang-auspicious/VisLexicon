import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decodeDirectory, wordLocations} from '../src/lib/word-directory.js'
import {createSpokenIndex} from '../src/lib/spoken-search.js'

const part = {version:'test',group:'latin',size:2,
  packed:Buffer.from([2,97,98,1,2, 2,98,99,5,129,1]).toString('base64')}
test('slot numbers and frequencies survive decoding, including high bits',()=>{
  const map=decodeDirectory(part,'test',384)
  assert.deepEqual(map.get('ab'),{slot:1,count:2})
  assert.deepEqual(map.get('bc'),{slot:261,count:65})
  for(const broken of [{version:'old'},{size:1},{packed:part.packed.slice(0,8)}]){
    assert.throws(()=>decodeDirectory({...part,...broken},'test',384))
  }
  assert.throws(()=>decodeDirectory(part,'test',128))
})

test('the complete dictionary retains stable ties, rare names, and non-Latin fallback',async()=>{
  let requests=0
  const locate=wordLocations({lexicon:'terms',words:['a','b']},async ()=>{
    requests++
    return {directory:[['首页',0,55],['test',1,3],['访问',1,3],['𠀀文',0,1]]}
  })
  assert.deepEqual((await locate(['首页','访问','test','𠀀文'])).map(x=>x.word),['𠀀文','访问','test','首页'])
  assert.deepEqual(await locate(['unknown']),[])
  assert.equal(requests,1)
})

test('two terms in one shard need one download and both posting lists',async()=>{
  let reads=0
  const rows=['Alpha','Beta'].map(name=>[name,'components',name,'','','','Example','','website-component',1,0,'','',''])
  const index=createSpokenIndex({version:'test',subjects:{},lexicon:'lex',words:['shared']},async key=>{
    if(key==='lex')return {version:'test',directory:[['alpha',0,1],['beta',0,1]]}
    reads++
    return {version:'test',words:{alpha:[0],beta:[1]},rows}
  })
  const list=await index.search({terms:['alpha','beta'],negative:[],positive:'alpha beta',features:[],wanted:[],avoid:[],needs:{},excluded:''})
  assert.deepEqual(list.map(row=>row.id),['Alpha','Beta'])
  assert.equal(reads,1)
})
