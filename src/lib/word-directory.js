// A directory locates a posting list. It contains no search results.
// Keep exact keys, bucket numbers and frequencies, including one-off terms.
export const termGroup = word => /^[a-z0-9]+$/.test(word) ? 'latin'
  : /^[\u3400-\u9fff]{2}$/.test(word) ? 'han' : null

export function decodeDirectory(part, version, buckets) {
  if (part.version !== version || !['han','latin'].includes(part.group)) throw Error('Invalid word directory')
  const bytes = typeof Uint8Array.fromBase64 === 'function'
    ? Uint8Array.fromBase64(part.packed) : Uint8Array.from(atob(part.packed), c => c.charCodeAt(0))
  let pos = 0, key = 0
  function byte() {
    if (pos >= bytes.length) throw Error('Incomplete word directory')
    return bytes[pos++]
  }
  function number() {
    let n = 0, factor = 1
    for (let i=0; i<5; i++) {
      const next = byte()
      n += (next & 127) * factor
      if (next < 128) return n
      factor *= 128
    }
    throw Error('Invalid word offset')
  }
  const result = new Map()
  const ascii = new TextDecoder()
  while (pos < bytes.length) {
    let word
    if (part.group === 'han') {
      key += number()
      word = String.fromCharCode(Math.floor(key / 65536), key % 65536)
    } else {
      const length = byte()
      word = ascii.decode(bytes.subarray(pos, pos + length))
      pos += length
    }
    const low = byte(), code = number()
    const slot = low + (code % 2) * 256, count = Math.floor(code / 2) + 1
    if (slot >= buckets || termGroup(word) !== part.group || result.has(word)) throw Error('Invalid word entry')
    result.set(word, {slot, count})
  }
  if (result.size !== part.size) throw Error('Invalid word count')
  return result
}

const parts = import.meta.env?.VITE_SEARCH_SNAPSHOT === '1'
  ? import.meta.glob('../search-snapshot/terms/*.json', {import:'default'}) : {}

export function wordLocations(index, read) {
  const pending = new Map()
  function load(group) {
    if (pending.has(group)) return pending.get(group)
    const path = '../search-snapshot/terms/' + group + '.json'
    const promise = group && parts[path]
      ? parts[path]().then(data => decodeDirectory(data,index.version,index.words.length))
      : Promise.reject(Error('No compact word directory'))
    pending.set(group,promise)
    return promise
  }
  let full
  return async (words, signal) => {
    let tables
    if (!full) {
      const groups = new Set(words.map(termGroup))
      try { tables = await Promise.all([...groups].map(load)) }
      catch { tables = null }
    }
    signal?.throwIfAborted()
    if (!tables) {
      if (!full) {
        const data = await read(index.lexicon,signal)
        full = new Map(data.directory.map(([word,slot,count])=>[word,{slot,count}]))
      }
      tables = [full]
    }
    const found = []
    for (const word of words) {
      for (const table of tables) {
        const location = table.get(word)
        if (location) { found.push({word,...location}); break }
      }
    }
    return found.sort((a,b)=>a.count-b.count)
  }
}
