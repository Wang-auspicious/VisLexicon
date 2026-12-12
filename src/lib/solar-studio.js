// Metres in plan coordinates. The camera projects onto a 1920 × 1080 stage.
const outline = [[-18,-9],[6,-9],[6,-14],[18,-14],[18,9],[-18,9]]
const story = 3.7
const clamp = n => Math.min(1, Math.max(0, n))
function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
function mix(a,b,t) {
  return a.map((v,i) => Math.round(v + (b[i]-v)*t))
}
function paint(c,alpha=1) {
  return 'rgba('+c.join(',')+','+alpha+')'
}

// Surface, heated model, evening. Side faces are shaded in world space.
const materials = {
  plaster: [[246,245,238],[248,242,234],[130,138,162]],
  concrete: [[218,218,210],[212,211,204],[76,83,104]],
  desk: [[255,255,254],[255,251,246],[168,175,202]],
  wood: [[230,194,143],[242,236,225],[166,170,190]],
  frame: [[147,151,161],[165,166,169],[74,79,100]],
  metal: [[119,126,143],[167,169,173],[72,78,99]],
  chair: [[61,66,79],[140,144,150],[48,54,78]],
  screen: [[39,43,58],[86,91,101],[33,38,60]],
  seat: [[218,115,88],[223,218,211],[99,108,135]],
  leaf: [[100,147,91],[196,201,191],[96,109,118]],
  leafTip: [[134,177,112],[227,229,217],[109,125,129]],
  sink: [[163,188,155],[199,202,197],[104,109,139]],
  glass: [[151,173,201],[194,207,224],[60,74,120]],
  gold: [[230,171,63],[215,174,105],[243,181,108]],
}

function finishes(heat,night,azimuth,angle) {
  const direct = heat*(1-night)
  const sideX = .81+.13*direct*Math.cos(azimuth-angle)
  const sideY = .71+.15*direct*Math.sin(azimuth-angle)
  const result = {}
  for (const [key,[base,day,dark]] of Object.entries(materials)) {
    const color = mix(mix(base,day,heat),dark,night)
    result[key] = [paint(color),paint(mix([20,25,35],color,sideX)),paint(mix([20,25,35],color,sideY)),color]
  }
  return result
}

// Build the furniture once. A group owns its local draw order, e.g. the thin
// stand is painted before its display and the chair back after the seat.
function floorPlan(level) {
  const groups = []
  const shadows = []
  let parts
  function group(x,y) {
    parts = []
    groups.push({ x,y,parts })
  }
  function block(x,y,z,w,d,h,key) {
    parts.push([x-w/2,y-d/2,z,x+w/2,y+d/2,z+h,key])
  }
  function chair(x,y,dx,dy,key='chair') {
    group(x,y)
    shadows.push([x,y,.4,.25])
    block(x,y,.08,.085,.085,.40,'metal')
    block(x,y,.04,.55,.065,.05,'metal')
    block(x,y,.04,.065,.55,.05,'metal')
    block(x,y,.42,.61,.61,.10,key)
    block(x+dx*.31,y+dy*.31,.49,dx ? .085 : .61,dy ? .085 : .61,.59,key)
  }
  function table(x,y,w,d,key='desk',height=.76) {
    group(x,y)
    shadows.push([x+.08,y+.11,w*.53,d*.55])
    for (const i of [-1,1]) for (const j of [-1,1]) {
      block(x+i*(w/2-.12),y+j*(d/2-.12),0,.08,.08,height,'metal')
    }
    block(x,y,height,w,d,.11,key)
  }
  function monitor(x,y,horizontal) {
    block(x,y,.87,.055,.055,.24,'metal')
    block(x,y,1.03,horizontal ? .81 : .084,horizontal ? .084 : .81,.53,'screen')
  }
  function plant(x,y) {
    group(x,y)
    shadows.push([x,y,.49,.46])
    block(x,y,0,.57,.57,.57,'seat')
    block(x,y,.53,.62,.62,.10,'wood')
    block(x,y,.60,.07,.07,.65,'leaf')
    for (let i=0;i<7;i++) {
      const a = i*2.4
      const r = .30-i*.036
      block(x+Math.cos(a)*r,y+Math.sin(a)*r,.73+i*.11,.39,.42,.46,i%3?'leaf':'leafTip')
    }
  }

  // Offices on three sides of the building and the rear conference suite.
  for (let i=0;i<5;i++) {
    const y = -7.2+i*3.6
    table(-15.65,y,.99,2.04,'wood')
    monitor(-15.58,y,false)
    chair(-16.67,y,-1,0)
    chair(-14.58,y,1,0,'seat')
  }
  for (let i=0;i<4;i++) {
    const y = -3.3+i*3.47
    table(15.67,y,.98,1.97,'wood')
    monitor(15.64,y,false)
    chair(14.64,y,-1,0)
    chair(16.72,y,1,0)
  }
  for (const x of [-11.35,-7.15,4.5]) {
    table(x,-7.20,.9,1.84,'wood')
    monitor(x,-7.18,false)
    chair(x-1,-7.20,-1,0)
    chair(x+1,-7.20,1,0,'seat')
  }
  table(12.15,-11.66,6.65,1.69,'wood')
  for (let i=0;i<5;i++) {
    for (const s of [-1,1]) chair(9.62+i*1.25,-11.66+s*1.39,0,s)
  }
  for (const s of [-1,1]) chair(12.15+s*3.95,-11.66,s,0)
  plant(16.99,-13.1)
  plant(-12.27,8.3)
  plant(8.72,8.22)
  plant(12.25,-4.04)
  plant(-4.05,-4.15)
  if (!level) {
    table(2.2,5.28,4.51,1.28,'wood')
    for (const dx of [-1.3,0,1.3]) for (const dy of [-1,1]) chair(2.2+dx,5.28+dy*1.15,0,dy)
    plant(-6.65,7.71)
    plant(5.46,7.74)
    return {groups,shadows}
  }

  // Twin lift shafts, recessed doors, stair and guard wall.
  group(-1,-7.45)
  block(-1.15,-7.42,0,7.27,3.16,3.06,'concrete')
  for (const x of [-3.65,-1.42]) {
    block(x,-5.80,0,1.68,.10,2.42,'metal')
    for (const s of [-1,1]) block(x+.37*s,-5.72,0,.72,.06,2.27,'frame')
    block(x,-5.69,2.66,.58,.08,.19,'gold')
    block(x,-7.42,3.06,1.69,2.21,.02,'frame')
    block(x,-7.42,3.09,1.53,.074,.05,'screen')
    block(x,-7.42,3.09,.074,2.08,.05,'screen')
  }
  block(-.33,-6.82,0,.18,4.30,3.18,'concrete')
  for (let j=0;j<13;j++) block(.65,-8.78+j*.302,0,1.77,.31,3.12-j*.232,'plaster')
  block(1.61,-6.81,0,.16,4.32,3.18,'concrete')

  // Kitchen cabinetry and collaboration tables.
  group(9.2,-8.1)
  block(9.25,-8.18,0,5.53,.91,.88,'sink')
  block(9.25,-8.18,.88,5.64,.97,.13,'desk')
  block(9.01,-8.11,1.02,1.1,.51,.06,'metal')
  block(9.01,-8.4,1.08,.07,.07,.4,'frame')
  block(6.98,-8.16,1.02,.63,.61,.65,'screen')
  block(12.29,-8.16,0,.84,1.02,2.43,'frame')
  for (let i=0;i<5;i++) block(6.97+i*1.1,-8.48,1.88,1.05,.53,.82,'sink')
  table(9.61,-6.37,3.9,1.08,'desk',.94)
  for (let i=0;i<4;i++) chair(8.21+i*.92,-5.35,0,1,'gold')
  table(10.65,-.31,1.84,4.31,'wood')
  for (const s of [-1,1]) for (const y of [-1.86,-.31,1.24]) chair(10.65+1.45*s,y,s,0,'gold')
  table(9.72,5.64,1.15,1.1,'wood',.46)
  group(11.91,5.73)
  block(11.9,5.73,.07,1.17,3.02,.45,'seat')
  block(12.4,5.73,.49,.28,3.02,.51,'seat')
  for (const i of [-1,1]) block(11.88,5.73+i*1.47,.39,1.12,.26,.35,'seat')

  // Two different workstation layouts are visible as the roof is lifted.
  const across = level === 2
  for (let bank=0;bank<4;bank++) {
    const x = across ? -6.94+(bank%2)*10 : -10.05+bank*4.93
    const y = across ? .51+Math.floor(bank/2)*5 : 3.09
    const n = across ? 6 : 7
    table(x,y,across?8.16:2.02,across?1.91:9.86)
    for (let j=0;j<n;j++) {
      const offset = (j-(n-1)/2)*(across?1.33:1.36)
      const mx=x+(across?offset:0), my=y+(across?0:offset)
      monitor(mx,my,across)
      for (const s of [-1,1]) {
        block(mx+(across?0:s*.59),my+(across?s*.59:0),.878,across ? .54 : .18,across ? .18 : .54,.019,'concrete')
      }
    }
    for (let j=0;j<n;j++) for (const s of [-1,1]) {
      const offset = (j-(n-1)/2)*(across?1.33:1.36)
      chair(x+(across?offset:1.54*s),y+(across?1.54*s:offset),across?0:s,across?s:0)
    }
  }
  for (const x of [-7.63,2.27]) for (const y of [-3.8,2.55]) {
    group(x,y)
    block(x,y,0,.50,.50,3.43,'concrete')
  }
  return {groups,shadows}
}

const floors = [0,1,2].map(floorPlan)

export function drawStudio(ctx,{ time=0,sun=0,rotation=0,spread=0 }={}) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,1920,1080)
  ctx.clip()
  ctx.setLineDash([])
  ctx.lineJoin='round'
  const hour = clamp(sun)
  const heat = smooth(0,.035,hour)
  const night = smooth(.80,.99,hour)
  const levelChange = Math.max(smooth(32.42,33.09,time),heat)
  const lift = clamp(spread)
  const angle = rotation-.63
  const ca = Math.cos(angle), sa = Math.sin(angle)
  const pitch = .46+.115*levelChange+.09*heat
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const azimuth = (hour-1)*Math.PI
  const sunX = Math.cos(azimuth), sunY = Math.sin(azimuth)
  const scale = (29.62+levelChange*2.86-heat*6.5+night*(.40+1.73*smooth(39,41.5,time)))/(1+.17*lift)
  const focus = (5.1-1.82*levelChange)*(1+.70*lift)
  const surfaces = finishes(heat,night,azimuth,angle)
  const {frame,glass,concrete,plaster} = surfaces
  const perspective = 142
  function point(x,y,z) {
    const depth = x*sa+y*ca
    const height = z-focus
    const factor = scale/(1-(depth*cp+height*sp)/perspective)
    return [964+(x*ca-y*sa)*factor,574+(depth*sp-height*cp)*factor]
  }
  function path(vertices,closed=true) {
    ctx.beginPath()
    ctx.moveTo(vertices[0][0],vertices[0][1])
    for (let i=1;i<vertices.length;i++) ctx.lineTo(vertices[i][0],vertices[i][1])
    if (closed) ctx.closePath()
  }
  function fill(vertices,color) {
    path(vertices)
    ctx.fillStyle = color
    ctx.fill()
  }
  function line(a,b,color,width) {
    ctx.beginPath()
    ctx.moveTo(a[0],a[1])
    ctx.lineTo(b[0],b[1])
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function slab(z) {
    return outline.map(([x,y])=>point(x,y,z))
  }
  function patch(x,y,w,d,z,color) {
    fill([point(x,y,z),point(x+w,y,z),point(x+w,y+d,z),point(x,y+d,z)],color)
  }
  function glow(x,y,r,color,opacity) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,paint(color,opacity))
    g.addColorStop(.38,paint(color,opacity*.41))
    g.addColorStop(1,paint(color,0))
    ctx.fillStyle = g
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }

  const sky = mix(mix([240,240,234],[241,235,222],heat),[38,41,52],night)
  const sunset = (1-smooth(.82,.98,hour))*smooth(.68,.84,hour)
  ctx.fillStyle = paint(mix(sky,[232,157,124],sunset*.69))
  ctx.fillRect(0,0,1920,1080)
  const grid = paint(mix([117,125,134],[220,226,236],night),.088-.06*night)
  for (let i=-72;i<=72;i+=6) {
    line(point(i,-50,0),point(i,50,0),grid,1)
    line(point(-65,i,0),point(65,i,0),grid,1)
  }

  // Project the glass mullions and the opaque slabs onto the ground plane.
  const projected = heat*(1-night)
  if (projected) {
    const length = (5.48+2.3*(1+sunY))/(.28-.64*sunY)
    const sx = -sunX*length
    const sy = -sunY*length
    const shadowBase = 4.3*(1+.72*lift)
    const shadow = (x,y,k) => point(x+sx*k,y+sy*k,0)
    const shifted = outline.map(([x,y])=>shadow(x,y,1))
    const top = outline.map(([x,y])=>shadow(x,y,1+3.48/shadowBase))
    const umbra = paint([68,62,69],.18*projected)
    const bars = paint([58,55,61],.21*projected)
    fill(shifted,umbra)
    for (let i=0;i<outline.length;i++) {
      const j = (i+1)%outline.length
      const [x,y] = outline[i], dx=outline[j][0]-x, dy=outline[j][1]-y
      if (sx*dy-sy*dx<0) fill([point(x,y,0),point(x+dx,y+dy,0),shifted[j],shifted[i]],umbra)
      line(top[i],top[j],bars,3.2)
      const n = Math.round(Math.hypot(dx,dy)/1.88)
      for (let k=0;k<n;k++) {
        const tx=x+dx*k/n, ty=y+dy*k/n
        line(shadow(tx,ty,1),shadow(tx,ty,1+3.48/shadowBase),bars,2.45)
      }
    }
  }

  const orbitRadius=590+night*42
  const orbitX=952+sunX*orbitRadius
  const orbitY=645+sunY*(orbitRadius-72)+sunX*(hour-.55)*55
  const sunHue=mix([255,180,40],[255,102,42],smooth(.58,.98,hour))
  const trailHue=mix([255,171,38],[249,193,94],night)
  if (heat) {
    ctx.save()
    ctx.globalAlpha *= heat
    ctx.lineWidth=2.35
    ctx.strokeStyle=paint(mix([89,84,75],[221,224,239],night),.50)
    ctx.setLineDash([3,8])
    ctx.beginPath()
    ctx.ellipse(952,659,orbitRadius,366+night*42,.05,0,Math.PI*2)
    ctx.stroke()
    ctx.setLineDash([])
    for (let i=0;i<=132;i++) {
      const t=i/132
      const x=Math.cos((t-1)*Math.PI),y=Math.sin((t-1)*Math.PI)
      const r=t<hour?3.1:1.8
      ctx.fillStyle=t<hour?paint(trailHue,.84):'rgba(115,110,103,.54)'
      ctx.fillRect(952+x*orbitRadius-r,645+y*(orbitRadius-72)+x*(t-.55)*55-r,r*2,r*2)
    }
    ctx.restore()
  }

  function panel(x,y,u,v,z,h,outer) {
    const a=point(x,y,z), b=point(u,v,z), c=point(u,v,z+h), d=point(x,y,z+h)
    const count = Math.max(1,Math.round(Math.hypot(u-x,v-y)/(outer?1.88:2.76)))
    const wash=ctx.createLinearGradient(a[0],a[1],d[0],d[1])
    wash.addColorStop(0,paint(glass[3],outer ? .22 : .08))
    wash.addColorStop(.55,paint(glass[3],.055))
    wash.addColorStop(1,paint(glass[3],outer ? .17 : .12))
    fill([a,b,c,d],wash)
    const rail=paint(frame[3],outer ? .94 : .74)
    for (let i=0;i<=count;i++) {
      const px=x+(u-x)*i/count, py=y+(v-y)*i/count
      line(point(px,py,z),point(px,py,z+h),rail,outer?3.1:2.35)
      if (outer&&i%3===1) line(point(px+.04,py+.05,z),point(px+.04,py+.05,z+h),'rgba(255,255,255,.24)',1)
    }
    line(a,b,rail,1.25)
    line(c,d,rail,outer?3.55:2.2)
  }

  function rooms(z,front) {
    const vertical=(x,y,u,v) => {
      if ((y===v?ca>0:sa>0)===front) panel(x,y,u,v,z,2.81,false)
    }
    if (!front) {
      const divider=paint(concrete[3],.86-.27*heat)
      const height=z+2.36-heat*.91
      for (let i=1;i<5;i++) {
        const y=-9+i*3.6
        fill([point(-18,y,z),point(-13.52,y,z),point(-13.52,y,height),point(-18,y,height)],divider)
        line(point(-18,y,height),point(-13.52,y,height),plaster[0],2.75)
      }
      for (let i=0;i<4;i++) {
        const y=-5.1+i*3.47
        fill([point(13.24,y,z),point(18,y,z),point(18,y,height),point(13.24,y,height)],divider)
        line(point(13.24,y,height),point(18,y,height),plaster[0],2.7)
      }
      for (const x of [-13.51,-9.24,-4.93]) panel(x,-9,x,-5.34,z,2.76,false)
    }
    for (let i=0;i<5;i++) vertical(-13.5,-9+i*3.6,-13.5,-6.48+i*3.6)
    for (let i=0;i<4;i++) vertical(13.2,-5.1+i*3.47,13.2,-2.65+i*3.47)
    vertical(-13.5,-5.32,-5.84,-5.32)
    vertical(6,-9,11.9,-9)
    vertical(13.1,-9,18,-9)
    vertical(2.42,-5.32,5.35,-5.32)
  }

  function furniture(level,z) {
    const {groups,shadows}=floors[level]
    ctx.fillStyle='rgba(32,33,44,.125)'
    ctx.beginPath()
    for (const [x,y,w,d] of shadows) {
      const [px,py]=point(x-sunX*.27*projected,y-sunY*.27*projected,z+.005)
      ctx.moveTo(px+scale*w,py)
      ctx.ellipse(px,py,scale*w,scale*d*sp,angle*sp,0,Math.PI*2)
    }
    ctx.fill()
    const ordered=groups.slice().sort((a,b)=>(a.x-b.x)*sa+(a.y-b.y)*ca)
    for (const {parts} of ordered) for (const [x,y,base,u,v,top,key] of parts) {
      const [up,right,front]=surfaces[key]
      const a=point(x,y,z+top),b=point(u,y,z+top),c=point(u,v,z+top),d=point(x,v,z+top)
      const side=sa<0?x:u, back=ca<0?y:v
      fill([sa<0?a:b,sa<0?d:c,point(side,v,z+base),point(side,y,z+base)],right)
      fill([ca<0?a:d,ca<0?b:c,point(u,back,z+base),point(x,back,z+base)],front)
      fill([a,b,c,d],up)
      if (key==='screen' && night>.6) line(point(side,back,z+base),point(side,back,z+top),'rgba(138,198,253,.48)',.85)
    }
  }

  function heatFloor(z) {
    const warm=smooth(.06,.70,hour)
    const start=point(-1,-11,z)
    const end=point(0,9,z)
    const g=ctx.createLinearGradient(...start,...end)
    g.addColorStop(0,paint(mix([76,123,199],[232,83,45],warm)))
    g.addColorStop(.19,paint(mix([73,113,187],[253,180,88],warm)))
    g.addColorStop(.39,paint(mix([65,105,186],[222,232,166],warm)))
    g.addColorStop(.58,paint(mix([56,99,186],[107,208,201],warm)))
    g.addColorStop(.86,paint(mix([48,87,181],[59,158,214],warm)))
    g.addColorStop(1,paint(mix([51,89,189],[51,118,198],warm)))
    ctx.save()
    ctx.globalAlpha*=heat
    path(slab(z))
    ctx.clip()
    ctx.fillStyle=g
    ctx.fillRect(0,0,1920,1080)
    const east=point(-19,-3,z)
    const west=point(19,1,z)
    glow(...east,360,[17,219,221],.76*smooth(.04,.28,hour)*(1-smooth(.38,.80,hour)))
    glow(...west,372,[255,164,67],.9*smooth(.46,.87,hour))
    for (const y of [-6,-2,2,6]) {
      patch(13.34,y-.14,4.65,3.73,z,paint([254,204,112],.63*smooth(.53,.87,hour)))
    }
    ctx.restore()
  }

  function services(level,z) {
    if (level===2) {
      const pipes=['#b24a56','#4770ad','#d2ad45']
      for (let i=0;i<pipes.length;i++) {
        const y=-3.42+i*.46
        line(point(-17,y,z+2.95),point(14.8,y,z+2.95),pipes[i],2.34)
        line(point(9.2+i*.32,y,z+2.95),point(9.2+i*.32,-11.9,z+2.95),pipes[i],1.72)
      }
    }
    const flow=smooth(40,40.89,time)*heat
    if (level!==1||!flow) return
    function duct(x,y,dx,dy,t,w) {
      if (t<=0) return
      const a=point(x,y,z+2.95),b=point(x+dx*t,y+dy*t,z+2.95)
      line([a[0],a[1]+3],[b[0],b[1]+3],'rgba(52,56,85,.24)',w+4)
      line(a,b,'#fcfcff',w)
      ctx.setLineDash([9,24])
      ctx.lineDashOffset=-time*35
      line(a,b,'#eba384',w*.30)
      ctx.setLineDash([])
    }
    duct(-15.75,-3.4,31.7,0,smooth(0,.55,flow),11)
    for (const x of [-15.75,-7.62,-2.58,2.34,7.32,15.95]) {
      const reach=smooth(.11+(x+16)*.011,1,flow)
      duct(x,-3.4,0,10.24,reach,10)
      if (reach>.82) patch(x-.51,6.32,1.02,1.21,z+2.96,'#ffffff')
    }
    for (const x of [-15.75,-11.38,-7.12,4.54,10.62]) {
      duct(x,-3.4,0,x>8?-7.8:-4.4,smooth(.42,1,flow),8)
    }
  }

  for (let k=0;k<3;k++) {
    if (k===2&&levelChange>=1) break
    const z=.30+k*story*(1+.72*lift)+(k===2?levelChange*7.8:0)
    ctx.save()
    if (k===2) ctx.globalAlpha*=1-smooth(.08,.66,levelChange)
    const lower=slab(z-.30),upper=slab(z)
    fill(lower,concrete[2])
    const rim=front=>{
      for (let i=0;i<outline.length;i++) {
        const j=(i+1)%outline.length
        const [x,y]=outline[i],[u,v]=outline[j]
        const visible=sa*(v-y)-ca*(u-x)>0
        if (front!==visible) continue
        if (visible) fill([lower[i],lower[j],upper[j],upper[i]],concrete[1])
        panel(x,y,u,v,z,story-.30,true)
      }
    }
    fill(upper,plaster[0])
    patch(-13.42,-2.03,21.44,10.9,z,paint(mix([215,220,227],[48,53,73],night)))
    patch(5.75,-9,7.18,4.61,z,paint(mix([242,222,194],[67,71,93],night)))
    if (k===1&&heat) heatFloor(z)
    rim(false)
    if (k) rooms(z,false)
    furniture(k,z)
    if (k) rooms(z,true)
    if (k===0) fill(slab(z+1.62),paint(mix(plaster[3],[31,36,48],.18*heat+.69*night),.53+.2*heat))
    if (k) services(k,z)
    rim(true)
    ctx.restore()
  }
  if (heat) {
    glow(orbitX,orbitY,207,sunHue,heat*.46)
    glow(orbitX,orbitY,83,sunHue,heat*.61)
    ctx.fillStyle=paint(sunHue,heat)
    ctx.beginPath()
    ctx.arc(orbitX,orbitY,26,0,Math.PI*2)
    ctx.fill()
  }
  ctx.restore()
  // Labels belong to the host. Return their anchors in the unscaled stage.
  const z=.30+story*(1+.72*lift)
  return {
    elevators:point(-2.4,-7.1,z+3.05),
    kitchenette:point(9.7,-6.4,z+1.05),
    offices:point(-15.7,0,z+1.11),
    openPlan:point(-3.3,3.64,z+1.04),
    needsMoreHeat:point(-7.62,6.79,z+2.95),
    needsLessHeat:point(-7.12,-7.3,z+2.95),
    sun:[orbitX,orbitY],
  }
}
