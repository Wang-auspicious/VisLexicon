import {Agent,request} from 'node:https'
import {Readable} from 'node:stream'

// Allocate the HTTPS connection during local retrieval. No headers, question
// or credentials leave the process until an actual request is reserved.
// The only destination is supplied by the review provider, never by a query.
export function reviewTransport(url) {
  const agent=new Agent({keepAlive:true,maxSockets:4,maxFreeSockets:2,timeout:20000,
    ...(process.env.NODE_USE_ENV_PROXY==='1'?{proxyEnv:process.env}:{})})
  return {
    close:()=>agent.destroy(),
    prepare(signal){
      const wait=Promise.withResolvers()
      const req=request(url,{method:'POST',agent,signal},res=>{
        const ok=res.statusCode>=200&&res.statusCode<300
        wait.resolve({ok,status:res.statusCode,body:Readable.toWeb(res)})
      })
      // A connection can fail before the caller has nominated anything.
      req.on('error',()=>wait.resolve(null))
      let sent=false
      return {
        close(){if(!sent)req.destroy()},
        async send(target,init){
          if(sent||target!==url||init.method!=='POST')throw Error('PROVIDER_UNAVAILABLE')
          init.signal.throwIfAborted()
          if(req.destroyed)throw Error('PROVIDER_UNAVAILABLE')
          for(const [k,v]of Object.entries(init.headers))req.setHeader(k,v)
          req.setHeader('Content-Length',Buffer.byteLength(init.body))
          const stop=()=>req.destroy()
          init.signal.addEventListener('abort',stop,{once:true})
          req.once('close',()=>init.signal.removeEventListener('abort',stop))
          sent=true
          req.end(init.body)
          const response=await wait.promise
          if(!response)throw Error('PROVIDER_UNAVAILABLE')
          return response
        },
      }
    },
  }
}
