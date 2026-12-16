import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

// Only needed when regenerating the isolated, offline example.
const root=fileURLToPath(new URL('../../',import.meta.url))
const buildDir=resolve(root,process.argv[2]||'.local/film/globe')
const require=createRequire(resolve(buildDir,'package.json'))
const ts=require('typescript')
const {build}=require('esbuild')
const read=file=>readFileSync(file,'utf8')
const sample=JSON.parse(read(resolve(root,'src/assets/film/globe.json')))
const [{content,path}]=sample.files
const file=ts.createSourceFile(path,content,ts.ScriptTarget.Latest,true)
const props=file.statements.find(n=>ts.isInterfaceDeclaration(n)&&n.name.text==='CobeProps')
const controls=sample.preview.controls
for(const c of controls){
  const prop=props.members.find(n=>n.name.text===c.key)
  if(prop?.type.getText(file)!==c.type)throw Error('Missing Cobe prop '+c.key)
}
const defaults=Object.fromEntries(controls.map(c=>[c.key,c.default]))
const entry=`
  import {createRoot} from 'react-dom/client'
  import {Cobe} from './globe'
  const root=createRoot(document.getElementById('root'))
  const values=${JSON.stringify(defaults)}
  let revision=0
  function render(){
    root.render(<Cobe key={revision} variant="draggable" dark={1} diffuse={1.3}
      opacity={1} mapBaseBrightness={0} {...values}/>)
  }
  addEventListener('message',({source,data})=>{
    if(source!==parent)return
    if(data?.type==='vislexicon:replay'){ revision++;render() }
    if(data?.type!=='vislexicon:props')return
    for(const key of Object.keys(values)){
      const value=data.values?.[key]
      if(typeof value===typeof values[key])values[key]=value
    }
    render()
  })
  render()
  requestAnimationFrame(()=>parent.postMessage({type:'vislexicon:ready'},'*'))
`
const result=await build({
  absWorkingDir:buildDir,write:false,bundle:true,minify:true,jsx:'automatic',legalComments:'none',
  stdin:{contents:entry,resolveDir:buildDir,loader:'jsx'},define:{'process.env.NODE_ENV':'"production"'},
  alias:{'react-spring':'@react-spring/web'},
  plugins:[{name:'film-source',setup(b){
    b.onResolve({filter:/^(\.\/globe|@\/lib\/utils|@\/components\/ui\/button)$/},({path})=>({path,namespace:'sample'}))
    b.onLoad({filter:/.*/,namespace:'sample'},({path})=>({
      contents:path==='./globe'?content:
        path==='@/lib/utils'?'export const cn=(...names)=>names.filter(Boolean).join(" ")':
          'export const Button="button"',
      resolveDir:buildDir,loader:'tsx',
    }))
  }}],
})
const notices=new Set([sample.license.text])
for(const pkg of ['react','react-dom','scheduler','@react-spring/web','@react-spring/animated','@react-spring/core','@react-spring/shared','cobe','phenomenon']){
  notices.add(read(resolve(buildDir,'node_modules',pkg,'LICENSE')).trim())
}
const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<title>Interactive Globe</title>
<style>*{box-sizing:border-box}html,body{margin:0;overflow:hidden;background:transparent}body{display:grid;place-items:center;height:100vh}#root{width:min(100vw,100vh,600px);aspect-ratio:1;min-width:0}#root>div{height:100%;min-width:0}canvas{display:block;width:100%!important;height:100%!important;touch-action:pan-y;transition:none!important}</style>
<div id="root"></div>
<script>
window.addEventListener('message', ({ source, data }) => {
  if (source !== parent || data?.type !== 'vislexicon:viewport') return
  const { width, height } = data
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 4096)) return
  Object.assign(document.body.style, { width: width + 'px', height: height + 'px', background: '#0d1019' })
  document.getElementById('root').style.width = Math.min(width, height, 600) + 'px'
  window.dispatchEvent(new Event('resize'))
})
</script>
<script>window.addEventListener("webglcontextcreationerror",function(){parent.postMessage({type:"vislexicon:unavailable"},"*")},{capture:true,once:true})</script>
<script>/*!
${[...notices].join('\n\n')}
*/
${result.outputFiles[0].text}</script></html>\n`
const dest=resolve(root,'public'+sample.preview.url)
mkdirSync(dirname(dest),{recursive:true})
writeFileSync(dest,html)
console.log(controls.length,'checked props, preview bytes',Buffer.byteLength(html))
