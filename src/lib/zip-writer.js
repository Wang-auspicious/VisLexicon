// ZIP32, UTF-8 filenames, no timestamps from the local machine. Build a Blob
// from parts so a batch of decks does not require one giant contiguous buffer.
const encoder = new TextEncoder()
const le16 = n => new Uint8Array([n,n>>>8])
const le32 = n => new Uint8Array([n,n>>>8,n>>>16,n>>>24])
const table = Uint32Array.from({length:256}, (_,n) => {
  for(let j=0;j<8;j++) n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function checksum(data) {
  let crc = -1
  for(let i=0;i<data.length;i++) crc = (crc>>>8)^table[(crc^data[i])&255]
  return ~crc
}
const raw = content => typeof content === 'string' ? encoder.encode(content) : content
async function deflate(input) {
  if (typeof CompressionStream !== 'function' || input.length < 220) return input
  let zip
  try { zip = new CompressionStream('deflate-raw') } catch { return input }
  const bytes = await new Response(new Blob([input]).stream().pipeThrough(zip)).arrayBuffer()
  return bytes.byteLength < input.length ? new Uint8Array(bytes) : input
}

export class ZipWriter {
  #parts = []
  #directory = []
  #names = new Set()
  #offset = 0
  #bytes = 0

  store(path, content) {
    const data = raw(content)
    this.#entry(path,data,data)
  }
  async add(path, content) {
    const data = content instanceof Blob ? new Uint8Array(await content.arrayBuffer()) : raw(content)
    const compressed = await deflate(data)
    this.#entry(path,data,compressed)
  }
  #entry(path, data, compressed) {
    if (!path || /(^\/|\\|:|(?:^|\/)\.\.?(?:\/|$)|\0)/.test(path) || this.#names.has(path)) throw Error('Invalid archive path: '+path)
    const name = encoder.encode(path)
    if (!(data instanceof Uint8Array) || data.length >= 0xffffffff || name.length > 65535 ||
      this.#names.size >= 65534 || this.#offset + this.#bytes + 98 + 2*name.length + compressed.length >= 0xffffffff) {
      throw Error('Archive limit reached')
    }
    this.#names.add(path)
    const header = [le16(20), le16(2048), le16(data === compressed ? 0 : 8), le16(0), le16(33),
      le32(checksum(data)), le32(compressed.length), le32(data.length), le16(name.length), le16(0)]
    this.#parts.push(le32(0x04034b50),...header,name,compressed)
    this.#directory.push(le32(0x02014b50),le16(20),...header,le16(0),le16(0),le16(0),le32(0),le32(this.#offset),name)
    this.#offset += 30 + name.length + compressed.length
    this.#bytes += 46 + name.length
  }
  finish(type = 'application/zip') {
    const n = this.#names.size
    return new Blob([...this.#parts,...this.#directory,le32(0x06054b50),le16(0),le16(0),
      le16(n),le16(n),le32(this.#bytes),le32(this.#offset),le16(0)],{type})
  }
}
