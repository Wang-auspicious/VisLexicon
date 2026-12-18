import charts from '../src/chart-desk/catalogue.js'
import {renderChart} from '../src/chart-desk/plate.js'
import slides from '../src/slide-lab/catalog.js'
import {discoveryResourceId} from '../src/lib/discovery-resource-ids.js'

// Use only the published edition which owns this card. A mismatch leaves
// the original client-side preview in charge. No code comes from a model.
const items=new Map([...slides,...charts].map(it=>[discoveryResourceId(it,it.category),it]))

export function editionCover(unit){
  const item=items.get(unit.id)
  if(!item||item.category!==unit.channel||item.zh!==unit.nameZh)return null
  if(unit.previewKind==='slide-layout'&&item.lesson){
    const {id,zh,en,lesson}=item
    return {slide:{id,zh,en,lesson}}
  }
  if(unit.previewKind==='vector-chart'&&item.type==='chart'){
    const svg=renderChart(item)
    if(Buffer.byteLength(svg)<36000)return {chart:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')}
  }
  return null
}
