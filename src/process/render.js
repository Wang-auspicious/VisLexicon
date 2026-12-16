// All coordinates use a 640-unit long edge. Each render starts from the source.
export function render(canvas, source, id, a, b, text = 'FORMA', phase = 0, extra = [], photos = []) {
  if (phase === 1 && (id==='drape'||id==='typeswell'||id==='blocksmear'||id==='ringroll')) phase=0
  const [first,second] = id.split('-')
  if(second) {
    render(canvas,source,first,a,b,text,phase)
    if(second.startsWith('wipe')) {
      reveal(canvas,source,second.slice(4),extra[0],extra[1],phase)
      return
    }
    const intermediate=document.createElement('canvas')
    intermediate.width=canvas.width;intermediate.height=canvas.height
    intermediate.getContext('2d').drawImage(canvas,0,0)
    render(canvas,intermediate,second,extra[0],extra[1],text,phase)
    return
  }
  const width=canvas.width, height=canvas.height, s=Math.max(width,height)/640
  const w=width/s,h=height/s,X=w/2,Y=h/2,m=Math.min(w,h)
  const {sin,cos,PI,abs,round,floor,pow,hypot,min,max,sqrt,atan2}=Math
  const tau=2*PI,theta=phase*tau, cycle=.5-.5*cos(theta)
  let seed=13201
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const clamp=(x,top=1)=>min(top,max(0,x))
  const mod=(x,n)=>((x%n)+n)%n
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.setTransform(s,0,0,s,0,0)
  ctx.save()
  const paper='#fff7df', black='#151622', blue='#1539bb', coral='#ff4a2a'
  const fill=c=>{ctx.fillStyle=c;ctx.fillRect(0,0,w,h)}
  const state=(op)=>{ctx.save();op();ctx.restore()}
  const clip=(path,op)=>state(()=>{ctx.beginPath();path();ctx.clip();op()})
  const rect=(x,y,l,d,op)=>clip(()=>ctx.rect(x,y,l,d),op)
  const disk=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,max(0,r),0,tau);ctx.fill()}
  const image=(x=0,y=0,l=w,d=h)=>ctx.drawImage(source,x,y,l,d)
  const cover=(photo,x,y,l,d)=>{
    const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height
    const scale=max(l/pw,d/ph),cw=l/scale,ch=d/scale
    ctx.drawImage(photo,(pw-cw)/2,(ph-ch)/2,cw,ch,x,y,l,d)
  }
  const zoom=(z,dx=0,dy=0)=>image(X*(1-z)+dx,Y*(1-z)+dy,w*z,h*z)
  const layer=(blend,opacity,op)=>state(()=>{ctx.globalAlpha=clamp(opacity);ctx.globalCompositeOperation=blend;op()})
  const blur=n=>{ctx.filter='blur('+max(.01,n*s)+'px)'}
  const mono=(contrast=1)=>{ctx.filter='grayscale(1) contrast('+contrast+')';image();ctx.filter='none'}
  const circle=(x,y,r,op)=>clip(()=>ctx.arc(x,y,r,0,tau),op)
  const path=(points)=>{ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath()}
  const shade=(x,y,l,d,colors)=>{
    const g=ctx.createLinearGradient(x,y,x+l,y+d)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));fill(g)
  }
  const pixels=()=>ctx.getImageData(0,0,width,height)
  const read=(data,x,y)=>4*(clamp(floor(y*s),height-1)*width+clamp(floor(x*s),width-1))
  const lum=(p,i)=>(p[i]*.299+p[i+1]*.587+p[i+2]*.114)
  const rgb=(p,i)=>'rgb('+p[i]+','+p[i+1]+','+p[i+2]+')'
  function map(fn){
    const frame=pixels(),p=frame.data
    for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4){
      const [r,g,b]=fn(p[i],p[i+1],p[i+2],lum(p,i),x/s,y/s,i)
      p[i]=r;p[i+1]=g;p[i+2]=b
    }
    ctx.putImageData(frame,0,0)
  }
  function warp(fn){
    const p=pixels().data
    map((r,g,b,l,x,y)=>{const [u,v]=fn(x,y,l);const j=read(p,u,v);return [p[j],p[j+1],p[j+2]]})
  }
  function split(fn){
    const p=pixels().data
    map((r,g,b,l,x,y)=>{const [u,v]=fn(x,y);return [p[read(p,x+u,y+v)],g,p[read(p,x-u,y-v)+2]]})
  }
  const grain=n=>map((r,g,b)=>{const noise=(random()+random()-1)*n;return [r+noise,g+noise,b+noise]})
  function gradient(stops,bias=0){
    map((r,g,b,l)=>{
      const v=clamp((l+bias)/255)*(stops.length-1),j=min(floor(v),stops.length-2)
      return stops[j].map((c,k)=>c+(stops[j+1][k]-c)*(v-j))
    })
  }
  const copy=()=>{const c=document.createElement('canvas');c.width=width;c.height=height;c.getContext('2d').drawImage(canvas,0,0);return c}
  const grid=(pitch,fn)=>{
    const p=pixels().data
    for(let y=pitch/2;y<h+pitch/2;y+=pitch)for(let x=pitch/2;x<w+pitch/2;x+=pitch){
      const i=read(p,x,y)
      fn(x,y,lum(p,i)/255,p,i)
    }
  }
  function dots(step,angle,ink,channel,exposure=0,p=pixels().data){
    if(channel===0||channel===-1)fill(paper)
    const length=hypot(X,Y)+step
    const ca=cos(angle),sa=sin(angle)
    layer('multiply',1,()=>{
      ctx.fillStyle=ink
      for(let u=-length;u<length;u+=step)for(let v=-length;v<length;v+=step){
        const x=X+u*ca-v*sa,y=Y+u*sa+v*ca
        if(x<-step||y<-step||x>w+step||y>h+step)continue
        const i=read(p,x,y),k=1-max(p[i],p[i+1],p[i+2])/255
        const value=channel<0?1-lum(p,i)/255:channel===3?k:(1-p[i+channel]/255-k)/max(1-k,.001)
        disk(x,y,step*.62*sqrt(clamp(value+exposure)))
      }
    })
  }
  function headline(size=.72){
    ctx.font='900 '+(m*size)+'px "Arial Black",Arial,"Microsoft YaHei",sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
  }
  const write=(x,y,ink,limit=w*.90)=>{ctx.fillStyle=ink;ctx.fillText(text,x,y,limit)}
  const cutType=(color,op)=>{
    const original=copy()
    headline()
    ctx.clearRect(0,0,w,h)
    state(op)
    layer('source-in',1,()=>ctx.drawImage(original,0,0,w,h))
    layer('destination-over',1,()=>fill(color))
  }
  const stripes=(n,fn)=>{
    const size=h/n
    for(let i=0;i<n;i++)rect(0,i*size,w,size+.3,()=>fn(i,i*size,size))
  }
  const stripesX=(n,fn)=>{
    const size=w/n
    for(let i=0;i<n;i++)rect(i*size,0,size+.3,h,()=>fn(i,i*size,size))
  }
  fill('#fff');image()
  const inkBase=['press','risograph','threshold'].includes(id)?pixels().data:null
  const poly=(x,y,r,n,angle=0,inner=1)=>{
    ctx.beginPath()
    for(let j=0;j<n;j++){
      const t=angle+j*tau/n,d=j%2?r*inner:r
      ctx.lineTo(x+cos(t)*d,y+sin(t)*d)
    }
    ctx.closePath()
  }
  const line=(x,y,u,v,c,l)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
    ctx.strokeStyle=c;ctx.lineWidth=l;ctx.stroke()
  }
  function marks(){
    const p=pixels().data
    const dark=['led','ascii','plus','pin','neonring'].includes(id)
    fill(dark?'#101128':paper)
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='900 '+a*1.14+'px monospace'
    ctx.lineCap='round'
    for(let row=0;row<h/a+.5;row++)for(let col=0;col<w/a+.5;col++){
      const x=(col+.5)*a,y=(row+.5)*a,i=read(p,x,y)
      const f=lum(p,i)/255,k=clamp((dark?f:1-f)*b/100),c=rgb(p,i),d=a*(.06+.48*k)
      ctx.fillStyle=c
      switch(id){
        case 'ascii':ctx.fillStyle='#c8ff68';ctx.fillText(' .:;i+=xXM#@'[round(pow(k,.68)*11)],x,y);break
        case 'led':for(let j=0;j<3;j++){ctx.fillStyle=['#ff3c48','#6dff71','#39acff'][j];const r=clamp(p[i+j]*b/25500);ctx.fillRect(x+(j-1.4)*a/3,y-r*a*.46,a*.27,a*.92*r)}break
        case 'cross':line(x-d,y-d,x+d,y+d,blue,a*.23);line(x-d,y+d,x+d,y-d,coral,a*.2);break
        case 'plus':line(x-d,y,x+d,y,c,a*.27);line(x,y-d,x,y+d,'#f3fbd5',a*(.05+.22*k));break
        case 'hexink':poly(x+(row%2)*a*.5,y,d*1.18,6,PI/6);ctx.fill();break
        case 'fleck':for(let j=0;j<7;j++)disk(x+(random()-.5)*a,y+(random()-.5)*a,d*(.22+random()*.32));break
        case 'needle':{const t=(lum(p,read(p,x+a,y))-lum(p,read(p,x,y+a)))/70;line(x-d*cos(t),y-d*sin(t),x+d*cos(t),y+d*sin(t),c,a*.43);break}
        case 'pin':ctx.fillStyle='#ffc052';ctx.fillRect(x-a*.32,y+a*.47-k*a,.64*a,k*a);disk(x,y+a*.47-k*a,d*.62);break
        case 'neonring':ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,d,0,tau);ctx.lineWidth=a*.22;ctx.stroke();break
        case 'spark':poly(x,y,d*1.42,8,0,.33);ctx.fill();break
        case 'island':ctx.fillStyle=blue;poly(x,y,d*1.25,3,PI*.5*((col+row)%2?1:-1));ctx.fill();break
        case 'stitch':line(x-a*.43,y+a*.46,x+a*.43,y-a*.46,c,a*(.12+k*.68));break
        case 'braille':for(let j=0;j<round(k*6);j++){ctx.fillStyle=black;disk(x+(j%2-.5)*a*.44,y+(floor(j/2)-1)*a*.32,a*.14)}break
        case 'drop':ctx.beginPath();ctx.ellipse(x,y,a*.28,d*1.33,PI*f,0,tau);ctx.fill();break
        case 'washer':ctx.fillRect(x-a/2,y-a/2,a+.2,a+.2);ctx.fillStyle=paper;disk(x,y,a*(.5-.44*k));break
        case 'ladder':for(let j=0;j<round(5*k);j++)ctx.fillRect(x-a*.45,y+(j-2.3)*a/5,a*.9,a*.135);break
        case 'fanink':ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,a*.57,-PI/2,tau*k-PI/2);ctx.fill();break
        case 'confetti':state(()=>{ctx.translate(x,y);ctx.rotate(random()*PI);ctx.fillRect(-d,-a*.29,d*2,a*.58)});break
        case 'squareink':ctx.strokeStyle=blue;ctx.lineWidth=a*(.04+.44*k);ctx.strokeRect(x-a*.28,y-a*.28,a*.56,a*.56);break
        case 'rippleink':ctx.strokeStyle=c;ctx.lineWidth=a*(.07+.33*k);ctx.beginPath();ctx.arc(x,y+a*.35,a*.49,PI,tau);ctx.stroke();break
      }
    }
  }
  const polar=(fn)=>warp((x,y)=>{
    const u=x-X,v=y-Y,r=hypot(u,v),t=atan2(v,u)
    const [radius,angle]=fn(r,t)
    return [X+radius*cos(angle),Y+radius*sin(angle)]
  })
  const poster=(fn)=>{
    mono(1.08)
    layer('multiply',.48,()=>fill('#303054'))
    ctx.shadowColor='#090b2077';ctx.shadowBlur=s*9;ctx.shadowOffsetY=4*s
    fn()
  }
  const inset=(x,y,l,d,z=1.12,angle=0)=>state(()=>{
    ctx.translate(x,y);ctx.rotate(angle)
    ctx.fillStyle=paper;ctx.fillRect(-l/2-3,-d/2-3,l+6,d+6)
    ctx.shadowColor='transparent'
    rect(-l/2,-d/2,l,d,()=>zoom(z,-x,-y))
  })
  const layerText=(op)=>{
    layer('source-over',.52,()=>fill('#181324'))
    headline(.56)
    op()
  }
  const letters=Array.from(text)
  const center=(fn)=>state(()=>{ctx.translate(X,Y);fn()})
  const lime='#cdff41'
  const angle=a*PI/180
  const light=(mode,strength,op)=>layer(mode,strength/100,op)
  const halo=(x,y,r,colors)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    fill(g)
  }
  function writeLetter(glyph,x,y,t){
    state(()=>{ctx.translate(x,y);ctx.rotate(t);ctx.fillStyle=lime;ctx.fillText(glyph,0,0,w*.85/letters.length)})
  }
  switch(id){
    case 'ascii':case 'led':case 'cross':case 'plus':case 'hexink':case 'fleck':
    case 'needle':case 'pin':case 'neonring':case 'spark':case 'island':case 'stitch':
    case 'braille':case 'drop':case 'washer':case 'ladder':case 'fanink':case 'confetti':
    case 'squareink':case 'rippleink':marks();break
    case 'zip':warp((x,y)=>[x+abs(mod(y,a)-a/2)*b/a,y]);break
    case 'drift':warp((x,y,l)=>[x+sin(y/a)*b*l/255,y+(l-128)*b/210]);break
    case 'frost':warp((x,y)=>[x+(random()-.5)*a,y+(random()-.5)*b]);break
    case 'honey':warp((x,y)=>{const dx=mod(x+floor(y/a)%2*a/2,a)-a/2,dy=mod(y,a)-a/2;return[x+dx*b/100,y+dy*b/100]});break
    case 'barrel':polar((r,t)=>[r*(1+b/100*(r/m)**2),t+sin(r*PI/m)*angle]);break
    case 'spiralzoom':polar((r,t)=>[r*(.82+.18*sin(t*a+r/b)),t]);break
    case 'diamond':warp((x,y)=>[x+sin((x+y)*tau/a)*b,y+sin((y-x)*tau/a)*b]);break
    case 'pleat':polar((r,t)=>[r*(1+b/100*cos(a*t)),t]);break
    case 'wedge':polar((r,t)=>[r,t+sin(t*a)*b/120]);break
    case 'terrace':polar((r,t)=>[r,t+floor(r/a)*b/400]);break
    case 'clock':polar((r,t)=>[r,t+round(t*a/tau)%2*b/100]);break
    case 'melt':warp((x,y)=>[x,y-b*(.5+.5*cos(x/a))*(y/h)]);break
    case 'folded':warp((x,y)=>[x+sin(y/a)*b,y+cos(x/a)*b]);break
    case 'stair':warp((x,y)=>[mod(x+b*floor(y/a),w),y]);break
    case 'cellular':warp((x,y)=>{const u=x-X,v=y-Y;return[x+sin(v/a)*b*cos(u/a),y-sin(u/a)*b*cos(v/a)]});break
    case 'rainbow':split((x,y)=>[b*sin(y/a),b*cos(x/a)]);break
    case 'fisheye':polar((r,t)=>[r*(1-b/100/(1+(r/a)**2)),t]);break
    case 'tunnel':polar((r,t)=>[abs(mod(r+a/2,a)-a/2)*b/100,t]);break
    case 'knit':warp((x,y)=>[x+b*sin(y*tau/a)*cos(x*tau/a/2),y]);break
    case 'fracture':warp((x,y)=>[x+b*sin(floor((x-y)/a)*11),y+b*cos(floor((x+y)/a)*13)]);break
    case 'arcade':poster(()=>{for(let i=0;i<a;i++){
      const l=w*.89/a,x=w*.055+i*l
      clip(()=>{ctx.roundRect(x,h*.12,l*.93,h*.77,[l*.46,l*.46,0,0])},()=>zoom(1+b/100*(1+i/a)))}});break
    case 'ticket':poster(()=>{rect(w*.06,h*(.5-a/200),w*.88,h*a/100,()=>zoom(1.05));ctx.fillStyle=paper
      for(let j=0;j<b;j++)for(const x of [.06,.94])disk(w*x,h*(.5+(j+.5-b*.5)*a/b/100),min(m*.029,h*a/100/b*.41))});break
    case 'triptych':poster(()=>{for(let i=-1;i<=1;i++)inset(X+w*.304*i,Y+h*i*a/100,w*.28,h*.62,1+b/100*abs(i))});break
    case 'portal':poster(()=>{for(let i=a;i>0;i--){const r=i/a*m*.46;ctx.fillStyle=paper;disk(X,Y,r+2);circle(X,Y,r,()=>zoom(1+b/100*(a-i+1)))}});break
    case 'burst':poster(()=>clip(()=>poly(X,Y,m*.49,a*2,0,b/100),()=>zoom(1.12)));break
    case 'seal':poster(()=>{for(let i=0;i<a;i++){const t=i*tau/a;circle(X+m*.24*cos(t),Y+m*.24*sin(t),m*b/100,()=>zoom(1.12+.27*sin(t)))}});break
    case 'slash':poster(()=>{for(let i=-1;i<=1;i++)center(()=>{ctx.rotate(-.37);ctx.translate(0,i*h*(a+3)/100);rect(-w,-h*a/200,2*w,h*a/100,()=>{ctx.translate(0,-i*h*(a+3)/100);ctx.rotate(.37);zoom(1+b/100*(i+1),-X,-Y)})})});break
    case 'stairs':poster(()=>{for(let i=0;i<a;i++){const u=(i+.5)/a;inset(w*(.06+.88*u),Y+h*(u-.5)*b/100,.79*w/a,.49*h,1.2)}});break
    case 'book':poster(()=>{for(const i of [-1,1])inset(X+i*w*.211,Y,w*.39,h*b/100,1.18,i*angle)});break
    case 'scallop':poster(()=>{clip(()=>{for(let i=0;i<=360;i++){const t=i*PI/180,r=m*(.39+.05*cos(a*t));ctx.lineTo(X+r*cos(t),Y+r*sin(t))}},()=>zoom(1+b/100))});break
    case 'domino':poster(()=>{for(let j=0;j<2;j++)for(let i=0;i<a;i++)inset(w*(.06+.88*(i+.5)/a),h*(.31+.38*j),w*.78/a,h*.34,1+(i+j)%2*b/100)});break
    case 'orbitals':poster(()=>{for(let i=0;i<a;i++){const t=i*tau/a;inset(X+m*.28*sin(t),Y+m*.28*cos(t),m*b/100,m*.26,1.3,-t)}});break
    case 'rising':poster(()=>{for(let j=0;j<a;j++)inset(X,h*(j+.5)/a,w*(1-j*.49/a),h*.85/a,1+j*b/100/a)});break
    case 'kite':poster(()=>{for(const i of [-1,1])clip(()=>poly(X+w*i*.18,Y,m*a/100,4),()=>zoom(1+b/100,i*w*.10))});break
    case 'halofoil':poster(()=>{for(let i=0;i<a;i++){const t=tau*i/a;clip(()=>{ctx.moveTo(X,Y);ctx.arc(X,Y,m*.47,t,t+tau/a*.89)},()=>zoom(1+b*(i%3)/100))}});break
    case 'labelcut':poster(()=>{rect(w*.09,h*.08,w*.82,h*a/100,()=>image());inset(X,h*.76,w*.68,h*.27,b/100,-.07)});break
    case 'bridge':poster(()=>{for(let i=0;i<a;i++)inset(w*(i+.5)/a,h*(.6-.22*sin(PI*(i+.5)/a)),w*.82/a,h*b/100,1.16)});break
    case 'irisframe':poster(()=>{for(let j=a;j>=1;j--)clip(()=>poly(X,Y,m*.51*j/a,6,j*b/100),()=>zoom(1+(a-j)*.11))});break
    case 'basket':poster(()=>{for(let j=0;j<a;j++)for(let i=0;i<a;i++)if((i+j)%2===0)circle((i+.5)*w/a,(j+.5)*h/a,m*.68/a,()=>zoom(1+b/100))});break
    case 'rail':poster(()=>{inset(X,Y,w*a/100,h*.89,1.18);for(let i=0;i<b;i++)inset(w*(i+.5)/b,Y,w*.77/b,h*.22,1.59)});break
    case 'echofoil':layerText(()=>{for(let i=a;i>=0;i--)write(X+i*b/4,Y+i*b/4,i?coral:paper)});break
    case 'contour':layerText(()=>{ctx.lineWidth=b;ctx.strokeStyle=lime;for(let i=0;i<a;i++){headline(.21+i*.58/a);ctx.strokeText(text,X,Y,w*(.43+i*.55/a))}});break
    case 'archtext':layerText(()=>{headline(b/100);letters.forEach((l,i)=>{const u=(i+.5)/letters.length;writeLetter(l,w*(.06+.88*u),Y+h*a/100*(.58-sin(u*PI)),0)})});break
    case 'typesplit':layerText(()=>{for(let i of [-1,1])rect(0,i===1?Y:0,w,Y,()=>{headline(b/100);write(X+i*a,Y,i===1?lime:paper)})});break
    case 'foldtype':layerText(()=>center(()=>{ctx.transform(1,a/100,-b/100,1,0,0);write(0,0,lime)}));break
    case 'sliced':layerText(()=>stripesX(a,(i)=>write(X,Y+(i%2?b:-b),i%2?paper:lime)));break
    case 'alternating':layerText(()=>{headline(b/100);letters.forEach((l,i)=>writeLetter(l,w*(.05+.9*(i+.5)/letters.length),Y,(i%2?1:-1)*angle))});break
    case 'meltfont':layerText(()=>{write(X,Y,coral);const src=copy();stripesX(a,(i,x,d)=>{const v=b*(.5+.5*sin(i*56));ctx.drawImage(src,x*s,Y*s,d*s,3,x,Y,d,v)})});break
    case 'shadowtype':layerText(()=>{ctx.shadowColor=lime;ctx.shadowBlur=b*s;ctx.shadowOffsetX=a*s;write(X,Y,black)});break
    case 'typeblock':layerText(()=>{headline(.72/a);for(let j=0;j<a;j++)write(X,(j+.5)*h/a,j%2?coral:paper,w*(1-(1-j/a)*b/100))});break
    case 'rotatecrop':layerText(()=>center(()=>{ctx.rotate(angle);headline(b/100);write(0,0,paper,w*1.22)}));break
    case 'blindtype':layerText(()=>{write(X,Y,coral);stripes(a,(j,y,d)=>rect(0,y,w,d*b/100,()=>write(X,Y,paper)))});break
    case 'ziptype':layerText(()=>stripes(a,(j)=>write(X+sin(j*2.4)*b,Y,paper)));break
    case 'shattertype':layerText(()=>{for(let i=0;i<a;i++)clip(()=>{ctx.moveTo(X,Y);ctx.arc(X,Y,w+h,tau*i/a,tau*(i+1)/a)},()=>write(X+b*cos(i*1.6),Y+b*sin(i*1.6),i%2?paper:lime))});break
    case 'cloudtype':layerText(()=>{for(let i=0;i<a;i++){ctx.globalAlpha=.45;write(X+(random()-.5)*b,Y+(random()-.5)*b,i%2?blue:coral)}ctx.globalAlpha=1;write(X,Y,paper)});break
    case 'bannertype':layerText(()=>{headline(.54);ctx.fillStyle=coral;ctx.fillRect(0,h*a/100,w,h*b/100);ctx.globalCompositeOperation='difference';write(X,Y,'white')});break
    case 'nestedtype':layerText(()=>{ctx.strokeStyle=paper;ctx.lineWidth=b;for(let i=0;i<a;i++)center(()=>{ctx.rotate(i*PI/a);ctx.strokeText(text,0,0,m*.9)})});break
    case 'countertype':layerText(()=>{for(const k of [-1,1])center(()=>{ctx.translate(0,k*h*b/100);ctx.scale(1,-k);headline(a/100);write(0,0,k===1?coral:paper)})});break
    case 'tower':layerText(()=>{headline(b/100);letters.forEach((l,i)=>writeLetter(l,X+a*cos(i*PI),(i+.5)*h/letters.length,0))});break
    case 'stamp':layerText(()=>{ctx.rotate(-.14);headline(.64/a);for(let i=0;i<=a;i++)for(let j=-1;j<b;j++)write(w*(j+.5+(i%2)*.5)/b,h*(i+.5)/a,i%2?paper:lime,.9*w/b)});break
    case 'sunset':light('screen',b,()=>halo(w*a/100,h*.32,m*.75,['#fffccd','#ff6038','#710d6400']));break
    case 'caustic':map((r,g,c,l,x,y)=>{const t=b*pow(.5+.5*sin(x/a+cos(y/a)+sin((x+y)/a)),8);return[r+t*.38,g+t,c+t]});break
    case 'collar':light('screen',b,()=>halo(X,Y,m*a/100,['#0000','#0000','#6df9ff','#0000']));break
    case 'snoot':light('multiply',b,()=>shade(0,0,w*a/100,h,['#191533','#fff','#fff','#221214']));break
    case 'duplex':light('screen',b,()=>{halo(0,Y,m*a/100,['#e70a65','#0000']);halo(w,Y,m*a/100,['#0865ff','#0000'])});break
    case 'straylight':light('screen',b,()=>{for(let j=1;j<6;j++)halo(w*j/6,h*j/6,m*a/100/j,['#ffcb5b66','#ee663397','#0000'])});break
    case 'shardlight':light('multiply',b,()=>{fill('#453050');ctx.globalCompositeOperation='screen';ctx.fillStyle='#ffefa1';path([[0,h],[w*a/100,0],[w,0],[w*.44,h]]);ctx.fill()});break
    case 'pinlight':light('screen',b,()=>{for(let j=0;j<a;j++){const x=random()*w,y=random()*h,r=(.02+.12*random())*m;halo(x,y,r,['#fbde9040','#ffdc9577','#0000'])}});break
    case 'rim':{const p=pixels().data;map((r,g,c,l,x,y)=>{const k=max(0,l-lum(p,read(p,x+a,y+a)))*b/55;return[r+k,g+k*.46,c+k*.1]});break}
    case 'night':map((r,g,c,l)=>[r*a/100+l*l*b/63000,g*.69,c+b*(1-l/255)]);break
    case 'velvet':map((r,g,c,l)=>{const v=(l/255)**(a/100);return [r*.49+v*182,g*.57+v*b,c*.59+(1-v)*54]});break
    case 'mercury':map((r,g,c,l)=>{const v=125+116*cos(l*a/255);return[v+b*.2,v+b*.38,v+b]});break
    case 'haze':light('screen',b,()=>shade(0,h,0,-h*a/100,['#ffe7cf','#ffce9f99','#0000']));break
    case 'lumaedge':{const p=pixels().data;map((r,g,c,l,x,y)=>{const v=abs(l-lum(p,read(p,x+a,y-a)))*b/40;return[r*.46,g*.42+v,c*.58+v]});break}
    case 'flame':map((r,g,c,l)=>[l*1.55,l*l*a/36000,c*.22+max(0,l-150)*b/50]);break
    case 'ghost':light('screen',b,()=>{ctx.translate(w,0);ctx.scale(-1,1);image(a,0)});break
    case 'splitgrade':map((r,g,c,l)=>[r+b*(l/255-.35),g-a*.26,c+a*(.72-l/255)]);break
    case 'foil':map((r,g,c,l,x,y)=>{const t=l/90+(x-y)/a;return [r+b*sin(t),g+b*sin(t+2),c+b*sin(t+4)]});break
    case 'crest':light('screen',b,()=>shade(0,0,w*a/100,h,['#0000','#0000','#fffcdc','#0000','#0000']));break
    case 'pixelsun':light('screen',b,()=>{for(let j=0;j<a;j++){const t=j*tau/a;line(X,Y,X+m*cos(t),Y+m*sin(t),'#ffe0a969',m*.013)}});break

    case 'press':
      [15,75,0,45].forEach((angle,j)=>dots(a,(angle+b)*PI/180,['#00bada','#f01174','#ffe42a','#161421'][j],j,0,inkBase))
      break
    case 'rings':map((r,g,c,l,x,y)=>sin(hypot(x-X,y-Y)*tau/a)>(l-128+b)/128?[25,38,99]:[254,232,184]);break
    case 'glass':warp((x,y)=>[x+b*sin(tau*x/a)*cos(tau*y/a),y+b*cos(tau*x/a)*sin(tau*y/a)]);break
    case 'tiles':{
      const p=pixels().data
      grid(a,(x,y,l,_,i)=>{ctx.fillStyle=rgb(p,i);ctx.fillRect(x-a/2,y-a/2,a+.3,a+.3)
        ctx.fillStyle='rgba(255,255,255,'+b/100+')';ctx.fillRect(x-a/2,y-a/2,a,1.6)
        ctx.fillStyle='rgba(0,0,0,'+b/100+')';ctx.fillRect(x-a/2,y+a/2-1.5,a,1.5)})
      break}
    case 'ember':gradient([[25,18,70],[176,32,62],[255,125,29],[255,245,189]],a);grain(b);break
    case 'xerox':map((r,g,c,l)=>l+(random()-.5)*b>a?[248,241,218]:[29,24,30]);break
    case 'ceramic':{
      const p=pixels().data;fill('#fff4db')
      for(let y=-a;y<h+a;y+=a){
        let x=-random()*a
        while(x<w){const width=a*(.7+.7*random())
          ctx.fillStyle=rgb(p,read(p,x+width/2,y+a/2))
          ctx.beginPath();ctx.roundRect(x,y,width-b,a-b,min(4,(width-b)/2));ctx.fill()
          x+=width
        }
      }grain(17);break}
    case 'duo':gradient([[17,21,88],[125,75,177],[255,178,130],[255,245,222]],a);layer('soft-light',b/100,()=>image());break
    case 'risograph':mono(1.35);map((r,g,c,l,x,y)=>{const t=lum(inkBase,read(inkBase,x-a,y+a/2));return [l,t*.7+l*.3,255-t*.68+l*.58]});grain(b);break
    case 'block':warp((x,y)=>[x+sin((floor(x/a)+2)*7+floor(y/a)*13)*b,y+cos(floor(x/a)*4+floor(y/a)*11)*b]);break
    case 'dot':dots(a,PI/4,blue,-1,b/100);break
    case 'line':map((r,g,c,l,x,y)=>sin((x*cos(b*PI/180)+y*sin(b*PI/180))*tau/a)>(l-127)/128?[23,40,110]:[255,244,217]);break
    case 'bayer':{
      const seq=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
      map((r,g,c,l,x,y)=>l+b>(seq[floor(y/a)%4*4+floor(x/a)%4]+.5)*16?[250,247,233]:[24,45,149]);break}
    case 'floyd':{
      const cols=Math.ceil(w/a),rows=Math.ceil(h/a),err=new Float32Array(cols+2)
      const p=pixels().data
      for(let j=0;j<rows;j++){
        const next=new Float32Array(cols+2)
        for(let i=1;i<=cols;i++){
          const l=lum(p,read(p,(i-.5)*a,(j+.5)*a))+err[i],light=l>b
          const diff=l-(light?255:0)
          err[i+1]+=diff*7/16;next[i-1]+=diff*3/16;next[i]+=diff*5/16;next[i+1]+=diff/16
          ctx.fillStyle=light?paper:blue;ctx.fillRect((i-1)*a,j*a,a+.35,a+.35)
        }
        err.set(next)
      }break}
    case 'threshold':map((r,g,c,l,x,y)=>lum(inkBase,read(inkBase,floor(x/a)*a,floor(y/a)*a))>b?[250,243,216]:[14,45,139]);break
    case 'cyan':gradient([[8,11,39],[1,89,129],[68,176,180],[249,250,215]],a);grain(b);break
    case 'infra':map((r,g,c,l)=>{const t=max(0,g-r+b)*a/25;return [r+t,g-t*.6,c+t*.35]});break
    case 'solar':map((r,g,c)=>[r,g,c].map(n=>n>a?n+(255-2*n)*b/100:n));break
    case 'poster':map((r,g,c)=>[r,g,c].map(n=>round(clamp((n+b)/255)*(a-1))*255/(a-1)));break
    case 'bleach':map((r,g,c,l)=>[r,g,c].map(n=>(n+(l-n)*a/100-128)*b/100+128));break
    case 'bloom':layer('screen',b/100,()=>{blur(a);zoom(1.06)});break
    case 'mist':layer('source-over',b/100,()=>{blur(a);zoom(1.07)});layer('soft-light',.7,()=>fill('#ffeab8'));grain(22);break
    case 'silver':map((r,g,c,l)=>{const v=(l-125)*a/100+125+(random()-.5)*b;return [v,v,v+4]});break
    case 'leak':layer('screen',b/100,()=>shade(0,0,w*a/100,0,['#fff394','#fa5810','#cc184700']));grain(14);break
    case 'flash':map((r,g,c,l)=>{const k=pow(l/255,2)*a;return [r+k,g+k*.65,c+k*.28-b*(1-l/255)]});break
    case 'negative':map((r,g,c)=>[255-r+a,255-g,255-c+b]);break
    case 'weave':map((r,g,c,l,x,y)=>{const v=(sin(tau*x/a)+cos(tau*y/a)+sin((x+y)*PI/a))*.33*b;return [r+v,g+v,c+v]});break
    case 'news':dots(a,PI/9,black,-1);grain(b);layer('multiply',.58,()=>shade(0,0,w,h,['#f4ce96','#fff','#dea559']));break
    case 'ink':{
      const p=pixels().data
      map((r,g,c,l,x,y)=>{const delta=hypot(lum(p,read(p,x+a,y))-l,lum(p,read(p,x,y+a))-l)
        const v=clamp(delta/b);return [250-224*v,247-209*v,235-166*v]});break}
    case 'charcoal':{
      const p=pixels().data
      map((r,g,c,l,x,y)=>{const v=clamp(.35+(l-lum(p,read(p,x+a,y+a)))*b/1000+l/480+(random()-.5)*.22)
        return [245*v,238*v,214*v]});break}
    case 'rib':warp((x,y)=>[x+sin(x*tau/a)*b,y]);break
    case 'reed':warp((x,y)=>[x,y+sin(x*tau/a)*b]);break
    case 'split':split((x,y)=>[a,b]);break
    case 'lens':warp((x,y)=>{const t=hypot(x-X,y-Y)/(m*a/100),z=1-b/100*pow(max(0,1-t),2);return [X+(x-X)*z,Y+(y-Y)*z]});break
    case 'twist':warp((x,y)=>{const r=hypot(x-X,y-Y),t=atan2(y-Y,x-X)+b*PI/180*pow(clamp(1-r/(m*a/100)),2);return [X+r*cos(t),Y+r*sin(t)]});break
    case 'pool':warp((x,y)=>{const t=atan2(y-Y,x-X),d=sin(hypot(x-X,y-Y)*tau/a)*b;return [x+cos(t)*d,y+sin(t)*d]});break
    case 'prism':split((x,y)=>[(x-X)*a/100,(y-Y)*b/100]);break
    case 'signal':stripes(a,()=>{const k=(random()-.5)*b;image(k);image(k>0?k-w:k+w)});break
    case 'mirror':rect(w*a/100,0,w,h,()=>{ctx.translate(w*a/50,b);ctx.scale(-1,1);image();image(0,b>0?-h:h)});break
    case 'wave':warp((x,y)=>[x+b*sin(tau*y/a),y]);break
    case 'kaleido':warp((x,y)=>{const r=hypot(x-X,y-Y),t=abs(mod(atan2(y-Y,x-X),tau/a)-PI/a)+b*PI/180;return [X+r*cos(t),Y+r*sin(t)]});break
    case 'speed':for(let i=1;i<=16;i++)layer('source-over',b/100/(i+1),()=>zoom(1+i*a/1600));break
    case 'orbit':for(let j=1;j<=18;j++)layer('source-over',b/100/(j+1),()=>{ctx.translate(X,Y);ctx.rotate(j*a/1080);ctx.translate(-X,-Y);zoom(1.08)});break
    case 'focus':{
      const p=pixels().data
      blur(a);zoom(1+a/280);ctx.filter='none'
      map((r,g,c,l,x,y,i)=>{const k=clamp(2.1-abs(y/h-b/100)*6);return [r+(p[i]-r)*k,g+(p[i+1]-g)*k,c+(p[i+2]-c)*k]});break}
    case 'venetian':stripesX(a,(i,x,d)=>{ctx.translate(2*x+d,0);ctx.scale(-1,1);ctx.globalAlpha=b/100;image()});break
    case 'slit':stripesX(a,i=>{if(i%2){image(0,b);image(0,b-h)}});break
    case 'bands':stripes(a,i=>{if(i%2)mono(b/100);else zoom(1.12)});break
    case 'lenses':mono(1.18);for(let i=0;i<a;i++)circle(w*(i+.5)/a,Y+sin(i*4)*h*.13,m*b/100,()=>zoom(1.16));break
    case 'window':mono(1.1);rect(w*(100-a)/200,h*.09,w*a/100,h*.82,()=>zoom(b/100));break
    case 'torn':{
      mono(1.28)
      const line=[]
      for(let x=0;x<=w+5;x+=4)line.push([x,h*a/100+sin(x/42)*b*.55+random()*b])
      for(const k of [1,0])state(()=>{ctx.translate(0,-k*7);path([...line,[w,h+8],[0,h+8]]);ctx.clip();if(k)fill(paper);else zoom(1.15)})
      break}
    case 'fold':stripesX(a,(i,x,d)=>{zoom(1.12,(i%2?1:-1)*8);layer('source-over',b/100,()=>shade(x,0,d,0,i%2?['#000a','#fff0']:['#fffb','#1112']))});break
    case 'stack':fill(paper);for(let i=0;i<a;i++)state(()=>{ctx.translate(X,Y);ctx.rotate((i-(a-1)/2)*b*PI/180);ctx.translate(-X,-Y);ctx.shadowBlur=15*s;ctx.shadowColor='#10101066';ctx.fillStyle='#fff';ctx.fillRect(w*.17,h*.11,w*.66,h*.78);image(w*.19,h*.14,w*.62,h*.66)});break
    case 'check':for(let i=0;i<a;i++)for(let j=0;j<a;j++)if((i+j)%2)rect(i*w/a,j*h/a,w/a,h/a,()=>zoom(b/100));break
    case 'film':fill(black);for(let j=0;j<a;j++){
      const top=j*h/a
      rect(w*.085,top+4,w*.83,h/a-8,()=>zoom(1+j*b/100))
      ctx.fillStyle=paper;for(let y=top+6;y<top+h/a-6;y+=17)for(const x of [w*.024,w*.94])ctx.fillRect(x,y,w*.036,9)
    }break
    case 'orbitcut':for(let j=a;j>0;j--)circle(X,Y,j*m*.49/a,()=>{ctx.translate(X,Y);ctx.rotate((j%2?1:-1)*b*PI/180);ctx.translate(-X,-Y);image()});break
    case 'fan':for(let j=0;j<a;j++)clip(()=>{ctx.moveTo(X,Y);ctx.arc(X,Y,w+h,tau*j/a,tau*(j+1)/a)},()=>{ctx.translate(X,Y);ctx.rotate((j%2?1:-1)*b*PI/180);ctx.translate(-X,-Y);zoom(1.24)});break
    case 'pieces':fill(paper);for(let j=0;j<a;j++)for(let i=0;i<a;i++)state(()=>{const x=w*(i+.5)/a,y=h*(j+.5)/a;ctx.translate(x,y);ctx.rotate((random()-.5)*b/25);ctx.translate(-x,-y);rect(x-w*.47/a,y-h*.47/a,w*.94/a,h*.94/a,image)});break
    case 'pixels':{
      const p=pixels().data;fill(paper)
      for(let y=0;y<h;y+=a)for(let x=0;x<w;x+=a){
        ctx.fillStyle=rgb(p,read(p,x+a/2,y+a/2));ctx.globalAlpha=.65+random()*.35
        ctx.beginPath();ctx.roundRect(x,y,a-1,a-1,a*b/200);ctx.fill()
      }break}
    case 'echo':mono();for(let i=a;i>0;i--)layer('screen',.48,()=>image(i*b,0));break
    case 'reflect':{
      const edge=h*a/100
      rect(0,edge,w,h,()=>{ctx.translate(0,edge*2);ctx.scale(1,-1);image()})
      warp((x,y)=>[x+(y>edge?sin(y*.8)*b*random():0),y]);break}
    case 'spot':layer('multiply',b/100,()=>{const g=ctx.createRadialGradient(X,Y,m*.10,X,Y,m*a/100);g.addColorStop(0,'white');g.addColorStop(1,'#211534');fill(g)});break
    case 'shutters':layer('multiply',b/100,()=>{blur(6);ctx.translate(X,Y);ctx.rotate(-.38);ctx.fillStyle='#3c2d54';for(let i=-a;i<a;i++)ctx.fillRect(-w-h,i*(w+h)/a,w*2+h*2,(w+h)/a*.56)});break
    case 'aura':layer('screen',b/100,()=>{const g=ctx.createRadialGradient(X,Y,0,X,Y,w+h);g.addColorStop(0,'black');g.addColorStop(a*m/100/(w+h),'#ff6923');g.addColorStop((a+7)*m/100/(w+h),'#120800');g.addColorStop(1,'black');fill(g)});break
    case 'stage':{
      const border=a*m/640
      fill(black);ctx.shadowColor='#fff';ctx.shadowBlur=b*s
      image(border,border,w-2*border,h-2*border);break}
    case 'splitlight':layer('soft-light',b/100,()=>shade(0,0,w*a/100,h*(100-a)/100,['#1621f7','#47e4ff','#fe3605']));break
    case 'mask':zoom(a/100);cutType(paper,()=>{headline(b/100);write(X,Y,black)});break
    case 'stroke':mono();headline(a/100);ctx.lineWidth=b;ctx.strokeStyle='#ffff80';ctx.strokeText(text,X,Y,w*.9);break
    case 'repeat':layer('source-over',.64,()=>fill(black));headline(.79/a);for(let j=0;j<a;j++)write(X+sin(j*1.9)*b,(j+.5)*h/a,j===floor(a/2)?coral:paper);break
    case 'shadow':headline(.62);for(let j=a;j>=0;j--)write(X+(j-a/2)*cos(b*PI/180),Y+(j-a/2)*sin(b*PI/180),j?'#141630':'#ffff9c',w*.8);break
    case 'hollow':mono();headline(.55);ctx.lineWidth=1.5;ctx.strokeStyle='#ceff39';for(let j=-a;j<=a;j++)ctx.strokeText(text,X,Y+j*b,w*.88);break
    case 'typewave':{
      fill('#171622');headline(.58);write(X,Y,'#ff872c')
      warp((x,y)=>[x,y+sin(x*tau/a)*b]);layer('soft-light',.6,image);break}
    case 'offset':mono(1.3);headline(.59);layer('screen',.94,()=>{write(X-a,Y-b,'#ff142a');write(X+a,Y+b,'#00eeff')});break
    case 'ribbon':state(()=>{ctx.translate(X,Y);ctx.rotate(a*PI/180);ctx.fillStyle='#edff50';ctx.fillRect(-w-h,-b/2,2*(w+h),b);headline(.8*b/m);write(0,0,black,w*.78)});break
    case 'stencil':cutType(black,()=>{headline(.73);write(X,Y,'white')});ctx.fillStyle=black;for(let i=0;i<a;i++)ctx.fillRect((i+.5)*w/a,0,b,h);break
    case 'spray':{
      layer('source-over',.82,()=>fill(black));headline(.61);write(X,Y,'#bcff49')
      warp((x,y,l)=>[x+(random()-.5)*a*(l>100?.32:1),y+(random()-.5)*b]);break}
    case 'typemosaic':{
      layer('multiply',.5,()=>fill('#51164a'));headline(.63);write(X,Y,'#ffeb97')
      warp((x,y)=>[round(x/a)*a,round(y/b)*b]);break}
    case 'typefold':{
      fill(paper);headline(.76);write(X,Y,blue)
      warp((x,y)=>[x,y+abs(mod(x,a)-a/2)*b/50-b*a/200])
      layer('multiply',.28,()=>image());break}
    case 'typearc':{
      layer('multiply',.55,()=>fill('#202020'));const letters=Array.from(text)
      const radius=m*a/100, span=b*PI/180
      headline(min(.33,span*a/100/letters.length*.98))
      letters.forEach((v,j)=>state(()=>{const t=(j-(letters.length-1)*.5)*span/letters.length;ctx.translate(X,Y+m*.18);ctx.rotate(t);ctx.fillStyle=paper;ctx.fillText(v,0,-radius,radius*span/letters.length)}));break}
    case 'coil':{
      mono();headline(.52);ctx.strokeStyle='#ff5c23';ctx.lineWidth=1.4
      for(let j=0;j<a;j++)ctx.strokeText(text,X+b*sin(j*tau/a),Y+b*cos(j*tau/a),w*.78)
      break}
    case 'vlabel':headline(.68);ctx.translate(w*a/100,Y);ctx.rotate(-PI/2);ctx.fillStyle=paper;ctx.fillText(text,0,0,h*b/100);break
    case 'drape':{
      const open=clamp((cycle-.035)/.93), remain=1-open
      if(open===0)break
      if(photos.length)cover(photos[0],0,0,w,h)
      else mono(1.1)
      if(remain===0)break
      const panel=X*remain, folds=round(a), depth=b/100
      const slat=panel/folds
      for(const side of [-1,1]){
        const edge=side===-1?0:w
        const dir=-side
        for(let i=0;i<folds;i++){
          const bias=.5+.3*depth*open
          for(let j=0;j<2;j++){
            const start=edge+dir*(i+(j?bias:0))*slat
            const span=slat*(j?1-bias:bias)
            const sx=side===-1?(2*i+j)/(4*folds):1-(2*i+j+1)/(4*folds)
            const x=side===-1?start:start-span
            ctx.drawImage(source,sx*source.width,0,source.width/(4*folds),source.height,x,0,span+.25/s,h)
            const gradient=ctx.createLinearGradient(start,0,start+dir*span,0)
            const alpha=depth*sin(PI*open)
            gradient.addColorStop(0,'rgba(10,12,24,'+alpha*(j ? .04 : .82)+')')
            gradient.addColorStop(1,'rgba(10,12,24,'+alpha*(j ? .82 : .04)+')')
            ctx.fillStyle=gradient
            ctx.fillRect(x,0,span+.1/s,h)
          }
        }
      }
      break
    }
    case 'typeswell':{
      layer('source-over',.42,()=>fill('#082536'))
      const type=document.createElement('canvas')
      type.width=width;type.height=height
      const pen=type.getContext('2d',{willReadFrequently:true})
      pen.setTransform(s,0,0,s,0,0)
      pen.textAlign='center';pen.textBaseline='middle'
      pen.font='900 '+m*.36+'px "Arial Black",Arial,"Microsoft YaHei",sans-serif'
      const size=min(.36*m,.36*m*.87*w/max(1,pen.measureText(text).width))
      pen.font='900 '+size+'px "Arial Black",Arial,"Microsoft YaHei",sans-serif'
      const metric=pen.measureText(text)
      const y=Y+(metric.actualBoundingBoxAscent-metric.actualBoundingBoxDescent)/2
      pen.fillStyle='#1da9ba';pen.fillText(text,X,y+max(1,size*.07),w*.87)
      pen.fillStyle='#fff7dc';pen.fillText(text,X,y,w*.87)
      ctx.resetTransform()
      for(let x=0;x<width;x++){
        const shift=round(b*height/100*sin(tau*a*x/width-theta))
        ctx.drawImage(type,x,0,1,height,x,shift,1,height)
      }
      break
    }
    case 'blocksmear':{
      const pulse=(at,spread)=>abs(phase-at)<spread ? .5+.5*cos((phase-at)*PI/spread):0
      const strength=pulse(.28,.18)+pulse(.70,.13)*.74
      if(strength<.001)break
      const depth=phase<.5?1:-1
      for(let y=0;y<h;y+=a){
        const row=(random()-.4)*depth*b*strength
        for(let x=0;x<w;){
          const span=a*(1+floor(random()*6)), chance=random()
          const dx=row*(.8+random()),dy=(random()-.5)*strength*a*.42
          if(chance<strength*.6)rect(x,y,span+.2,a+.2,()=>{
            for(let j=1;j<=3;j++){
              ctx.globalAlpha=j===3 ? .88 : j*.18
              image(round(dx*j/3),round(dy*j/3))
            }
          })
          x+=span
        }
      }
      break
    }
    case 'ringroll':{
      const set=[source,...photos]
      const frames=set.length>1?set:Array(6).fill(source)
      fill('#16191c')
      const travel=min(w*.37-m*b/500,w*.465-m*b/200)
      const track=(h*.47-m*b*.0059)*a/58
      const order=frames.map((photo,i)=>{
        const t=theta+i*tau/frames.length
        return {photo,x:X+travel*sin(t),z:cos(t)}
      }).sort((p,q)=>p.z-q.z)
      for(const {photo,x,z} of order)state(()=>{
        const size=m*b/100*(.75+.25*z),y=Y+track*z
        const edge=max(.55,size*.021)
        ctx.shadowColor='#06060788';ctx.shadowBlur=size*.12*s;ctx.shadowOffsetY=size*.06*s
        ctx.fillStyle=paper
        ctx.fillRect(x-size*.5-edge,y-size*.56-edge,size+2*edge,size*1.12+2*edge)
        ctx.shadowColor='transparent'
        cover(photo,x-size*.5,y-size*.56,size,size*1.12)
        ctx.fillStyle='rgba(13,16,20,'+(.24*(1-z))+')'
        ctx.fillRect(x-size*.5-edge,y-size*.56-edge,size+2*edge,size*1.12+2*edge)
      })
      break
    }
    case 'orbittext':{
      const letters=Array.from((text+' · ').repeat(3)),r=m*a/100
      headline(min(.12,tau*r/letters.length/m))
      letters.forEach((c,j)=>state(()=>{ctx.translate(X,Y);ctx.rotate(j*tau/letters.length+theta*b);ctx.fillStyle=paper;ctx.fillText(c,0,-r)}));break}
    case 'kinetic':layer('multiply',.55,()=>fill(black));headline(.82/a)
      for(let i=0;i<a;i++)write(X+sin(theta+i*.82)*b,(i+.5)*h/a,i%2?paper:'#fff573',w*.76);break
    case 'swing':headline(.52);ctx.translate(X,Y);ctx.rotate(sin(theta)*a*PI/180);write(0,b*cos(theta),paper);break
    case 'traces':headline(.55);ctx.strokeStyle=paper;ctx.lineWidth=1.6
      for(let j=0;j<a;j++)ctx.strokeText(text,X,Y+b*sin(theta-.19*j),w*.92)
      write(X,Y+b*sin(theta),'#d8ff60');break
    case 'pulse':mono(1.3);headline((a+b*cycle)/100);write(X,Y,'#ff4018');break
    case 'curtain':headline(.65);write(X,Y,coral);stripesX(a,(j,x,d)=>rect(x,0,d*(.5+.5*sin(theta+j*b/10)),h,image));break
    case 'marquee':headline(b/100);layer('multiply',.5,()=>fill(black))
      for(let j=0;j<a;j++)for(let k=-1;k<=1;k++)write(X+(k+phase*(j%2?1:-1))*w,(j+.5)*h/a,paper,w*.95);break
    case 'shred':headline(.55);write(X,Y,'#efff40');warp((x,y)=>[mod(x+b*sin(theta+floor(y/h*a)*1.8),w),y]);break
    case 'spin':cutType(black,()=>{ctx.translate(X,Y);ctx.rotate(theta*b);headline(a/100);write(0,0,paper,m*.87)});break
    case 'typeon':headline(.60);write(X,Y,'#ecfd68');rect(0,0,w*(1-cycle),h,()=>zoom(a/100));ctx.fillStyle=paper;ctx.fillRect((1-cycle)*w-b/2,0,b,h);break
    case 'iris':mono();circle(X,Y,cycle*(hypot(X,Y)-a)+a,()=>zoom(b/100));break
    case 'tide':warp((x,y)=>[x+b*cos(y*tau/a+theta),y+b*sin(x*tau/a-theta)]);break
    case 'reel':stripesX(a,(i,x,d)=>{const offset=h*mod(phase+(i%2)*b/100,1);image(0,offset);image(0,offset-h)});break
    case 'gridbeat':for(let j=0;j<a;j++)for(let i=0;i<a;i++)rect(i*w/a,j*h/a,w/a,h/a,()=>{const k=(i+j*a)/a**2;zoom(1+b/100*pow((1+cos(theta-k*tau))*.5,6))});break
    case 'scan':mono();rect(0,(h+a)*cycle-a,w,a,()=>{zoom(b/100)});break
    case 'flicker':split(()=>[sin(theta)*a,cos(theta)*b]);break
    case 'accordion':stripes(a,(j,y,d)=>zoom(1+(b/200)*(1+sin(theta+j*1.4))));break
    case 'spiral':for(let j=a;j>0;j--)circle(X,Y,j*m*.49/a,()=>{ctx.translate(X,Y);ctx.rotate(sin(theta+j*.7)*b/57);ctx.translate(-X,-Y);image()});break
    case 'glint':layer('screen',b/100,()=>shade((w+a+h*.3)*phase-a,0,a,a*.3,['#0000','#ffffcf','#0000']));break
    case 'louvre':mono();stripes(a,(j,y,d)=>rect(0,y,w*(.5+.5*sin(theta+j*b/10)),d+.2,image));break
    default:throw Error('Unknown treatment: '+id)
  }
  ctx.restore()
}

function reveal(canvas, source, style, n, depth, phase) {
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  const {PI,cos,sin}=Math,tau=2*PI,u=.5-.5*cos(tau*phase)
  c.save()
  c.resetTransform()
  const copy=document.createElement('canvas')
  copy.width=w;copy.height=h
  copy.getContext('2d').drawImage(canvas,0,0)
  c.drawImage(source,0,0,w,h)
  const d=depth/100
  function patch(path,i,pan=0){
    c.save()
    c.beginPath();path();c.clip()
    const z=1+d*(1-u)
    c.drawImage(copy,(1-z)*w*(.5+pan),(1-z)*h*.5,z*w,z*h)
    c.restore()
  }
  const box=(x,y,l,r,i)=>patch(()=>c.rect(x,y,l,r),i,i%2?.25:-.25)
  const X=w/2,Y=h/2
  for(let i=0;i<n;i++){
    const t=i*tau/n,x=i*w/n,y=i*h/n
    const f=Math.min(1,Math.max(0,u*1.5-i*.5/n))
    switch(style){
      case 'blades':patch(()=>{c.moveTo(X,Y);c.arc(X,Y,w+h,t,t+tau*u/n)},i);break
      case 'raster':box(i%2?w*(1-u):0,y,w*u,h/n,i);break
      case 'columns':box(x,i%2?h*(1-u):0,w/n,h*u,i);break
      case 'scanlines':box(0,y,w,h*f/n,i);break
      case 'keys':box(x,0,w/n,h*f,i);break
      case 'barn':box(x+w/n*(1-u)/2,0,w*u/n,h,i);break
      case 'strata':box(X*(1-f),y,w*f,h/n,i);break
      case 'stairswipe':box(0,y,w*f,h/n,i);break
      case 'discs':for(let j=0;j<n;j++)patch(()=>c.arc(x+X/n,(j+.5)*h/n,Math.hypot(X,Y)*u/n,0,tau),i);break
      case 'matrix':for(let j=0;j<n;j++)box(x,(j+(1-f)/2)*h/n,w/n,h*f/n,j);break
      case 'circuits':patch(()=>{const r=Math.hypot(X,Y)/n;c.arc(X,Y,(i+u)*r,0,tau);c.arc(X,Y,i*r,tau,0,true)},i);break
      case 'fins':patch(()=>{c.moveTo(X,Y);c.arc(X,Y,w+h,t,t+tau*f/n)},i,i%2?-.25:.25);break
      case 'teeth':patch(()=>{c.moveTo(x,0);c.lineTo(x+w/n,0);c.lineTo(x+w/n,h*u*u);c.lineTo(x+X/n,h*Math.sqrt(u));c.lineTo(x,h*u*u)},i);break
      case 'rhombus':for(let j=0;j<n;j++)patch(()=>{const a=x+X/n,b=h*(j+.5)/n;c.moveTo(a,b-h*u/n);c.lineTo(a+w*u/n,b);c.lineTo(a,b+h*u/n);c.lineTo(a-w*u/n,b)},i);break
      case 'foldout':box(x,Y*(1-f),w/n,h*f,i);break
      case 'checks':for(let j=0;j<n;j++){const k=(i+j)%2?u*u:Math.sqrt(u);box(x+(1-k)*X/n,(j+(1-k)/2)*h/n,k*w/n,k*h/n,j)}break
      case 'foldin':box(x,h*(1-f),w/n,h*f,i);break
      case 'curtainwall':box(x,0,w*f/n,h,i);break
      case 'saw':patch(()=>{c.moveTo(0,y);c.lineTo(w*u*u,y);c.lineTo(w*Math.sqrt(u),y+Y/n);c.lineTo(w*u*u,y+h/n);c.lineTo(0,y+h/n)},i);break
      case 'shades':box(0,y+(1-u)*Y/n,w,h*u/n,i);break
    }
  }
  c.restore()
}
