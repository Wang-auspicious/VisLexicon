import coast from '../assets/home/coast.webp'
import lake from '../assets/home/lake.webp'
import city from '../assets/home/city.webp'
import site from '../assets/home/site-source.webp'
import report from '../assets/home/report-source.webp'

export const routes = [
  { photo: coast, zh: '海岸观潮', en: 'The Coast', km: 7, start: '08:30', price: 198 },
  { photo: lake, zh: '湖山徒步', en: 'Lake Trail', km: 11, start: '07:30', price: 268 },
  { photo: city, zh: '城市夜行', en: 'After Dark', km: 4, start: '18:30', price: 128 },
]

export const cases = [
  {
    id: 'site', original: site,
    zh: ['网页', '做成旅行杂志，三条路线都能切换', '铺满风景', '标题避开灯塔', '串起路线与票价', '选一条路线，看看沿途风景'],
    en: ['Web', 'Make a travel journal with three routes', 'Fill the frame', 'Frame the lighthouse', 'Link fares to routes', 'Pick another route'],
    brief: '把我的旅行网站改成全景旅行杂志。先看整站构图，再分别找景深轮播和磨砂导航。让标题避开风景主体，换路线时同步更新价格、里程和出发时间。保留预订流程，在手机和桌面各走一次。',
    briefEn: 'Give my travel site a cinematic editorial direction. Inspect page layouts, depth carousels and frosted navigation separately. Keep landmarks clear. Sync fare, distance and departure with the route and test booking on mobile and desktop.',
  },
  {
    id: 'report', original: report,
    zh: ['PPT', '让一张山水照贯穿整套季度汇报', '提取山水色', '用大字裁出风景', '延续跨页构图', '切换封面、目录和章节'],
    en: ['Slides', 'Carry one landscape through the deck', 'Sample the palette', 'Mask the type', 'Connect the pages', 'Try the cover, contents and divider'],
    brief: '把季度汇报改成摄影画册。找大字照片蒙版、跨页构图和章节转场，用同一张主图串起封面、目录和章节。数据页单独检索比较方法。保留原数字和可编辑对象，另存 PPTX，逐页放映检查。',
    briefEn: 'Turn my report into a photo essay. Find photo-filled type and matched transitions for the cover, contents and divider. Choose a comparison suited to the data. Keep numbers and objects editable. Save a new PPTX and check the slide show.',
  },
  {
    id: 'rail',
    zh: ['图表', '哪一段最挤，哪一段晚点增加最多', '逐站算载客量', '叠加晚点曲线', '标出最大增幅', '选站查看载客量与晚点'],
    en: ['Charts', 'Where did crowding and delays peak?', 'Calculate loads', 'Plot delays', 'Mark the biggest jump', 'Inspect a stop'],
    brief: '按我的线路表做一张交通信息图。检索客流柱图和晚点折线，按站序对齐。分别计算离站载客量和相邻站晚点增量，标注峰值。核对每一站，交付可编辑 SVG 和计算过程。',
    briefEn: 'Make a transit graphic from my table. Find load bars and delay lines, align by stop, and distinguish departing loads from increases in delay. Verify each stop and deliver editable SVG with calculations.',
  },
  {
    id: 'glass',
    zh: ['图像', '给海岸照片加竖纹玻璃，保留灯塔', '定位灯塔', '切成等宽窄条', '错位折射海面', '拖动玻璃边界，比较原片'],
    en: ['Image', 'Flute the coast but keep the lighthouse', 'Locate the beacon', 'Slice the image', 'Refract the sea', 'Drag the glass edge to compare'],
    brief: '给我的风景照做竖纹玻璃海报。先检索柱面折射和局部蒙版，按照片主体定边界。只让背景产生折射，主体保持清晰。保留原片，交付成片和可调的处理步骤。',
    briefEn: 'Make a fluted-glass poster from my landscape. Look up cylindrical refraction and local masking. Keep the subject clear and refract only the background. Preserve the original and deliver the result and reusable settings.',
  },
]

export function projectPrompt(example, en) {
  return en ? 'Use $taste-mode. ' + example.briefEn : '请用 $taste-mode ' + example.brief
}
