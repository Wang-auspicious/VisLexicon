// One short silent VP8 track. The timecodes in the cluster are milliseconds.
// Encoding with an explicit timestamp per frame keeps export independent of preview speed.
const bytes = (...values) => new Uint8Array(values)
const int32 = n => bytes(n >>> 24, n >>> 16, n >>> 8, n)
const id = n => int32(n).slice(n > 0xffffff ? 0 : n > 0xffff ? 1 : n > 255 ? 2 : 3)
function element(tag, ...parts) {
  const data = new Blob(parts)
  if (data.size >= 0x0fffffff) throw Error('Oversize WebM element')
  return new Blob([id(tag), int32(0x10000000 + data.size), data])
}
function webm(width, height, seconds, frames) {
  const header = element(0x1a45dfa3,
    element(0x4286,bytes(1)), element(0x42f7,bytes(1)),
    element(0x42f2,bytes(4)), element(0x42f3,bytes(8)),
    element(0x4282,'webm'), element(0x4287,bytes(2)), element(0x4285,bytes(2)))
  const duration = new DataView(new ArrayBuffer(8))
  duration.setFloat64(0, seconds * 1000)
  const info = element(0x1549a966,element(0x2ad7b1,id(1000000)),element(0x4489,duration),
    element(0x4d80,'Taste'),element(0x5741,'Taste'))
  const track = element(0xae, element(0xd7,bytes(1)), element(0x73c5,bytes(1)),
    element(0x83,bytes(1)), element(0x86,'V_VP8'), element(0x23e383,int32(Math.round(1e9 / 24))),
    element(0xe0,element(0xb0,id(width)),element(0xba,id(height))))
  const cluster = element(0x1f43b675,element(0xe7,bytes(0)),...frames)
  return new Blob([header,element(0x18538067,info,element(0x1654ae6b,track),cluster)],{type:'video/webm'})
}

export async function encodeLoop(canvas, seconds, paint, signal, progress) {
  const {width,height}=canvas
  const count=24*seconds, frames=[]
  const config={codec:'vp8',width,height,bitrate:5000000,framerate:24,latencyMode:'quality'}
  if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('No VP8 encoder')
  let failure
  const encoder=new VideoEncoder({
    error(error){failure=error},
    output(chunk){
      const time=Math.round(chunk.timestamp/1000)
      const data=new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      frames.push(element(0xa3,bytes(0x81,time>>8,time,chunk.type==='key'?0x80:0),data))
    }
  })
  try {
    encoder.configure(config)
    for(let i=0;i<count;i++){
      signal.throwIfAborted()
      if(failure)throw failure
      paint(i/count)
      const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/24)})
      try{encoder.encode(frame,{keyFrame:i%24===0})}finally{frame.close()}
      if(i%4===3){
        await encoder.flush()
        progress(i+1)
      }
    }
    if(failure||frames.length!==count)throw failure||Error('Incomplete video')
    return webm(width,height,seconds,frames)
  } finally {
    if(encoder.state!=='closed')encoder.close()
  }
}
