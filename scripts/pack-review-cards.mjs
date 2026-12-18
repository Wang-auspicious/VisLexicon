// Optional local read-through projection for a running review server.
// No records or files from a different publication may be mixed in.
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {existsSync,readFileSync,mkdirSync,renameSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const digest=data=>createHash('sha256').update(data).digest('hex')
export function packReviewCards(directory){
  const manifest=readFileSync(path.join(directory,'catalog.json'))
  const stamp=digest(manifest)
  const release=JSON.parse(manifest)
  const destination=path.resolve(directory,'..','review')
  mkdirSync(destination,{recursive:true})
  const file=path.join(destination,'cards-'+stamp+'.sqlite')
  if(existsSync(file))throw Error('A projection already exists for this release')
  const tmp=file+'.'+process.pid+'.tmp'
  if(existsSync(tmp))throw Error('Temporary file in use')
  const store=new DatabaseSync(tmp)
  let count=0
  try{
    store.exec('CREATE TABLE card(position INTEGER PRIMARY KEY,id TEXT NOT NULL UNIQUE,content TEXT NOT NULL);'+
      'CREATE TABLE release(manifest TEXT NOT NULL,size INTEGER NOT NULL);BEGIN')
    const insert=store.prepare('INSERT INTO card VALUES(?,?,?)')
    for(const url of release.cards){
      if(!/^\/assets\/cards-[0-9a-f]{16}\.js$/.test(url))throw Error('Invalid asset reference')
      const encoded=readFileSync(path.join(directory,path.basename(url)),'utf8')
      if(!encoded.startsWith('export default '))throw Error('Bad asset header')
      const data=Buffer.from(JSON.parse(encoded.slice(15)),'base64')
      if(!url.endsWith(digest(data).slice(0,16)+'.js'))throw Error('Unverified asset')
      const deck=JSON.parse(gunzipSync(data))
      if(deck.offset!==count||deck.version!==release.version)throw Error('Card release changed')
      for(const unit of deck.items){
        const range=release.ranges[unit.channel]
        if(!unit.id||!range||count<range[0]||count>=range[1])throw Error('Misplaced card')
        insert.run(count++,unit.id,JSON.stringify(unit))
      }
    }
    if(count!==release.size||digest(readFileSync(path.join(directory,'catalog.json')))!==stamp)throw Error('Incomplete release')
    store.prepare('INSERT INTO release VALUES(?,?)').run(stamp,count)
    store.exec('COMMIT')
  }finally{store.close()}
  if(existsSync(file))throw Error('Concurrent publication')
  renameSync(tmp,file)
  return count
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log('Packed cards',packReviewCards(path.resolve(process.argv[2]||'data/discovery/catalog')))
}
