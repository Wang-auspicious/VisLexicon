import { renderToStaticMarkup } from 'react-dom/server.browser'
import { SlideCover } from '../slide-lab/Slides.jsx'

export function offlineCover(item, pictures, used) {
  let html = renderToStaticMarkup(<SlideCover item={item} en={false}/>, {identifierPrefix:item.id+'-'})
  for (const [i, src] of pictures.entries()) {
    if (!src || !html.includes(src)) continue
    used.add(i)
    html = html.replaceAll(src,'images/'+i+'.png')
  }
  return html
}
