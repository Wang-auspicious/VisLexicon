import { drawStudio } from './solar-studio.js'

export const duration = 1355 / 24
export const chapters = [
  [2.36, 'Archive'], [5.55, 'Explore'], [10.6, 'Featured work'], [15.81, 'Collections'],
  [19.12, 'Make it yours'], [23.41, 'The studio'], [29.7, 'Remix'],
  [33.52, 'Layers'], [38.98, 'Sun study'], [41.9, 'Orientation'],
  [45.97, 'Share'], [49.55, 'Saved work'], [54.95, 'taste-mode'],
]
const ink='#112528', paper='#f9fcfc', mist='#e2f5f5', teal='#066e75'
const rose='#b75745', purple='#8461a9', blue='#436da6', green='#5e7442'
const white='#fff', subtle='#526568'
const serif='"Times New Roman", serif', sans='Arial, sans-serif'
const tau=Math.PI*2
const mix=(a,b,k)=>a+(b-a)*k
const clamp=n=>Math.min(1,Math.max(n,0))
function ease(k) { return k*k*(3-2*k) }

export function galleryCamera(ctx, works, art) {
  const hits = []
  // Render the plan once for the preview thumbnails. The full stage uses the
  // live scene and its own camera, even when the visitor plays it backwards.
  let poster
  function studioPreview() {
    if (!poster) {
      poster=document.createElement('canvas')
      poster.width=1152; poster.height=648
      const c=poster.getContext('2d')
      c.scale(.6,.6)
      drawStudio(c,{time:0,sun:0,rotation:0,spread:0})
    }
    return poster
  }
  const work=i=>works[(i+works.length)%works.length]
  function layer(x,y,s,alpha,fn,angle=0) {
    if(s<=0 || alpha<=0) return
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(s,s)
    if(angle) ctx.rotate(angle)
    ctx.globalAlpha*=clamp(alpha)
    fn()
    ctx.restore()
  }
  function rect(x,y,w,h,r,col) {
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    if(col) {ctx.fillStyle=col;ctx.fill()}
  }
  function tile(pic,x,y,w,h,r=18,shadow=0) {
    ctx.save()
    if(shadow) {
      ctx.shadowBlur=shadow
      ctx.shadowOffsetY=shadow*.22
      ctx.shadowColor='rgba(22,57,60,.19)'
    }
    rect(x,y,w,h,r,white)
    ctx.shadowColor='transparent'
    ctx.clip()
    if(typeof pic==='function') {
      ctx.translate(x,y);ctx.scale(w/1920,h/1080)
      pic()
    } else {
      const k=Math.max(w/pic.width,h/pic.height)
      ctx.drawImage(pic,x+(w-pic.width*k)/2,y+(h-pic.height*k)/2,pic.width*k,pic.height*k)
    }
    ctx.restore()
  }
  function type(str,x,y,size,face=sans,color=ink,style='',align='left',spacing=-.028) {
    ctx.fillStyle=color;ctx.font=style+' '+size+'px '+face
    ctx.textBaseline='middle';ctx.textAlign=align
    ctx.letterSpacing=size*spacing+'px'
    ctx.fillText(str,x,y)
    return ctx.measureText(str).width
  }
  function title(str,x,y,size,style='',color=ink) {
    return type(str,x,y,size,serif,color,style,'center',-.046)
  }
  function button(str,x,y,w,h,color=ink,fg=white,size=h*.49) {
    rect(x,y,w,h,h*.31,color)
    type(str,x+w/2,y+h*.53,size,sans,fg,'','center')
  }
  function dot(x,y,r,col) {
    ctx.fillStyle=col
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function mark(x,y,s) {
    for(let i=0;i<3;i++)rect(x,y+s*i*.24,s*(.9-i*.21),s*.135,s*.066,ink)
    dot(x+s*.8,y+s*.54,s*.11,teal)
  }
  function texture(x,y,w,h,i) {
    tile(art[i%3],x,y,w,h,21)
    rect(x,y,w,h,21,'rgba(246,252,252,.48)')
  }
  function trail(points,t) {
    let [,x,y]=points[0]
    for(let i=1;i<points.length;i++) {
      const [at,u,v]=points[i],start=points[i-1][0]
      const p=ease(clamp((t-start)/(at-start)))
      x=mix(x,u,p); y=mix(y,v,p)-Math.sin(p*Math.PI)*Math.min(42,Math.abs(u-x)*.12)
      if (p<1) break
    }
    return [x,y]
  }

  return (t, input={})=>{
    hits.length=0
    const {offset=0, vertical=0, pointer=null, drift=0, mobile=false, selected=0, live=false}=input
    const step=(a,b)=>ease(clamp((t-a)/(b-a)))
    const pop=(a,b)=>1-(1-clamp((t-a)/(b-a)))**4
    const show=(a,b,c,d)=>step(a,b)*(1-step(c,d))
    const hit=(x,y,w,h,action,index)=> {
      hits.push({x,y,w,h,action,index})
      return pointer && pointer.x>=x && pointer.x<x+w && pointer.y>=y && pointer.y<y+h
    }
    function cursor(path,click=0,name='June',color=purple,angle=0,side=1,size=1) {
      if(live && pointer && t>=23 && t<43) return
      const [x,y]=trail(path,t)
      const dt=t-click
      layer(x,y,size,1,()=>{
        if(click>0 && dt>=0 && dt<.39) {
          ctx.beginPath()
          ctx.arc(0,0,6+Math.sqrt(dt)*105,0,tau)
          ctx.lineWidth=5
          ctx.strokeStyle='rgba(204,112,96,'+(.85-dt*2.1)+')'
          ctx.stroke()
        }
        layer(0,0,1-.28*Math.exp(-((dt/.07)**2)),1,()=>{
          ctx.beginPath()
          ctx.moveTo(0,0);ctx.lineTo(11,39);ctx.lineTo(18,23);ctx.lineTo(35,19);ctx.closePath()
          ctx.lineJoin='round';ctx.lineWidth=3
          ctx.strokeStyle=white;ctx.stroke();ctx.fillStyle=color;ctx.fill()
        },angle)
        const w=42+name.length*16
        button(name,side===1?19:-w-11,37,w,51,color,white,27)
      })
    }
    function tabs(team) {
      type('Library',0,0,56,serif)
      type('My picks',0,69,27)
      type('Everyone',147,69,27)
      rect(146*(1-team),94,105,4,2,ink)
    }
    const scene=(time=t,rotation=0,sun=0,spread=0)=>drawStudio(ctx,{time,rotation,sun,spread})
    if(!live) rect(0,0,1920,1080,0,paper)
    if(t<4.45) {
      const spring=p=>1-Math.exp(-6*p)*Math.cos(8*p)
      const open=step(2.63,3.83), away=step(3.32,4.23)
      const hovering=live && hit(368,76,1184,931,'open')
      const breath=live ? drift*2.2 : t*1.7
      const tilt=Math.sin(breath)*.04+offset*.1
      const size=(mobile?2.02:1.07)*(1-open*.23)
      const dx=960+offset*17, dy=(mobile?540:563)+Math.sin(breath)*12+vertical*15
      const lift=input.lift??(hovering?1:0)
      const flap=Math.cos(.61+lift*.38+open*.75+Math.sin(breath)*.079)
      const text=pop(.7,1.69)*(1-step(2.97,3.5))
      layer(960,540,1,text,()=>{
        if(mobile){
          title('Design in motion.',0,997-80*text,159)
        }else{
          title('Design',-601-105*(1-text),0,118)
          title('in motion.',615+105*(1-text),0,115,'italic')
        }
      })
      const start=pop(0,.86)
      layer(dx,dy+110*(1-start),size*(.78+.22*start),1-away,()=>{
        ctx.transform(1,tilt*.18,-tilt*.31,1,0,0)
        // The pocket hinges about its bottom. Prints rise independently
        // behind the front face, following the same path in reverse on scroll.
        const shadow=ctx.createRadialGradient(0,0,0,0,0,348)
        shadow.addColorStop(0,'rgba(10,96,97,.22)')
        shadow.addColorStop(1,'rgba(10,96,97,0)')
        ctx.save();ctx.translate(0,305);ctx.scale(1,.125)
        rect(-354,-354,708,708,0,shadow)
        ctx.restore()
        const folder=art[3]
        ctx.save()
        ctx.shadowColor='rgba(14,73,75,.21)';ctx.shadowOffsetY=23;ctx.shadowBlur=40
        ctx.drawImage(folder,-323,-209,646,463)
        ctx.restore()
        const prints=[
          [art[2],-125,-.24,342,402],
          [work(12).image,105,.25,343,389],
          [art[4],3,.027,299,352],
        ]
        for(const [i,[pic,cx,angle,w,h]] of prints.entries()) {
          const fan=spring(clamp((t-.22-i*.144)/1.48))
          const depth=i===2?1.12:1
          const shift=Math.sin(breath+i*2.08)*15
          const x=(cx+offset*(22+11*i))*(fan+.49*lift+open*2)
          const y=22-(105+shift+lift*(i===2?147:81))*fan*depth-open*272+vertical*23
          layer(x,y,1,1-step(3.22+i*.08,3.85+i*.07),()=>{
            ctx.shadowColor='rgba(4,37,40,.21)'
            ctx.shadowOffsetY=4;ctx.shadowBlur=17
            rect(-w/2,-h/2,w,h,13,white)
            ctx.shadowColor='transparent'
            tile(pic,-w/2+10,-h/2+10,w-20,h-35,6)
          },angle*fan*(1+lift*.66+open)+tilt*(1+i*.25)+shift*.0034)
        }
        ctx.save()
        ctx.translate(0,252)
        ctx.transform(1+.053*(1-flap),0,-tilt*.24,Math.max(.06,flap),0,0)
        ctx.shadowColor='rgba(12,90,97,.18)';ctx.shadowBlur=14
        ctx.drawImage(folder,-329,-464,658,468)
        ctx.shadowColor='transparent'
        type('taste-mode',-242,-93,64,serif,'#125357','bold','left',-.065)
        mark(189,-114,60)
        const sheen=ctx.createLinearGradient(-310,-188,310,-192)
        const spec=.5+.36*Math.sin(breath+offset)
        sheen.addColorStop(0,'rgba(255,255,255,0)')
        sheen.addColorStop(spec,'rgba(255,255,255,.22)')
        sheen.addColorStop(1,'rgba(255,255,255,0)')
        rect(-300,-359,600,316,32,sheen)
        ctx.restore()
      },tilt*.48)
    }
    if(t>3.32 && t<8.18) {
      const zoom=step(7.03,8.04)
      const intro=step(4.22,4.84)
      const depth=Math.min(t,7.03)
      const count=15
      const phase=drift+offset*.12
      const cards=[]
      const targetTurn=step(6.83,7.53)
      for(let j=0;j<count;j++){
        if(mobile&&j%2===0)continue
        const i=(j+4)%count
        const theta=(j-11)*tau/count+Math.PI*.5+(depth-7.03)*1.92+phase*(1-targetTurn)
        const z=Math.sin(theta)
        const arrival=pop(3.43+i*.072,4.79+i*.072)
        const radius=mobile?683:746
        const dx=Math.cos(theta)*radius
        const target=j===11?0:Math.sin((j-11)*tau/count)*-630
        const y=540+z*(mobile?840:339)-dx*.145+(1-arrival)*285+vertical*(z*43+27)
        const x=960+dx+offset*(45+45*z)
        const w=(mobile?448:298)+z*51
        const primary=j===11
        cards.push({j,z,arrival,x:mix(mix(960,x,arrival),960+target,zoom),
          y:mix(mix(810,y,arrival),primary?459:448,zoom),w:mix(w*(.56+.44*arrival),primary?1070:560,zoom),
          alpha:primary?1:1-step(7.4,7.99),theta})
      }
      const textScale=(mobile?1.36:live?1.04:1)+.014*Math.sin(drift*2)
      layer(960+offset*14,540+vertical*13+54*(1-intro),textScale,intro*(1-step(6.89,7.39)),()=>{
        title('Explore',0,0,174)
      })
      cards.sort((a,b)=>a.z-b.z)
      for (const card of cards) {
        const {x,y,w,arrival,alpha,j}=card
        if(x>2280||x< -360||arrival<.01) continue
        const index=(j-11+count)%count
        const hover=live&&hit(x-w/2,y-w*.27,w,w*.54,'feature',index)
        const k=hover?1.13:1
        const photo=work(index+(live?selected:0))
        layer(x,y,k,alpha*arrival*(1-step(7.81,8.15)),()=>{
          tile(photo.image,-w/2,-w*.266,w,w*.532,15,hover?43:19)
          if(hover)button(photo.name,-w*.41,w*.18,w*.82,42,ink,white,22)
        },(1-arrival)*-.19)
      }
    }
    if(t>7.64 && t<17.49) {
      const swipe=step(9.37,9.99)
      const scroll=pop(12.54,13.69)
      const shift=-836*scroll-step(16.24,17.46)*2040
      const zoom=1+.085*step(9.47,10.67)+.08*step(11.7,12.72)
      const alpha=step(7.67,8.09)
      layer(960,490+shift,zoom,alpha,()=>{
        layer(-538,-430,1,step(7.88,8.29),()=>tabs(0))
        for(const i of (swipe<.5?[-1,2,1,0]:[-1,2,0,1])) {
          const d=i-swipe, focus=clamp(1-Math.abs(d))
          const w=mix(551,1070,focus), h=w*.524
          const x=d*620
          if(Math.abs(d)>1.6)continue
          const picture=work(i+selected)
          layer(x,-32,1,Math.min(1,1.6-Math.abs(d)),()=>tile(picture.image,-w/2,-h/2,w,h,20,focus*37),d*-.022)
        }
        const idx=selected+Math.round(swipe)
        dot(-519,300,20,swipe>.5?rose:green)
        const n=type(work(idx).name,-484,302,34,serif)
        type(work(idx+1).name,-446+n,302,34,serif,subtle)
        button('‹',357,275,45,46,mist,ink,33);button('›',410,275,45,46,mist,ink,33)
        button('Open',467,275,69,46,ink,white,20)
        const filtered=step(14.75,15.54)
        const open=show(14.01,14.19,14.8,15.09)
        layer(0,407,1,1,()=>{
          rect(-817,0,1634,2480,56,mist)
          title('I’m in the mood for',0,101,38)
          title(filtered>.5?'motion design  ˅':'anything  ˅',0,148,37,'',filtered>.5?teal:rose)
          const labels=['Design tools','Creative studios','Personal sites','Interactive work','Type studies','Interfaces','Motion design']
          for(let j=0;j<12;j++){
            const k=filtered, idx=j+3+Math.round(k)*6
            const w=mix(j%3===0?614:390,327,k)
            const left=(j%3===0?-513:j%3===1?117:518)
            const x=mix(left,(j%3-1)*331-155,k)
            const y=225+Math.floor(j/3)*413
            if(!k&&j%3===2)continue
            layer(x,y+Math.sin(k*Math.PI)*(j%2?81:-81),1,1,()=>{
              rect(0,0,w,389,20,white)
              type(labels[(j+Math.round(k)*4)%7],23,41,23)
              type(work(idx).name,23,79,19,sans,subtle)
              dot(33,129,10,[rose,purple,teal][j%3])
              type('Selected work',53,130,16)
              tile(work(idx).image,12,163,w-24,214,11)
            })
          }
          layer(-124,165,.9+.1*open,open,()=>{
            ctx.shadowColor='rgba(0,20,24,.12)';ctx.shadowBlur=30
            rect(0,0,285,224,15,white);ctx.shadowBlur=0
            ;['motion design','creative tools','personal sites','anything'].forEach((s,i)=>type(s,24,32+i*52,29,serif))
          })
        })
      })
      if(t<12.9)cursor([[8.41,2050,850],[9.3,1393,799],[9.48,1393,799],[10.55,1142,678],[11.32,874,615],[12.54,659,619],[12.98,466,-98]],9.32)
      if(t>13.04&&t<16.55)cursor([[13.08,1500,-100],[13.96,1010,307],[14.17,1027,337],[14.78,964,365],[15.94,1518,248],[16.5,1951,622]],t<14.59?14.07:14.78)
      if(live&&t<12.65) {
        hit(350,124,1220,744,'next')
        for(const [x,w,action] of [[355,48,'left'],[408,48,'right'],[464,76,'source']]) {
          hit(960+x*zoom,490+shift+270*zoom,w*zoom,57*zoom,action,selected+Math.round(swipe))
        }
      }
      if(live&&t>=12.95)hit(330,110,1270,931,'next')
    }
    if(t>17.02 && t<20.78) {
      const tap=step(18.8,18.97)
      layer(960,540+665*(1-pop(17.02,17.66))-760*step(20.19,20.76),1,1,()=>{
        const size=mobile?75:100
        const n=type('Find inspiration and ',-size*7.11,0,size,serif,ink,'','left',-.046)
        type('make it yours',-size*7.11+n,0,size,serif,ink,tap>.4?'italic':'','left',-.046)
        const burst=pop(18.81,19.56)
        for(let j=0;j<18;j++) {
          const a=tau*j/18, radius=burst*(1+.16*Math.sin(33*j))
          layer(367+Math.cos(a)*416*radius,Math.sin(a)*193*radius,1,show(18.78,18.95,19.11,20.21),()=>{
            ctx.strokeStyle=purple;ctx.lineWidth=4
            ctx.strokeRect(-12,-12,23,23+Math.sin(j)*15)
          },a*2+burst)
        }
      })
      cursor([[17.7,2020,1150],[18.81,1434,571],[19.65,1512,842],[20.39,1676,1110]],18.82)
      if(live) hit(185,400,1550,272,'next')
    }

    const rotation=.22*step(32.38,33.51)+.18*step(34.39,35.41)+.29*step(35.32,38.77)+.25*step(39.04,40.98)
    const sun=step(34.37,37.94)
    const focus=step(21.55,22.15)
    const libraryScroll=step(22.33,23.18)*515
    const open=pop(24.05,24.85)
    const reset=pop(46.97,47.91)
    const save=pop(48.32,49.11)

    function library() {
      const y=libraryScroll*(1-reset)
      const q=1+2.6*(1-focus)+.35*step(47.89,48.51)
      layer(mix(554,212,focus),mix(437,95,focus)-y,q,1,()=>{
        tabs(step(21.03,21.24))
        button('⌕   Search                          /',1160,-25,392,47,mist,subtle,22)
        type('Filters  ˅     ···',1366,71,25)
        for (let i=0;i<4;i++) {
          const x=(i+save)*395
          if(x>1620) continue
          texture(x,139,361,208,i)
          tile(work(i+7).image,x+25,170,311,171,8,10)
          type(work(i+7).name,x,383,24)
        }
        if(save>0)layer(0,140,save,save,()=>{
          tile(()=>scene(42,.89,1),0,0,361,207,17,14)
          type('Sunlight study',0,245,25)
        })
        type('Picked for you',0,540,33)
        type('Interactive    ···',1339,540,24)
        texture(0,593,1160,603,1)
        tile(studioPreview(),94,673,973,522,18,27)
        type('Office plan',0,1243,35,serif)
        type('Mira  /  Visual studies',0,1286,22,sans,subtle)
        for(let i=0;i<2;i++){
          texture(1191,593+i*349,361,236,i)
          tile(work(i+12).image,1214,634+i*349,315,189,8,17)
          type(work(i+12).name,1191,861+i*349,25)
        }
        for(let i=0;i<4;i++) tile(work(i+3).image,395*i,1360,371,235,15)
      })
      if(live)hit(206,137,1612,909,'next')
    }

    if ((t>20.22&&t<25.33)||(t>46.94&&t<50.64)) {
      layer(-2142*step(49.87,50.64),1115*(1-pop(20.22,20.9)),1,1,library)
      if(t<24.2) cursor([[20.23,1213,1541],[21.04,784,702],[21.36,878,755],[22.16,670,272],[22.94,1035,414],[24.04,1006,641]],t<23.5?21.07:24.03)
      else if(t>47.1) cursor([[47.17,2021,882],[48.28,467,411],[49.27,644,777],[50.14,1447,1075]],48.27)
    }
    function header(night=false) {
      rect(18,15,1884,67,18,night?'#fcfdfb':'rgba(255,255,255,.94)')
      mark(39,36,40)
      type('Office Plan',98,51,26,sans,ink,'bold')
      type('As built   ˅',327,51,24)
      ;['Framing','Power','Air','Water','Data','Wi-Fi','Walls'].forEach((s,i)=>{
        const x=[501,650,772,859,975,1076,1183][i]
        dot(x,50,6,[rose,green,teal,blue,purple,blue,ink][i])
        type(s,x+14,51,21)
      })
      button('3D    Plan    Wall    Walk',1448,26,319,45,'#e8efef',ink,21)
      if(t>34.16&&night) button('•  Sun study',1194,27,189,42,'#ffd4ad',ink,23)
      button('▶',1825,24,53,49)
    }
    const retreat=step(25.64,26.93)
    const zoomIn=step(31.08,31.92)
    if(t>=24.05&&t<31.92) {
      const z=step(24.44,25.08)*(1-step(25.66,26.51))
      rect(0,0,1920,1080,0,'rgba(15,36,37,'+.16*open*(1-retreat)+')')
      const x=mix(203,52,open)-z*638-retreat*1728
      const w=mix(1148,1818,open)+z*628
      const h=w*.49
      layer(x,540-h/2,1,1-step(26.32,27.1),()=>{
        tile(whitePanel,0,0,w,h,26,49)
        tile(studioPreview(),18,17,w*.726,h-34,17)
        layer(w*.742,0,w/1850,step(24.08,24.45),()=>{
          dot(59,66,24,'#bb8c36')
          type('Mira Lane',105,55,26);type('Edited today',105,93,20,sans,subtle)
          type('Office Plan',36,167,52,serif)
          button('Try it live',36,219,235,61)
          button('♡  305',282,219,110,61,mist,ink,25)
          type('More from Mira',36,351,24)
          for(let i=0;i<4;i++) {
            const left=36+(i%2)*208,top=392+Math.floor(i/2)*206
            tile(work(i+10).image,left,top,191,121,8)
            type(work(i+10).name,left,top+149,20)
          }
        })
      })
      if(t<26.67)cursor([[24,938,585],[24.82,1660,350],[25.48,1416,304],[26.62,993,352]],25.48)
      if(t>=26.14) {
        const sizing=pop(26.14,27.53)
        const dx=mix(1920,849,sizing)*(1-zoomIn)
        const dy=mix(181,278,sizing)*(1-zoomIn)
        const w=mix(1377,1040,sizing)+880*zoomIn
        layer(dx,dy,w/1920,1,()=>{
          tile(studioPreview(),0,0,1920,1080,18,45)
          header()
        },(1-sizing)*.067)
        layer(0,0,1,show(26.2,26.93,30.98,31.42),()=>{
          rect(0,0,1920,76,0,white)
          type('Office Plan  /  Study',34,40,34)
          type('Chat     Share',1644,40,34)
          const submit=pop(29.78,30.43)
          const qy=460-submit*205
          tile(whitePanel,41,qy,739,242,25,26)
          const chars=Math.floor(clamp((t-27.48)/1.86)*63)
          const phrase='Show me where sunlight falls so I can plan the studio layout.'
          const txt=phrase.slice(0,chars)
          type(txt.slice(0,29),82,qy+65,40)
          type(txt.slice(29)+(submit?'':'|'),82,qy+116,40)
          type('+',86,qy+193,48)
          button('↑',690,qy+160,54,54,rose)
          if(submit) {
            type('Studying the light…',81,qy+326,34,serif)
            button('Reply to the study',42,805,732,187,white,subtle,36)
          }
          button('✓   You’re viewing your copy.',1311,961,563,70,white,ink,29)
        })
        cursor([[27.32,1510,864],[28.6,501,841],[29.75,723,656],[30.77,925,922],[31.89,114,621]],29.77)
      }
      if(live)hit(0,0,1920,1080,'next')
    }
    function whitePanel(){rect(0,0,1920,1080,0,white)}

    if(t>=31.92 && t<47.65) {
      const close=step(42.69,43.13)*(1-step(43.88,44.32))
      const actualSun=input.sun??sun
      const actualRotation=rotation+(input.spin||0)
      const spread=input.spread??Math.sin(step(32.24,33.49)*Math.PI)*.55
      layer(960+(-4094*close)-312*reset,540+(2465*close)-136*reset,(1+4.07*close)*(1-.786*reset),1-step(47.23,47.65),()=>{
        ctx.translate(-960,-540)
        const share=step(42.42,42.92)
        const top=share*84
        if(share>0) {
          rect(0,0,1920,84,0,white)
          type('Office plan  /  Sun study',41,42,31)
          type('Chat',1569,42,31)
          button('↗  Share',1711,12,165,58,mist,teal,30)
        }
        layer(0,top,1,1,()=>{
          ctx.scale(1,(1080-top)/1080)
          const points=scene(t,actualRotation,actualSun,spread)
          header(true)
          const panel=pop(34.03,34.66)
          const floorY=113+panel*243
          rect(24,floorY,103,270,23,white)
          type('FLOOR',37,floorY+33,18,sans,subtle)
          for(let i=0;i<3;i++){
            const active=(t<32.31?0:1)===i
            button(String(3-i),42,floorY+57+i*66,65,61,active?ink:paper,active?white:ink,33)
          }
          if(panel)layer(25,106,1,panel,()=>{
            rect(0,0,370,233,22,white)
            type('TIME',24,33,21);type(Math.round(7+12*actualSun)+':00',268,33,23)
            rect(22,61,324,5,2,mist);dot(23+actualSun*321,63,11,'#eb9e44')
            type('SUNLIGHT',24,111,20)
            const g=ctx.createLinearGradient(28,0,341,0)
            ;['#3566aa','#6fc8c6','#fdd076','#ec6848'].forEach((s,i)=>g.addColorStop(i/3,s))
            rect(23,129,322,14,7,g)
            type('FACING',24,174,20);type(Math.round(123+65*actualRotation)+'°',269,174,24)
            rect(23,197,322,5,2,mist);dot(31+clamp(.22+actualRotation*.47)*300,199,10,ink)
          })
          const tags=show(32.96,33.56,34.04,34.44)
          function tag(label, point, dx, dy, width=180, col=ink, fg=white) {
            const [x,y]=point
            ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+dx,y+dy)
            ctx.strokeStyle=col; ctx.lineWidth=2; ctx.stroke()
            dot(x,y,5,col)
            button(label,x+dx-width/2,y+dy-26,width,53,col,fg,26)
          }
          layer(0,0,1,tags,()=>{
            tag('Elevators',points.elevators,-15,-105)
            tag('Kitchen',points.kitchenette,90,-96)
            tag('Open studio',points.openPlan,90,87)
            tag('Offices',points.offices,-118,-98)
          })
          layer(0,0,1,show(41.11,41.86,42.9,43.4)+show(44,44.41,46.82,47.21),()=>{
            tag('Afternoon light',points.needsLessHeat,119,-183,226,'#ffdac1',ink)
            tag('Morning shade',points.needsMoreHeat,-177,175,224,'#d4eafa',ink)
          })
        })
        const note=(x,y,name,txt,color,a)=>layer(x,y,.89+.11*a,a,()=>{
          rect(0,0,477,160,28,white)
          dot(49,45,24,color);type(name,89,48,29);type('now',359,48,23,sans,subtle)
          type(txt,33,109,28)
        })
        note(1416,172,'Marta', 'That corner gets the sun!',rose,pop(44.11,44.79))
        note(132,852,'Khalil','Saving this for the studio.',blue,pop(44.96,45.63))
        if(t>45.3)button('✓   Added to your collection',1348,953,531,86,white,ink,30)
      })
      if(t<42.82)cursor([[31.91,128,611],[32.32,87,272],[33.04,170,512],[34.47,209,746],[37.89,166,736],[38.61,157,309],[39.47,244,303],[40.95,289,304],[42.21,1461,620],[42.78,1980,372]],32.32)
      else cursor([[42.83,2023,899],[43.74,1424,527],[44.52,1795,541],[45.62,1729,837],[47.33,2012,899]],43.74)
      if(live)hit(0,0,1920,1080,'rotate')
    }
    if(t>50.22&&t<53.26) {
      const leave=step(52.44,53.1)
      const phrase=['Make','room','for','new','ideas']
      let x=503
      for(const [i,s] of phrase.entries()){
        const k=pop(50.24+.1*i,50.98+.1*i)
        layer(x-1704*leave,540+(1-k)*66,1,k*(1-leave),()=>type(s,0,0,95,serif))
        x+=[244,231,137,185,0][i]
      }
    }
    if(t>52.85){
      const appear=pop(53.14,53.78)
      layer(960,540,1,1,()=>{
        mark(-271*appear,-32*(.15+.85*appear),93*(.15+.85*appear))
        layer(0,0,1,step(53.46,54.02),()=>type('taste-mode',-167,2,96,serif,ink,'bold'))
      })
      if(live)hit(0,0,1920,1080,'library')
    }
    return hits
  }
}
