#!/usr/bin/env node
// Install the local checkout. Preserve unrelated skills and prior manual edits.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const source=fileURLToPath(new URL('..',import.meta.url))
const args=process.argv.slice(2)
function option(key) {
 const i=args.indexOf('--'+key)
 return i<0 ? undefined : args[i+1]
}
const target=path.resolve(option('dest')||path.join(process.env.CODEX_HOME||path.join(homedir(),'.codex'),'skills'))
const base=path.resolve(source,'..')
const front=base
const server=path.join(front,'mcp','server.mjs')
const root=path.resolve(option('library')||front)
if (!fs.existsSync(server)||!fs.existsSync(path.join(root,'src/lib/resource-passages.js')))throw Error('Expected the matching product checkout and release library')
const pictures=option('pictures')?path.resolve(option('pictures')):undefined
const installFile=path.join(target,'taste-mode','tools','installation.json')
const previous=fs.existsSync(installFile) ? JSON.parse(fs.readFileSync(installFile,'utf8')) : null
const text=file=>fs.readFileSync(path.join(source,file),'utf8').replace(/^\uFEFF/,'')
const digest=body=>createHash('sha256').update(body).digest('hex')
const files=new Map()
const names=fs.readdirSync(path.join(source,'skills'),{withFileTypes:true}).filter(f=>f.isDirectory()).map(f=>f.name).sort()
for(const name of names){
 if(!/^(?:taste|principle)-[a-z0-9-]+$/.test(name))throw Error('Unexpected directory '+name)
 const dir=path.join(target,name)
 if(fs.existsSync(dir)){
   if(!previous?.skills?.includes(name) || fs.lstatSync(dir).isSymbolicLink())throw Error('A different local skill occupies '+name)
 }
 const prefix=name==='taste-mode'?'./':'../taste-mode/'
 const body=text('skills/'+name+'/SKILL.md')
   .replaceAll('../../tools/',prefix+'tools/').replaceAll('../../playbooks/',prefix+'playbooks/')
 if (!body.includes('\nname: '+name+'\n'))throw Error('Skill name mismatch: '+name)
 files.set(name+'/SKILL.md',body)
}
for(const folder of ['tools','playbooks']){
 for(const file of fs.readdirSync(path.join(source,folder))){
   if(!/\.(?:mjs|md)$/u.test(file))continue
   files.set('taste-mode/'+folder+'/'+file,text(folder+'/'+file))
 }
}
const hashes={}
for(const [key,data]of files){
 const file=path.join(target,key)
 if(fs.existsSync(file)){
   const before=digest(fs.readFileSync(file))
   if(before!==previous?.hashes?.[key]&&before!==digest(data))throw Error('Preserving a locally modified file: '+key)
 }
 hashes[key]=digest(data)
}
const installation={server,root,pictures,skills:names,hashes}
if(!args.includes('--dry-run')){
 for(const [key,data]of files){
   const file=path.join(target,key)
   fs.mkdirSync(path.dirname(file),{recursive:true})
   fs.writeFileSync(file,data,'utf8')
 }
 fs.writeFileSync(installFile,JSON.stringify(installation,null,2)+'\n','utf8')
}
console.log(JSON.stringify({skills:names.length,files:files.size,installed:!args.includes('--dry-run')}))
