import {fnvDigest} from '../../server/fnv-digest.mjs'
import {discoveryResourceId} from './discovery-resource-ids.js'

export const currentScopes = ['ppt','science']

async function edition(channel, scope) {
  const items = channel === 'ppt'
    ? (await import('../slide-lab/catalog.js')).default
    : (await import('../chart-desk/catalogue.js')).default
  return items.map(item=>{
    const id=discoveryResourceId(item,channel)
    const themes=scope==='all'?[channel]:[item.groupZh,item.styleZh].filter(Boolean)
    const format=item.type==='chart'?'矢量图':item.lesson.sheet?'单页版式':'平滑动效'
    const keywords=[...new Set([...item.kz,...item.kw].filter(Boolean))]
    return {
      id,scope,channel,originScope:channel,theme:channel,themes,styleZh:item.styleZh,
      kind:'creative-resource',resourceType:item.type,componentType:item.type,
      nameZh:item.zh,nameEn:item.en,descriptionZh:item.dz,descriptionEn:item.de,searchEn:[item.searchHints,...keywords.filter(s=>s.length>10)].filter(Boolean).join(' '),
      tags:[...new Set([item.groupZh,item.groupEn,item.styleZh,item.styleEn,format,...keywords.filter(k=>k.length<=10)].filter(Boolean))],
      detailUrl:'#/'+channel+'?id='+encodeURIComponent(item.id),
      previewKind:channel==='ppt'?'slide-layout':'vector-chart',
      offers:[],exampleQueries:[],interaction:{}
    }
  })
}

export async function currentIndex(scope, theme='', original=null) {
  const channels=scope==='all'?currentScopes:[scope]
  const pages=(await Promise.all(channels.map(c=>edition(c,scope)))).flat()
  const prior=original?.units?.filter(u=>!currentScopes.includes(u.channel||u.originScope||u.theme))||[]
  const themes=[...new Set([...(original?.themes||[]),...pages.flatMap(u=>[u.theme,...u.themes])])].sort()
  if(theme&&!themes.includes(theme)) throw Error('INVALID_THEME')
  const units=[...prior,...pages].filter(u=>!theme||u.theme===theme||u.themes?.includes(theme))
  const generatedAt=fnvDigest((original?.generatedAt||'')+JSON.stringify(pages))
  return {
    ...original,schemaVersion:'scoped-discovery/1.0',generatedAt,scope,theme,themes,units,
    examples:original?.examples||pages.slice(0,4).map(u=>u.nameZh),
    counts:{reviewedCaptures:0,...original?.counts,indexedInstances:units.length}
  }
}
