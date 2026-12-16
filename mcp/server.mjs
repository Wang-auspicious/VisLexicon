#!/usr/bin/env node
// Local stdio entrypoint for the standalone distribution. Its inventory is
// exactly the sample included with this checkout.
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { libraryCall, libraryTools, resourceDetail, searchLibrary } from './resource-tools.mjs'
import { loadDiscoveryIndex } from '../server/discovery-index.mjs'
import { lexicalCandidates } from '../src/lib/component-discovery.js'

const root=fileURLToPath(new URL('..',import.meta.url))
const scopeFor = {vislexicon_search_sites:'curation',vislexicon_search_components:'components',vislexicon_search_atlas:'atlas'}
const tools = [...libraryTools, ...Object.entries(scopeFor).map(([name,kind])=>({
  name,description:'Search the '+kind+' samples in this checkout.',
  inputSchema:{type:'object',properties:{query:{type:'string'},queries:{type:'array',items:{type:'string'}},limit:{type:'integer',minimum:1,maximum:30}}},
}))]
async function invoke(name,args={}){
  if(libraryTools.some(tool=>tool.name===name))return libraryCall(name,args)
  if(name==='vislexicon_get_design_spec')return resourceDetail({id:args.id,scope:'design'})
  if(name==='vislexicon_search_design_specs')return searchLibrary({...args,scope:'design'})
  if(name==='vislexicon_search_prompts')return searchLibrary(args)
  const scope=name==='taste_smart_search' ? args.scope : scopeFor[name]
  if(['all','image','skills','design','ppt','graphics','science'].includes(scope))return searchLibrary(args)
  if (!['curation','atlas','components'].includes(scope))throw Error('Use tools/list to see the local tools')
  const index=await loadDiscoveryIndex(root,scope==='components'?'curation':scope)
  const source=index.units.filter(u=>scope==='atlas'||(scope==='components')===(u.kind==='website-component'))
  const limit=Math.max(1,Math.min(30,Number(args.limit)||8))
  const q=[args.query,...(args.queries||[])].filter(Boolean).join(' ')
  const list=q?lexicalCandidates(q,source,{limit}).map(hit=>hit.unit):source.slice(0,limit)
  return {scope,total:source.length,items:list.map(({id,nameZh,nameEn,descriptionZh,detailUrl})=>({id,nameZh,nameEn,descriptionZh,detailUrl}))}
}
async function handle(req) {
  if(req.id===undefined)return
  const {id,method,params}=req
  const send=result=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,result})+'\n')
  if(method==='initialize')return send({protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'taste-mode',version:'1.0.0'}})
  if(method==='tools/list')return send({tools})
  if(method==='ping')return send({})
  if(method!=='tools/call')return process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32601,message:'Unknown method'}})+'\n')
  try {
    const data=await invoke(params.name,params.arguments)
    send({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data})
  } catch(error) {
    send({isError:true,content:[{type:'text',text:error.message}]})
  }
}
if(process.argv[2]==='--call') {
  const result=await invoke(process.argv[3],JSON.parse(process.argv[4]||'{}'))
  process.stdout.write(JSON.stringify(result,null,2)+'\n')
} else {
  for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
    try{await handle(JSON.parse(line))}catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}})+'\n')}
  }
}
