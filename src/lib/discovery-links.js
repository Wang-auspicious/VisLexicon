export function discoveryDetailHref(unit, scope=unit?.channel || unit?.scope) {
  if(!unit?.id)return ''
  if(typeof unit.detailUrl==='string' && unit.detailUrl.startsWith('#/'))return unit.detailUrl
  if(unit.kind==='website-component' || scope==='components')return '#/components?component='+encodeURIComponent(unit.codeResource?.id || unit.id)
  if(unit.kind==='curated-site' || unit.kind==='website-site')return '#/site/'+encodeURIComponent(unit.entryId || unit.id.replace(/^site--/,''))
  if(unit.sourceUrl?.startsWith('#/'))return unit.sourceUrl
  const id=unit.id.replace(/^(?:resource|study)--/,'')
  if(scope==='skills')return '#/skills/'+(unit.kind==='image-prompt'?'image':'design')+'?id='+encodeURIComponent(id)
  if(['ppt','graphics','science'].includes(scope))return '#/'+scope+'?id='+encodeURIComponent(id)
  if(scope==='atlas'){
    const term=unit.id.match(/^atlas-term--(.+?)--(.+)$/u)
    if(term)return '#/atlas/'+encodeURIComponent(term[1])+'/'+encodeURIComponent(term[2])
  }
  return ''
}
