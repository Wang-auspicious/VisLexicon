import { editions } from '../chart-desk/editions.js'

// These are visual affinities. They do not imply authorship.
const namedStyles = [
  ['report', /麦肯锡|麦肯西|麦肯希|咨询报告|咨询风(?:格)?|战略咨询|\bmckinsey\b/u],
  ['news', /华尔街日报|财经新闻|财经报道|\b(?:wsj|wall street journal)\b/u],
  ['field', /南华早报|图解特写|\b(?:scmp|south china morning post)\b/u],
  ['journal', /研究简报|\banthropic\b/u],
  ['atlas', /数据艺术/u], ['lab', /学术图版|学术作图|科研绘图/u], ['city', /城市观察/u],
]

export function editionStyle(query) {
  const rule = namedStyles.find(([, pattern]) => pattern.test(query))
  if (rule) return { title: editions[rule[0]][0], pattern: rule[1] }
}
