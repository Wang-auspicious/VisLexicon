// Match the static imports emitted by the sandbox compiler. If the page
// uses a second package, a computed member or an unknown icon, the origin
// must serve it with its own unmodified module graph.
const vendor = '/component-sandbox/vendor/runtime.mjs'
export function previewProfile(html, manifest) {
  if (!manifest?.profile || typeof html !== 'string' ||
      !html.includes('<link rel="modulepreload" href="'+vendor+'">') ||
      !html.includes('<script type="module">') ||
      /<script\b[^>]*\b(?:src\s*=|importmap)|\/vendor\/packs\/|\bimport\s*\(|\bimport\.meta/.test(html)) return null
  const targets=new Set()
  const entries=html.split('<script type="module">')
  if(entries.length!==2) return null
  const source=entries[1].split('</script>')[0]
  const code=source.replace(/^import (.+?) from "(\/component-sandbox\/vendor\/runtime\.mjs)";\s*/gm,(statement,binding)=>{
    if(binding==='* as __RT__')return ''
    const list=binding.match(/^\{\s*([\w$, ]+)\s*\}$/)
    if(!list)return statement
    for(const key of list[1].split(','))targets.add(key.trim())
    return ''
  })
  if(!targets.size || /\bimport\b|\bexport\b/.test(code))return null
  const rest=code.replace(/__RT__\.(\w+)/g,(_,name)=>{
    targets.add(name)
    return ''
  })
  if (rest.includes('__RT__')) return null
  const icons=new Set(manifest.icons)
  let valid=true
  const plain=rest.replace(/\bLucideReact\.(\w+)/g,(_,name)=>{
    if(!icons.has(name))valid=false
    return ''
  })
  if(!valid || /\bLucideReact\b/.test(plain))return null
  for(const icon of code.matchAll(/__RT__\.FallbackProxy\s*\[\s*["']([A-Z]\w*)["']\s*\]/g)) {
    if (!targets.has('Three') && !icons.has(icon[1])) return null
  }
  const keys=Array.from(targets)
  return Object.entries(manifest.profile).find(([,names])=>keys.every(key=>names.includes(key)))?.[0] || null
}

export function isIsolatedResponse(response,url) {
  if(!response?.ok || response.redirected || response.url!==url) return false
  const type=response.headers.get('content-type')?.split(';')[0]?.trim()
  const policy=response.headers.get('content-security-policy')?.split(';').map(rule=>rule.trim()).filter(Boolean)
  // Do not adapt a document that requires a different isolation policy.
  const allow=["sandbox allow-scripts","base-uri 'none'","form-action 'none'","connect-src https://taste-mode.com","frame-ancestors 'self'"]
  return type==='text/html' && policy?.length===allow.length && allow.every(r=>policy.includes(r))
}
export function preparedTitles(list, rows) {
  const byId=new Map(rows.filter(row=>row[1]==='components').map(([id,,zh,en])=>[id,Array.from(new Set([zh,en].filter(Boolean)))]))
  return Object.fromEntries(list.map(id=>[id,byId.get(id) || []]))
}
