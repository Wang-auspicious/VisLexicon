// These layouts share a 960 × 540 pt stage. Keep object keys stable across states.
export function advance(key,t,en,paint){
 const {rect,add,txt,poly,dot,edge,photo,inkOn,bg,accent,pale,ink,paper,dark}=paint
 const pick=(...values)=>values[t], each=(n,fn)=>{for(let i=0;i<n;i++)fn(i)}
 const pos=t/2, gold='#ffd768',red='#e14327',navy='#142843',lime='#cff584'
 const show=(zh,english)=>en?english:zh
 const outline=(id,x,y,w,h,stroke=accent,line=4,kind='rect')=>rect(id,x,y,w,h,null,{stroke,line,kind})
 const label=(id,x,y,w,s,size=25,color=ink)=>txt(id,x,y,w,size*1.42,s,size,color)
 const panel=(id,x,y,w,h,src,u=.5,v=.5,z=1,kind='rect',stroke=paper,line=4)=>photo(id,x,y,w,h,src,u,v,z,kind,{stroke,line})
 const full=src=>photo('field',0,0,960,540,src)
 // Crop from one full-bleed image with a constant optical origin.
 const slice=(id,x,y,w,h,src,dx=0,dy=0,options={})=>add(id,x+dx,y+dy,w,h,{src,crop:[x/960,(y+210)/960,1-(x+w)/960,1-(y+210+h)/960],...options})
 const round=(id,x,y,d,src,u,v,z)=>panel(id,x-d/2,y-d/2,d,d,src,u,v,z,'ellipse',paper,6)
 const tau=Math.PI*2
 const sector=(a,b,R=1)=>[[.5,.5],...Array.from({length:31},(_,i)=>[.5+.5*R*Math.cos(a+(b-a)*i/30),.5+.5*R*Math.sin(a+(b-a)*i/30)])]
 const dial=(id,x,y,r,a,b,c)=>poly(id,x-r,y-r,2*r,2*r,c,sector(a,b))
 const plate=(base,src,u,v,z)=>{
   photo(base,55,52,436,436,src)
   const s=436/z
   outline(base+'Box',55+436*u-s/2,52+436*v-s/2,s,s,paper,4)
 }
 switch(key){
 case 'mapdive':{
   const w=pick(205,394,960),h=pick(408,482,540),x=(960-w)/2,y=(540-h)/2
   rect('night',0,0,960,540,'#131e2e')
   rect('phone',x-12,y-12,w+24,h+24,'#060e16',{kind:'roundRect',stroke:'#a1b6c2',line:2})
   rect('land',x,y,w,h,'#e9e1c7')
   poly('park',x,y,w,h,'#9dc792',[[0,0],[.65,0],[.52,.22],[.2,.27],[0,.46]])
   poly('river',x,y,w,h,'#5489b8',[[0,.68],[.38,.54],[.55,.75],[1,.49],[1,.6],[.54,.88],[.35,.66],[0,.8]])
   each(6,i=>edge('avenue'+i,x+w*(i+.4)/7,y+12,x+w*(i+1.5)/7,y+h-13,paper,3+2*t))
   each(5,i=>edge('road'+i,x+7,y+h*(i+.65)/6,x+w-8,y+h*(i+1.2)/6,paper,4+2*t))
   const a=x+w*.26,b=y+h*.31,c=x+w*.74,d=y+h*.64
   edge('east',a,b,c,b,red,6);edge('south',c,b,c,d,red,6)
   dot('origin',a,b,10,red);dot('place',c,d,16+8*t,red);dot('core',c,d,6+4*t,paper)
   rect('notch',480-42,y+7,84,13,dark,{kind:'roundRect'})
   break}
 case 'macrosteps':{
   const x=pick(.42,.58,.68),y=pick(.4,.44,.64),z=pick(1.6,2.6,4)
   plate('base',4,x,y,z);panel('macro',534,80,374,374,4,x,y,z)
   label('factor',612,464,212,z+'×',24);break}
 default:throw Error('Unknown sequence '+key)
 }
}
