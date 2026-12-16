import site from '../assets/home/site.webp'
import siteSource from '../assets/home/site-source.webp'
import report from '../assets/home/report.webp'
import reportSource from '../assets/home/report-source.webp'
import rail from '../assets/home/rail.webp'
import wind from '../assets/home/wind.webp'
import windSource from '../assets/home/wind-source.webp'
import { CURATION_LINK } from '../router.js'

export const cases = [
  {
    id: 'site', target: CURATION_LINK, after: site, before: siteSource,
    zh: ['网站', '让风景成为入口', '保留原来的三条路线。把海岸线铺到页首，让标题避开灯塔，出发日期和价格紧挨着预订按钮。'],
    en: ['Web', 'Lead with the coast', 'Keep all three routes. Leave the lighthouse in view, and bring the date and fare right next to booking.'],
    brief: '重新设计我提供的旅行网站。先检索风景摄影首页、路线切换和日期选择的实例，再组合适用的做法。保持原路线、价格和预订流程，在桌面和手机上走通一次选日期和人数的操作。',
    briefEn: 'Redesign my travel site. Find references for landscape-led homepages, route switching and date selection. Preserve the routes, prices and booking flow. Test date and party size on desktop and mobile.',
  },
  {
    id: 'report', target: '#/ppt', after: report, before: reportSource,
    zh: ['PPT', '给标题留半页空白', '照片占满右半页，标题沿左侧基线分行。让后面的目录与章节沿用同一条对齐线。'],
    en: ['Slides', 'Give the title space', 'Run the landscape full bleed on the right. Carry the left edge of the title through the contents and chapter slides.'],
    brief: '润色我上传的季度汇报。请按封面、经营数据和章节过渡分别检索并组合多种方法。首屏图文分栏，数据页突出关键变化，跨章节让高亮平滑移动。保留原数字和可编辑对象，另存 PPTX 并检查放映。',
    briefEn: 'Polish my quarterly report. Find methods for the cover, data and chapter transitions. Split the cover into image and text, highlight key changes and morph the chapter marker. Keep numbers and editable objects intact, save a separate PPTX and test playback.',
  },
  {
    id: 'rail', target: '#/science', after: rail,
    zh: ['图表', '把晚点放回线路上', '用站间里程对齐载客量与晚点时间。灯塔到渔港的车上有 118 人，晚点在这一段增加了 8 分钟。'],
    en: ['Charts', 'Put the delay on the map', 'Align loads and delays by distance. The Lighthouse–Harbor stretch carried 118 people and added eight minutes of delay.'],
    brief: '把我附上的线路数据做成一张中文图表。检索交通线路图解和阶梯图，按累计里程对齐区间载客量与到站晚点，标出最挤和晚点增长最多的路段。核对上下车人数和时刻表，交付可编辑 SVG 和计算过程。',
    briefEn: 'Use my route data to produce an editorial chart. Find transit diagrams and step charts. Align passenger counts and delays by distance, mark the busiest stretch and the largest delay increase. Recheck the passenger totals and timetable, then deliver an editable SVG and the calculations.',
  },
  {
    id: 'wind', target: '#/graphics', after: wind, before: windSource,
    zh: ['图像处理', '让风穿过背景', '先分离人物与发丝，只拉长海天的运动轨迹。用衣服的橙红色叠一层风迹，保留脸上的细节。'],
    en: ['Photo', 'A portrait in the wind', 'Isolate the face and hair. Drag only the sea and sky, then echo the jacket’s orange in the streaks behind the subject.'],
    brief: '把我附上的照片处理成有风感的慢门肖像。组合发丝蒙版、定向模糊和叠印方法，人物五官和衣服纹理保持清楚，背景顺风向延展。保留原片，另交成片、蒙版和可复用步骤。',
    briefEn: 'Turn my photo into a long-exposure portrait. Combine fine hair masking, directional blur and overprint. Keep the eyes and jacket texture sharp and stretch only the background with the wind. Preserve the original, then return the result, mask and reusable steps.',
  },
]

export function projectPrompt(example, en) {
  return en ? 'Use $taste-mode. ' + example.briefEn : '请用 $taste-mode ' + example.brief
}
