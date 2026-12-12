// An oblique view through shallow water. Swells and small capillary waves
// share a surface, each travelling at its own gravity-wave phase velocity.
// Each row specifies wavelength, direction, optical curvature, initial phase.
const spectrum = [
  [.61, 1.17, .38, 1.41], [.52, 2.53, .41, 2.17], [.41, -.82, .42, 1.84],
  [.36, .31, .33, 3.81], [.30, 1.68, .37, 4.04], [.235, -2.36, .36, 2.29],
  [.186, 2.15, .28, 2.73], [.158, -.23, .24, .25], [.124, 1.03, .19, 5.78],
  [.089, -1.71, .11, .35], [.077, 2.68, .082, 5.62], [.053, .95, .058, 2.57],
]
const clamp = v => Math.max(0, Math.min(1, v))
const bell = (x,y) => Math.exp(-x*x-y*y)

function lightField(ctx, width, height) {
  const size = Math.min(292, Math.max(width,height))
  const w = Math.max(2, Math.round(width/Math.max(width,height)*size))
  const h = Math.max(2, Math.round(height/Math.max(width,height)*size))
  const buffer = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(w,h)
    : ctx.canvas.ownerDocument.createElement('canvas')
  buffer.width=w
  buffer.height=h
  const surface=buffer.getContext('2d',{alpha:false})
  const image=surface.createImageData(w,h)
  const n=w*h
  const depth=new Float32Array(n)
  const field=new Float32Array(n)
  const falloff=new Float32Array(n)
  const phase=new Float32Array(n)
  const length=Math.sqrt(w*h)/1.8
  const xAxis=new Float32Array(n)
  const yAxis=new Float32Array(n)
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
    const u=x/(w-1),v=y/(h-1)
    const horiz=(x-w*.5)/length,vert=(y-h*.5)/length
    // Long, low swells bend the incoming sunlight before the ripples focus it.
    xAxis[i]=horiz+.049*Math.cos(4*vert-2.2*horiz)+.026*Math.sin(8*vert+3.7*horiz)
    yAxis[i]=vert*(1.43-.14*vert)+.15*horiz+.051*Math.sin(6.2*horiz+4.7*vert)
    const corner=bell((u-1.03)/.32,(v-.16)/.49)
    const edge=bell((u-.06)/.31,(v-1.07)/.46)
    const clear=1-.98*bell((u-.48)/.37,(v-.48)/.44)
    falloff[i]=clamp((.23+.96*corner+.88*edge+.27*bell((u-.98)/.38,(v-1)/.22))*clear)
    depth[i]=1.06+.21*corner+.16*edge+.11*Math.sin(6*horiz+3*vert)
    phase[i]=5*horiz-4*vert
  }
  const sine=Float32Array.from({length:4096},(_,i)=>Math.sin(i*2*Math.PI/4096))
  const waves=spectrum.map(([period,angle,curvature,offset])=>{
    const k=2*Math.PI/period
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const a=new Float32Array(n),b=new Float32Array(n)
    for(let i=0;i<n;i++) {
      const p=(k*(dx*xAxis[i]+dy*yAxis[i])+offset)*4096/(2*Math.PI)
      const index=Math.round(p)
      a[i]=sine[(index+1024)&4095]*curvature
      b[i]=sine[index&4095]*curvature
    }
    return {a,b,xx:dx*dx,xy:dx*dy,yy:dy*dy,rate:.17*Math.sqrt(k)}
  })
  const xx=new Float32Array(n),xy=new Float32Array(n),yy=new Float32Array(n)
  function illuminate(time) {
    xx.fill(0)
    xy.fill(0)
    yy.fill(0)
    for(const wave of waves) {
      const c=Math.cos(wave.rate*time),s=Math.sin(wave.rate*time)
      const {a,b}=wave
      for(let i=0;i<n;i++) {
        const curve=a[i]*c+b[i]*s
        xx[i]+=curve*wave.xx
        xy[i]+=curve*wave.xy
        yy[i]+=curve*wave.yy
      }
    }
    for(let i=0;i<n;i++) {
      // The determinant of the refracted ray map measures the projected
      // footprint of a sunbeam. Near a fold it contracts into a bright line.
      const d=depth[i]
      const area=(1+d*xx[i])*(1+d*yy[i])-d*d*xy[i]*xy[i]
      const focus=1/(1+153*area*area)
      const veil=.25/(1+6*area*area)
      field[i]=focus+veil
    }
    const pixels=image.data
    for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
      const haze=(x>0&&x<w-1&&y>0&&y<h-1)
        ? (field[i-1]+field[i+1]+field[i-w]+field[i+w])*.25
        : field[i]
      const light=.59*field[i]+.41*haze
      const tint=falloff[i]*(.48+.08*Math.sin(phase[i]+time*.37)+.08*yy[i]-.72*light)
      const glint=clamp(-tint*4)
      const blue=Math.max(0,tint)
      const j=i*4
      pixels[j]=249-117*blue+6*glint
      pixels[j+1]=252-45*blue+3*glint
      pixels[j+2]=252-42*blue+3*glint
      pixels[j+3]=255
    }
    surface.putImageData(image,0,0)
  }
  return {buffer,illuminate,width,height}
}

export function createAquaLight() {
  let surface
  let lastTime
  return function draw(ctx,width,height,seconds=0,amount=1) {
    if (!(width>0&&height>0)) return
    ctx.save()
    if (amount<1) {
      ctx.fillStyle='#f9fcfc'
      ctx.fillRect(0,0,width,height)
    }
    if (amount>0) {
      if (surface?.width!==width||surface.height!==height) {
        surface=lightField(ctx,width,height)
        lastTime=undefined
      }
      if (lastTime!==seconds) {
        surface.illuminate(seconds)
        lastTime=seconds
      }
      ctx.globalAlpha*=clamp(amount)
      ctx.imageSmoothingEnabled=true
      ctx.drawImage(surface.buffer,0,0,width,height)
    }
    ctx.restore()
  }
}
