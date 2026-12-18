import {reviewFailure,validateReviewRequest} from './search-review.mjs'

const send=(status,data)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
}})
const allowed=new Set(['query','scope','theme','maximum','exclude','expand'])

// Only the incoming question and controls are accepted. The server always
// retrieves the catalog itself. Never allow a client to submit model context.
export function reviewEndpoint({origin,search,authorize,cover,perMinute=6,concurrency=2}){
  const clients=new Map()
  let interval=0,active=0
  return async function handle(req,signal){
    if(req.method!=='POST')return send(405,{error:'METHOD_NOT_ALLOWED'})
    if(!search||!authorize)return send(503,{error:'REVIEW_DISABLED'})
    if(req.headers.origin!==origin||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'){
      return send(403,{error:'FORBIDDEN_ORIGIN'})
    }
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'INVALID_SEARCH'})
    const window=Math.floor(Date.now()/60000)
    if(interval!==window){clients.clear();interval=window}
    const address=req.headers['x-taste-address']||req.socket?.remoteAddress||'unknown'
    const count=clients.get(address)||0
    if(count>=perMinute||!count&&clients.size>=1024||active>=concurrency)return send(429,{error:'REVIEW_BUSY'})
    let size=0
    const data=[]
    for await(const chunk of req){
      if((size+=chunk.length)>24576)return send(413,{error:'REQUEST_TOO_LARGE'})
      data.push(chunk)
    }
    let input
    try{
      const body=JSON.parse(Buffer.concat(data).toString('utf8'))
      if(Object.keys(body).some(key=>!allowed.has(key)))throw Error('INVALID_SEARCH')
      input=validateReviewRequest(body)
    }catch(error){
      return send(400,{error:error.message==='PRIVATE_OR_LONG_QUERY'?error.message:'INVALID_SEARCH'})
    }
    if(!(await authorize(req,input)))return send(403,{error:'NOT_AUTHORIZED'})
    // Check again after reading the body; another request could have
    // exhausted either allowance during the await above.
    const used=clients.get(address)||0
    if(used>=perMinute||!used&&clients.size>=1024||active>=concurrency)return send(429,{error:'REVIEW_BUSY'})
    clients.set(address,used+1)
    active++
    try{
      const result=await search(input,{signal})
      const {scope,theme,revision,total,model,reviewed,source,timings,library,rows,semantic}=result
      let bytes=0
      const items=rows.map(({unit},i)=>{
        if(!cover||i>=3||!['slide-layout','vector-chart'].includes(unit.previewKind))return unit
        try{
          const edition=cover(unit)
          if(!edition)return unit
          const size=Buffer.byteLength(JSON.stringify(edition))
          if(size+bytes>56000)return unit
          bytes+=size
          return {...unit,edition}
        }catch{return unit}
      })
      return send(200,{scope,theme,revision,total,model,reviewed,source,timings,library,semantic,items,inspected:result.inspected})
    }catch(error){
      const reason=reviewFailure(error)
      return send(reason==='SEARCH_TIMEOUT'?504:['REVIEW_QUOTA','REVIEW_BUSY','PROVIDER_LIMIT'].includes(reason)?429:503,
        {error:reason})
    }finally{active--}
  }
}
