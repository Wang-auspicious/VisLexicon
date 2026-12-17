#!/usr/bin/env node
// Local stdio entrypoint for the standalone distribution. Its inventory is
// exactly the sample included with this checkout.
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { libraryCall, libraryTools, resourceDetail, searchLibrary } from './resource-tools.mjs'
import { loadDiscoveryIndex } from '../server/discovery-index.mjs'
import { openCatalog } from '../server/catalog-candidates.mjs'
import { requestedCount } from '../src/lib/search-conversation.js'
import { planSearch } from '../src/lib/search-relevance-spoken.js'
import { matchesRequirements } from '../src/lib/discovery-scopes.js'
import { lexicalCandidates } from '../src/lib/component-discovery.js'

const root=fileURLToPath(new URL('..',import.meta.url))
const scopeFor = {vislexicon_search_sites:'curation',vislexicon_search_components:'components',vislexicon_search_atlas:'atlas'}
const released=openCatalog(root)
const channels=['all','components','curation','atlas','skills','graphics','ppt','science']
const searchTool={name:'taste_smart_search',description:'Get compact candidate evidence for review by the calling model. Keep the original query and supply optional alternate phrases.',
  inputSchema:{type:'object',required:['query'],properties:{query:{type:'string'},queries:{type:'array',items:{type:'string'},maxItems:4},scope:{type:'string',enum:channels},
    retrieval_mode:{type:'string',enum:['llm_candidates','auto']},limit:{type:'integer',minimum:1,maximum:60}}}}
const tools = [searchTool,...libraryTools, ...Object.entries(scopeFor).map(([name,kind])=>({
  name,description:'Search the '+kind+' samples in this checkout.',
  inputSchema:{type:'object',properties:{query:{type:'string'},queries:{type:'array',items:{type:'string'}},limit:{type:'integer',minimum:1,maximum:30}}},
}))]
async function searchEvidence(args){
  const query=String(args.query||'').trim()
  if(!query)throw Error('Query is required')
  const scope=channels.includes(args.scope)?args.scope:'all'
  const terms=Array.isArray(args.queries)?args.queries.filter(x=>typeof x==='string'&&x.trim()).slice(0,4):[]
  const target=Math.min(requestedCount(query)||60,Math.max(1,Number(args.limit)||12))
  const count=Math.min(60,Math.max(20,target*2))
  let rows
  if(released)rows=await released(query,terms,scope,count)
  else {
    const channel=planSearch(query,scope).channel
    const index=await loadDiscoveryIndex(root,'all')
    const eligible=index.units.filter(u=>(!channel||u.channel===channel)&&matchesRequirements(query,u))
    const choices=new Map()
    const lists=[query,...terms].map(text=>lexicalCandidates(text,eligible,{limit:count}))
    for(let i=0;i<count;i++)for(const list of lists){
      const hit=list[i]
      if(hit)choices.set(hit.unit.id,hit)
    }
    rows=[...choices.values()].slice(0,count)
  }
  return {mode_used:'llm_candidates',scope,query,target_count:target,pool_size:rows.length,
    agent_selection_instruction:'Review each item against the complete request. Only return supported matches. The limit is a maximum.',
    candidates:rows.map(({unit:u})=>({id:u.id,scope:u.channel,nameZh:u.nameZh,nameEn:u.nameEn,
      definitionZh:u.descriptionZh,definitionEn:u.descriptionEn,detailUrl:u.detailUrl,previewUrl:u.previewUrl,offers:u.offers,
      params:u.codeResource?.id===u.id && u.codeResource.controlsReady ? u.codeResource.controls||[] : []}))}
}
async function invoke(name,args={}){
  if(name==='taste_smart_search')return searchEvidence(args)
  if(libraryTools.some(tool=>tool.name===name))return libraryCall(name,args)
  if(name==='vislexicon_get_design_spec')return resourceDetail({id:args.id,scope:'design'})
  if(name==='vislexicon_search_design_specs')return searchLibrary({...args,scope:'design'})
  if(name==='vislexicon_search_prompts')return searchLibrary(args)
  const scope=scopeFor[name]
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
