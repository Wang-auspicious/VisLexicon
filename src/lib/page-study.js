const sans = '"Anthropic Sans", Arial, sans-serif'
const serif = '"Anthropic Serif", Georgia, serif'

// The input is a series of actual UI recordings, one per change. Give
// camera movements longer beats than controls that appear in place.
export const pageEdits = [
  [89.00, 'The original page'],
  [90.12, 'Navigation'], [90.78, 'Panoramic cover'], [91.72, 'Headline'],
  [92.42, 'Route facts'], [93.03, 'Booking action'], [93.67, 'Next route'],
  [94.29, 'Route index'], [95.31, 'Filters'], [95.93, 'Day and night'],
  [96.58, 'Bookmarks'], [97.08, 'Fare and meeting point'],
  [97.76, 'Itinerary'], [98.80, 'Availability'], [99.36, 'Group size'],
  [99.95, 'Price breakdown'], [100.60, 'Questions'], [101.24, 'Footer'],
]

export function selectEdit(t) {
  const i = Math.max(0, pageEdits.findLastIndex(([time]) => time <= t))
  const [start, label] = pageEdits[i]
  const duration = (pageEdits[i + 1]?.[0] || 101.96) - start
  return { i, start, label, progress: Math.max(0, Math.min(1, (t - start) / (duration*.91))) }
}

export function drawPageStudy(pen, o) {
  const { layer, rect, plate, type, ctx, dot } = pen
  const { t, step, art, show } = o
  const [before, after, current, next, blend] = art.project
  const { i, start, label } = selectEdit(t)
  const rise = step(88.97, 89.79)
  const exit = step(104.32, 105.54)
  const compare = step(101.91, 102.64)
  const pull = show(102.5, 103.35, 103.61, 104.51)
  const cue = step(start, start + .22)
  layer(960, 540 + 64*(1-rise) - 64*exit, (.915 + .085*rise) * (1-.12*exit), rise * (1-exit), () => {
    layer(-898, 0, 1, 1-compare, () => {
      type('WEBSITE', 0, -360, 25, sans, '#155855', '600', 'left', .08)
      type(i < 10 ? '0' + i : String(i), -7, -215, 148, serif, '#132a29', 'italic')
      type('/ 17', 190, -176, 35, serif, '#306461')
      const lines = label.length > 17 ? ['Fare and', 'meeting point'] : label.split(/ (?=(?:cover|route|breakdown|page|night|size|facts|action|index)$)/)
      for (const [index, line] of lines.entries()) type(line, 0, -45 + index*57 + 12*(1-cue), 43, serif, '#132a29')
      for (let n = 1; n <= 17; n++) {
        const fill = n <= i ? '#14716b' : '#aac4bf'
        rect((n-1)*17, 316, 10, 37, 5, fill)
      }
    })
    const w = 1400, h = w * 920/1440
    const x = 182*(1-compare)-w/2, y = -h/2+23*compare
    plate(x, y, w, h, 15)
    ctx.save()
    rect(x, y, w, h, 15)
    ctx.clip()
    ctx.drawImage(current, x, y, w, h)
    const alpha = ctx.globalAlpha
    if (blend) {
      ctx.globalAlpha = alpha * blend
      ctx.drawImage(next, x, y, w, h)
    }
    if (compare) {
      ctx.globalAlpha = alpha * compare
      ctx.drawImage(after, x, y, w, h)
      const split = x + w * .72 * pull
      if (pull > 0) {
        ctx.save()
        rect(x, y, split-x, h, 0)
        ctx.clip()
        ctx.drawImage(before, x, y, w, h)
        ctx.restore()
        rect(split-2,y,4,h,0,'white')
        dot(split,0,26,'white')
        for (const offset of [-5,5]) rect(split+offset-1,-9,2,18,1,'#164540')
      }
    }
    ctx.restore()
    if (compare) layer(0,-488,1,compare,()=>type('One page, seventeen changes.',0,0,54,serif,'#132a29','italic','center'))
  })
}
