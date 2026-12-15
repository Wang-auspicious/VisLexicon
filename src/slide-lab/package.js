// PowerPoint uses 12700 EMU per point. All stage geometry is in points.
const xml = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const emu=n=>Math.round(n*12700)
const a='http://schemas.openxmlformats.org/drawingml/2006/main'
const p='http://schemas.openxmlformats.org/presentationml/2006/main'
const r='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const ns='xmlns:p="'+p+'" xmlns:a="'+a+'" xmlns:r="'+r+'"'
const type='application/vnd.openxmlformats-officedocument.presentationml.'
const rels=entries=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+entries.map(([kind,file],i)=>'<Relationship Id="rId'+(i+1)+'" Target="'+file+'" Type="'+r+'/'+kind+'"/>').join('')+'</Relationships>'
const tree='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'
const transition=ms=>`<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main"><mc:Choice Requires="p159"><p:transition spd="slow" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="${ms}"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`
function paint(c,alpha=1){
  return c?`<a:solidFill><a:srgbClr val="${c.slice(1).toUpperCase()}"><a:alpha val="${Math.round(alpha*100000)}"/></a:srgbClr></a:solidFill>`:'<a:noFill/>'
}
function vectorGeometry(curves){
  const tags={M:'moveTo',L:'lnTo',Q:'quadBezTo',C:'cubicBezTo'}
  const commands=curves.map(([op,...coords])=>{
    if(op==='Z')return '<a:close/>'
    const tag=tags[op]
    let body=''
    for(let i=0;i<coords.length;i+=2)body+='<a:pt x="'+Math.round(coords[i]*100000)+'" y="'+Math.round(coords[i+1]*100000)+'"/>'
    return '<a:'+tag+'>'+body+'</a:'+tag+'>'
  }).join('')
  return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="100000" h="100000">'+commands+'</a:path></a:pathLst></a:custGeom>'
}
function shape(o,i,photos){
  const name=`<p:cNvPr id="${i+2}" name="!!${xml(o.id)}"/>`
  const pos=`<a:xfrm${o.flipX?' flipH="1"':''} rot="${Math.round((o.turn||0)*60000)}"><a:off x="${emu(o.x)}" y="${emu(o.y)}"/><a:ext cx="${emu(o.w)}" cy="${emu(o.h)}"/></a:xfrm>`
  const contours=o.paths || (o.points ? [o.points] : null)
  const geom=o.curves ? vectorGeometry(o.curves) : o.radius ? '<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val '+Math.round(Math.min(.5,o.radius/Math.min(o.w,o.h))*100000)+'"/></a:avLst></a:prstGeom>' : contours ? `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="10000" h="10000">${contours.map(path=>path.map(([x,y],j)=>{
    const pen=j?'lnTo':'moveTo'
    return `<a:${pen}><a:pt x="${Math.round(x*10000)}" y="${Math.round(y*10000)}"/></a:${pen}>`
  }).join('')+(o.open?'':'<a:close/>')).join('')}</a:path></a:pathLst></a:custGeom>`:`<a:prstGeom prst="${o.kind||'rect'}"><a:avLst/></a:prstGeom>`
  const dash=o.dash ? '<a:custDash><a:ds d="'+Math.round(o.dash[0]*100000/o.line)+'" sp="'+Math.round(o.dash[1]*100000/o.line)+'"/></a:custDash>' : ''
  const edge=`<a:ln w="${emu(o.line||1)}">${paint(o.stroke,o.alpha)}${dash}${o.paths||o.curves?"<a:round/>":""}</a:ln>`
  if(o.src!=null){
    const crop=o.crop.map(x=>Math.round(x*100000))
    return `<p:pic><p:nvPicPr>${name}<p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId${photos.indexOf(o.src)+2}"/><a:srcRect l="${crop[0]}" t="${crop[1]}" r="${crop[2]}" b="${crop[3]}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${pos}${geom}${edge}</p:spPr></p:pic>`
  }
  const txt=o.text?`<p:txBody><a:bodyPr anchor="ctr" wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="${o.left?'l':o.right?'r':'ctr'}"/><a:r><a:rPr lang="zh-CN" sz="${Math.round(o.size*100)}" b="${o.bold?1:0}">${paint(o.ink,o.alpha)}<a:latin typeface="${o.serif?'Georgia':'Arial'}"/><a:ea typeface="${o.serif?'SimSun':'Microsoft YaHei'}"/></a:rPr><a:t>${xml(o.text)}</a:t></a:r></a:p></p:txBody>`:''
  return `<p:sp><p:nvSpPr>${name}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${pos}${geom}${paint(o.fill,o.alpha)}${edge}</p:spPr>${txt}</p:sp>`
}
// Small packages with already-compressed pictures can use stored ZIP entries.
function pack(entries){
  const encoder=new TextEncoder(),parts=[],directory=[]
  const u16=v=>new Uint8Array([v,v>>>8]),u32=v=>new Uint8Array([v,v>>>8,v>>>16,v>>>24])
  let offset=0,bytes=0
  for(const [path,body] of Object.entries(entries)){
    const name=encoder.encode(path),data=typeof body==='string'?encoder.encode(body):body
    let crc=-1
    for(const byte of data){
      crc^=byte
      for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    const h=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(~crc),u32(data.length),u32(data.length),u16(name.length),u16(0)]
    parts.push(u32(0x04034b50),...h,name,data)
    directory.push(u32(0x02014b50),u16(20),...h,u16(0),u16(0),u16(0),u32(0),u32(offset),name)
    bytes+=46+name.length;offset+=30+name.length+data.length
  }
  const count=Object.keys(entries).length
  return new Blob([...parts,...directory,u32(0x06054b50),u16(0),u16(0),u16(count),u16(count),u32(bytes),u32(offset),u16(0)],{type:type+'presentation'})
}
export async function toPptx(pages,ms,getImage,{width=960,height=540}={}){
  const files={},defs=[]
  function put(path,kind,data){
    files[path]=data
    defs.push('<Override PartName="/'+path+'" ContentType="'+type+kind+'+xml"/>')
  }
  const master='slideMasters/slideMaster1.xml',layout='slideLayouts/slideLayout1.xml'
  files['_rels/.rels']=rels([['officeDocument','ppt/presentation.xml']])
  files['ppt/_rels/presentation.xml.rels']=rels([['slideMaster',master],...pages.map((_,i)=>['slide','slides/slide'+(i+1)+'.xml'])])
  put('ppt/presentation.xml','presentation.main',`<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pages.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join('')}</p:sldIdLst><p:sldSz cx="${emu(width)}" cy="${emu(height)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`)
  const blank='<p:cSld><p:spTree>'+tree+'</p:spTree></p:cSld>'
  put('ppt/'+master,'slideMaster',`<p:sldMaster ${ns}>${blank}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`)
  put('ppt/'+layout,'slideLayout',`<p:sldLayout ${ns} type="blank" preserve="1">${blank}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`)
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=rels([['slideLayout','../'+layout],['theme','../theme/theme1.xml']])
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=rels([['slideMaster','../'+master]])
  files['ppt/theme/theme1.xml']=theme
  defs.push('<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>')
  for(const [i,page] of pages.entries()){
    const photos=[...new Set(page.nodes.map(o=>o.src).filter(n=>n!=null))]
    for(const id of photos)files['ppt/media/photo'+id+'.png']??=await getImage(id)
    files['ppt/slides/_rels/slide'+(i+1)+'.xml.rels']=rels([['slideLayout','../'+layout],...photos.map(n=>['image','../media/photo'+n+'.png'])])
    put('ppt/slides/slide'+(i+1)+'.xml','slide',`<p:sld ${ns}><p:cSld><p:bg><p:bgPr>${paint(page.bg)}<a:effectLst/></p:bgPr></p:bg><p:spTree>${tree}${page.nodes.map((o,j)=>shape(o,j,photos)).join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${i?transition(ms):''}</p:sld>`)
  }
  files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'+defs.join('')+'</Types>'
  return pack(files)
}
const placeholder='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
const theme=`<a:theme xmlns:a="${a}" name="Paper"><a:themeElements><a:clrScheme name="Paper">${['dk1','lt1','dk2','lt2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'].map((tag,i)=>'<a:'+tag+'><a:srgbClr val="'+['101010','FFFFFF','222640','F6F3EA','204BDB','E05730','126E61','7342B3','E3B940','364755','2658CA','523788'][i]+'"/></a:'+tag+'>').join('')}</a:clrScheme><a:fontScheme name="Paper">${['majorFont','minorFont'].map(t=>'<a:'+t+'><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/></a:'+t+'>').join('')}</a:fontScheme><a:fmtScheme name="Paper"><a:fillStyleLst>${placeholder.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[1,2,3].map(x=>'<a:ln w="'+12700*x+'">'+placeholder+'</a:ln>').join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${placeholder.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
