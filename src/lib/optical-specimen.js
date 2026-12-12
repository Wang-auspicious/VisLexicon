/*!
 * Shader Lens Blur, adapted from Cult UI's circle stroke shader (variation 2).
 * https://github.com/nolly-studio/cult-ui/blob/main/apps/www/registry/default/ui/shader-lens-blur.tsx
 * MIT License
 * Copyright (c) 2023 Jordan-Gilliam
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
export const opticalSpecimen = Object.freeze({
  id: 'oss-cult-shader-lens-blur-9354be94',
  title: 'Shader Lens Blur',
  source: 'Cult UI',
  sourceUrl: 'https://github.com/nolly-studio/cult-ui/blob/main/apps/www/registry/default/ui/shader-lens-blur.tsx',
  prop: 'hoverStrength', min: 0, max: 1, step: .01, defaultValue: .3,
})

const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => (x=clamp(x), x*x*(3-2*x))
const palette = [[213,249,129], [161,187,231], [242,186,226], [104,232,250]]

function buffer(ctx,w,h) {
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(w,h) : ctx.canvas.ownerDocument.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas.getContext('2d')
}

function photo(ctx,image,aspect) {
  const w=Math.round(Math.min(1440,980*aspect)),h=Math.round(w/aspect)
  const plate=buffer(ctx,w,h)
  if (image) {
    const iw=image.naturalWidth||image.width, ih=image.naturalHeight||image.height
    const scale=Math.max(w/iw,h/ih)
    plate.drawImage(image,(w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale)
  } else {
    plate.fillStyle='#102233'
    plate.fillRect(0,0,w,h)
  }
  const soft=buffer(ctx,Math.ceil(w/3),Math.ceil(h/3))
  const {width,height}=soft.canvas
  const pad=Math.ceil(width*.04)
  soft.filter='blur('+Math.max(2,width*.008)+'px)'
  soft.drawImage(plate.canvas,-pad,-pad,width+2*pad,height+2*pad)
  return { image,aspect,sharp:plate.canvas,soft:soft.canvas }
}

// CPU translation of sdCircle, fill, stroke and the four-colour cosine field.
// The distance mask is evaluated in lens space to keep its optical rim crisp.
function rim(ctx,t,strength,dx,dy) {
  const n=ctx.canvas.width
  const pixels=ctx.createImageData(n,n)
  const size=.3+Math.sin(t*.8)*.05, edge=.5+Math.sin(t*.6)*.1
  for(let y=0;y<n;y++) {
    const v=(y+.5)/n-.5
    const b=.5+.5*Math.cos(t+.5-v+2)
    for(let x=0;x<n;x++) {
      const u=(x+.5)/n-.5
      const distance=Math.sqrt(u*u+v*v)*2
      if (distance<.34 || distance>.84) continue
      const mx=u-dx,my=v-dy
      const mouse=1-smooth((2*Math.sqrt(mx*mx+my*my)-size+edge)/(2*edge))
      const blur=Math.max(.006,mouse*.25)
      const d=distance-.58
      const stroke=4*(smooth((d+.01+blur)/(2*blur))-smooth((d-.01+blur)/(2*blur)))
      if (stroke<=0) continue
      const a=.5+.5*Math.cos(t+.5-u)
      const c=.5+.5*Math.cos(t+1-u-v+4)
      const p=4*(y*n+x)
      const invert=strength*(1-mouse)
      for(let ch=0;ch<3;ch++) {
        const first=palette[0][ch]*(1-a)+palette[1][ch]*a
        const second=palette[2][ch]*(1-b)+palette[3][ch]*b
        const color=(first*(1-c)+second*c)*Math.min(1,stroke)
        pixels.data[p+ch]=.8*(color*(1-invert)+(255-color)*invert)+51
      }
      pixels.data[p+3]=Math.min(1,stroke)*203
    }
  }
  ctx.putImageData(pixels,0,0)
}

// Composite the specimen over a live gallery image. Every frame can be sought
// independently, including in a browser with GPU acceleration turned off.
export function createOpticalSpecimen() {
  let plate,light
  function draw(ctx,x,y,w,h,seconds=0,value=.3,pointer=null,image=null) {
    if (!(w>0&&h>0)) return
    if (image && !(image.naturalWidth??image.width)) image=null
    if (!plate||plate.image!==image||Math.abs(plate.aspect-w/h)>.012) plate=photo(ctx,image,w/h)
    light??=buffer(ctx,252,252)
    const strength=clamp(value)
    const side=Math.min(w,h)
    const px=pointer?.x??(.5+.135*Math.sin(seconds*.81))
    const py=pointer?.y??(.5+.115*Math.cos(seconds*.95))
    const cx=w*.5+(px-.5)*w*.78,cy=h*.5+(py-.5)*h*.78
    const radius=side*.29
    const zoom=1.11+.70*strength+.018*Math.sin(seconds*.77)
    const intensity=ctx.globalAlpha
    const frame=new Path2D()
    frame.rect(0,0,w,h)
    ctx.save()
    ctx.translate(x,y)
    ctx.clip(frame)
    ctx.drawImage(plate.sharp,0,0,w,h)
    ctx.globalAlpha=intensity*(.30+.52*strength)
    ctx.drawImage(plate.soft,0,0,w,h)
    ctx.globalAlpha=intensity
    ctx.fillStyle='rgba(5,20,40,.17)'
    ctx.fillRect(0,0,w,h)
    const shade=ctx.createRadialGradient(cx,cy,radius*.88,cx,cy,radius*1.25)
    shade.addColorStop(0,'rgba(2,12,28,0)')
    shade.addColorStop(.37,'rgba(2,16,37,.36)')
    shade.addColorStop(1,'rgba(2,16,37,0)')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,w,h)

    // Refraction at the curved edge bends the source image more than at the axis.
    const lens=new Path2D()
    lens.arc(cx,cy,radius,0,Math.PI*2)
    ctx.save()
    ctx.clip(lens)
    for(let i=10;i>=0;i--) {
      const f=i/10
      const magnification=zoom+f*f*f*(.14+.27*strength)
      const aperture=radius*(.78+.22*f)
      const disc=new Path2D()
      disc.arc(cx,cy,aperture,0,Math.PI*2)
      ctx.save()
      ctx.clip(disc)
      const sx=Math.max(0,Math.min(plate.sharp.width,plate.sharp.width*(cx-aperture/magnification)/w))
      const sy=Math.max(0,Math.min(plate.sharp.height,plate.sharp.height*(cy-aperture/magnification)/h))
      const cropW=plate.sharp.width*2*aperture/(magnification*w)
      const cropH=plate.sharp.height*2*aperture/(magnification*h)
      ctx.drawImage(plate.sharp,sx,sy,cropW,cropH,cx-aperture,cy-aperture,2*aperture,2*aperture)
      ctx.restore()
    }
    const gloss=ctx.createLinearGradient(cx-radius*.6,cy-radius,cx+radius*.8,cy+radius)
    gloss.addColorStop(0,'rgba(255,255,255,.46)')
    gloss.addColorStop(.21,'rgba(190,244,255,.08)')
    gloss.addColorStop(.47,'rgba(255,255,255,0)')
    gloss.addColorStop(.87,'rgba(105,192,252,.07)')
    gloss.addColorStop(1,'rgba(247,255,255,.46)')
    ctx.fillStyle=gloss
    ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2)
    ctx.restore()

    rim(light,seconds,strength,(px*w-cx)/side+.24*Math.cos(seconds*.73),(py*h-cy)/side+.24*Math.sin(seconds*.73))
    ctx.globalCompositeOperation='screen'
    ctx.drawImage(light.canvas,cx-side/2,cy-side/2,side,side)
    ctx.strokeStyle='rgba(253,255,255,.77)'
    ctx.lineWidth=Math.max(.7,side*.0016)
    ctx.stroke(lens)
    ctx.restore()
  }
  return { draw, destroy(){plate=null;light=null} }
}
