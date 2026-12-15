// All coordinates use a 640-unit long edge. Each render starts from the source.
export function render(canvas, source, id, a, b, text = 'FORMA', phase = 0) {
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
  switch(id){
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
