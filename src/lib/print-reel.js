// Each print occupies one four-beat bar at 96 bpm. The camera and the
// magnifier are sampled from absolute time, so a seek gives the same frame.
const editions = [
  ['Halftone', 'portrait.', 'Build the shadows', 'from blue dots.', '#e9edff', '#193cdf', .60, .38],
  ['Light through', 'bamboo.', 'Backlight the edges', 'of cut paper.', '#eef2db', '#14554c', .29, .54],
  ['Rome,', 'in miniature.', 'Raise a skyline from', 'a paper street map.', '#faf0dc', '#884326', .67, .46],
  ['A second', 'story.', 'Turn fallen leaves into', 'a tiny scene.', '#fff4cf', '#8d490f', .55, .797],
  ['Through', 'fluted glass.', 'Refract the portrait', 'in vertical strips.', '#fceee4', '#97482b', .65, .69],
  ['Watercolor', 'in tiles.', 'Keep the light. Paint', 'one square at a time.', '#e7f1e8', '#135842', .49, .75],
]
const serif = '"Anthropic Serif", Georgia, serif'
const sans = '"Anthropic Sans", Arial, sans-serif'
const ramp = t => {
  const x = Math.max(0, Math.min(1, t))
  return x*x*x*(x*(x*6-15)+10)
}
const half = Math.PI / 2

function magnify(pen, image, x, y, u, v, r, drift, accent, appear) {
  if (appear <= 0) return
  const { ctx, layer, dot } = pen
  layer(x, y, .84 + .16 * appear, appear, () => {
    ctx.save()
    ctx.shadowColor = 'rgba(41,38,33,.12)'
    ctx.shadowBlur = 26
    ctx.shadowOffsetY = 8
    dot(0, 0, r+8, 'white')
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI*2)
    ctx.clip()
    const side = Math.min(image.width, image.height) * (.29 - .049 * drift)
    ctx.drawImage(image, (u + .08*(drift-.5))*image.width-side/2, v*image.height-side/2, side, side, -r, -r, 2*r, 2*r)
    ctx.restore()
    ctx.save()
    ctx.lineWidth = 3
    ctx.strokeStyle = accent
    ctx.beginPath()
    ctx.arc(0, 0, r+16, -half, -half + .02 + drift * Math.PI * 1.95)
    ctx.stroke()
    ctx.restore()
  })
}

function spread(pen, print, i, elapsed) {
  const { ctx, rect, layer, type } = pen
  const { image, heading } = print
  const [first, second, line1, line2, paper, accent, u, v] = editions[i]
  const arrival = ramp((elapsed + .46) / 1.04)
  const depart = ramp((elapsed - 1.92) / .98)
  const travel = Math.min(1, Math.max(0, (elapsed + .46) / 3.42))
  const drift = (1 - Math.cos(travel * Math.PI)) / 2
  const tone = '#161f24'
  const page = String(i+1).padStart(2, '0')
  ctx.save()
  rect(0, 0, 1920, 1080, 0, paper)
  layer(-depart * 158, 0, 1, 1 - depart*.7, () => {
    type('IMAGE PROMPTS', 126, 113, 26, sans, accent, '600', 'left', .105)
    type(page + ' / 06', 856, 113, 26, sans, tone, '500', 'right', .03)
    rect(126, 164, 730, 1.6, 0, accent)
    const lines = heading ? heading.slice(0, 2) : [first, second]
    const font = heading ? Math.min(126, 1370/Math.max(...lines.map(s=>s.length))) : (i === 5 ? 129 : i === 1 ? 120 : 142)
    for (const [k, line] of lines.entries()) {
      const rise = ramp((elapsed + .42 - k*.105) / .93)
      ctx.save()
      const y = 302 + k*147
      rect(98, y-102, 903, 200, 0)
      ctx.clip()
      type(line, 120 + (1 - rise) * 57, y + (1 - rise) * 197, font, serif, k ? accent : tone, k ? 'italic' : '500', 'left', -.05)
      ctx.restore()
    }
    magnify(pen, image, 283, 782, u, v, 142, drift, accent, ramp((elapsed + .17) / .82))
    const words = heading ? heading.slice(2,4) : [line1, line2]
    for (const [k, line] of words.entries()) {
      const reveal = ramp((elapsed + .05 - k*.07) / .76)
      layer(490, 750 + k*51 + 34*(1-reveal), 1, reveal, () => type(line, 0, 0, 34, sans, tone, '400', 'left', -.023))
    }
  })
  const tilt = (.115*(1 - arrival) - .045*depart + .013*(.5 - drift)) * (i%2 ? -1 : 1)
  const size = .925 + .062*arrival + .021*drift
  const ratio = Math.min(814/image.width, 921/image.height)
  const w = ratio*image.width, h = ratio*image.height
  layer(1414 + 250*(1-arrival) - depart*125, 548 + 66*(1-arrival) - drift*17, size, 1, () => {
    ctx.save()
    ctx.shadowBlur = 58
    ctx.shadowOffsetY = 26
    ctx.shadowColor = 'rgba(24,36,47,.18)'
    rect(-w/2-13, -h/2-13, w+26, h+26, 1, '#fff')
    ctx.restore()
    ctx.drawImage(image, -w/2, -h/2, w, h)
  }, tilt)
  ctx.restore()
}

export function drawEditions(pen, { art, t }) {
  const time = t - 65
  const { ctx } = pen
  if (time < -.5 || time >= 15.5) return
  for (const [i, print] of art.prints.entries()) {
    const elapsed = time - i*2.5
    if (elapsed < -.5 || elapsed > 3.01) continue
    const p = ramp(elapsed + .5)
    const exit = i === art.prints.length - 1 ? ramp(elapsed - 2) : 0
    if (!p || exit === 1) continue
    ctx.save()
    if (p < 1 || exit > 0) {
      const edge = 2100*(1-p)-90, farEdge = 2010-2100*exit
      ctx.beginPath()
      ctx.moveTo(edge+85,0)
      ctx.lineTo(farEdge+85,0)
      ctx.lineTo(farEdge-85,1080)
      ctx.lineTo(edge-85,1080)
      ctx.closePath()
      ctx.clip()
    }
    spread(pen, print, i, elapsed)
    ctx.restore()
  }
}
