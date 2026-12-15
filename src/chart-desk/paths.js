// Only the drawing commands emitted by the chart library are accepted.
function circleArc(x, y, r, large, sweep, u, v) {
  const dx = u - x, dy = v - y, chord = Math.hypot(dx, dy)
  if (!chord) return []
  if (!r) return [['L', u, v]]
  r = Math.max(r, chord / 2)
  const d = (sweep === large ? -1 : 1) * Math.sqrt(Math.max(0, r*r - chord*chord/4)) / chord
  const cx = (x + u) / 2 - dy*d, cy = (y + v) / 2 + dx*d
  const from = Math.atan2(y - cy, x - cx), to = Math.atan2(v - cy, u - cx)
  let span = to - from
  if (sweep && span < 0) span += 2*Math.PI
  if (!sweep && span > 0) span -= 2*Math.PI
  const count = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 3)))
  const step = span / count, arm = 4 / 3 * Math.tan(step / 4)
  const pt = (a, t) => [cx + r*(Math.cos(a) - t*Math.sin(a)), cy + r*(Math.sin(a) + t*Math.cos(a))]
  return Array.from({length:count}, (_, i) => {
    const a = from + i*step, b = a + step
    return ['C', ...pt(a, arm), ...pt(b, -arm), ...pt(b, 0)]
  })
}

function pathCommands(path) {
  const tokens = path.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]/gi) || []
  let i=0, command='', x=0, y=0, sx=0, sy=0, last=null
  const num = () => {
    const v = Number(tokens[i++])
    if (!Number.isFinite(v)) throw Error('Incomplete chart path')
    return v
  }
  const nodes = []
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) command = tokens[i++]
    const op = command.toUpperCase(), rel = command !== op
    const pair = () => [num() + (rel ? x : 0), num() + (rel ? y : 0)]
    let end, q=null
    switch(op) {
      case 'M':
        end = pair()
        ;[sx, sy] = end
        nodes.push(['M', ...end])
        command = rel ? 'l' : 'L'
        break
      case 'H': case 'V': case 'L':
        end = op==='H' ? [num()+(rel?x:0), y] : op==='V' ? [x, num()+(rel?y:0)] : pair()
        nodes.push(['L', ...end])
        break
      case 'T': case 'Q':
        q = op==='Q' ? pair() : last ? [2*x-last[0], 2*y-last[1]] : [x,y]
        end = pair()
        nodes.push(['Q', ...q, ...end])
        break
      case 'C': {
        const a = pair(), b = pair()
        end = pair()
        nodes.push(['C', ...a, ...b, ...end])
        break
      }
      case 'A': {
        const rx=num(), ry=num(), angle=num(), large=num(), sweep=num()
        if (rx!==ry || angle) throw Error('Use a circular arc in chart paths')
        end = pair()
        nodes.push(...circleArc(x,y,rx,large,sweep,...end))
        break
      }
      case 'Z':
        end = [sx, sy]
        nodes.push(['Z'])
        command = ''
        break
      default: throw Error('Unsupported chart path command '+command)
    }
    ;[x,y] = end
    last = q
  }
  return nodes
}

export function editablePath(d) {
  const commands = pathCommands(d)
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity
  for (const cmd of commands) {
    for (let j=1; j<cmd.length; j+=2) {
      x=Math.min(x,cmd[j]); right=Math.max(right,cmd[j])
      y=Math.min(y,cmd[j+1]); bottom=Math.max(bottom,cmd[j+1])
    }
  }
  if (!Number.isFinite(x+y+right+bottom)) throw Error('Empty chart path')
  const w=Math.max(right-x,.01), h=Math.max(bottom-y,.01)
  const curves = commands.map(([op,...coords])=>[op,...coords.map((v,i)=>i%2?(v-y)/h:(v-x)/w)])
  return {x,y,w,h,curves}
}
