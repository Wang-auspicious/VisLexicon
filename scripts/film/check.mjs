import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chapters, duration, filterSelection } from '../../src/lib/gallery-camera.js'
import { pageEdits, selectEdit } from '../../src/lib/page-study.js'
import prints from '../../src/assets/home/prints.js'

const read = async name => JSON.parse(await readFile(new URL('../../src/assets/film/' + name + '.json', import.meta.url), 'utf8'))
const samples = await read('component-index')
const resources = await read('collection/index')
const globe = await read('globe')
assert.equal(new Set(samples.rows.map(row => row.id)).size, 20)
assert.equal(new Set(samples.rows.map(row => row.file)).size, 20)
assert.equal(filterSelection(samples.rows, 3)[0].id, globe.id)
assert.ok(samples.rows.every(row => row.source.startsWith('https://')))
assert.ok(resources.every(r => r.prompt && r.source && r.publishedAt && r.credit))
assert.deepEqual([0, 1, 2, 3].map(level => filterSelection(samples.rows, level).length), [20, 9, 6, 1])
assert.equal(new Set(prints.map(row => row.id)).size, 6)
for (const row of prints) {
  assert.ok(row.prompt && row.titleZh && row.titleEn)
  const file = row.preview.startsWith('file:') ? new URL(row.preview) : new URL('../../public' + row.preview, import.meta.url)
  await access(fileURLToPath(file))
}
assert.equal(pageEdits.length, 18)
for (const [i, [start]] of pageEdits.entries()) {
  assert.equal(selectEdit(start).i, i)
  assert.equal(selectEdit(start).progress, 0)
  assert.equal(selectEdit((pageEdits[i + 1]?.[0] || 101.96) - .001).progress, 1)
}
assert.equal(chapters.filter(([time]) => time >= 65 && time < 80).length, 6)
assert.ok(chapters.every(([t], i) => t < duration && (i === 0 || chapters[i-1][0] < t)))
console.log('Verified the six prints, 17 page edits and component search sequence.')
for (const file of process.argv.slice(2)) {
  const meta = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }))
  const video = meta.streams.find(s => s.codec_type === 'video')
  const audio = meta.streams.find(s => s.codec_type === 'audio')
  assert.deepEqual([video.width, video.height, video.r_frame_rate], [1920, 1080, '60/1'])
  assert.equal(+video.nb_frames, duration * 60)
  assert.equal(+audio.sample_rate, 48000)
  assert.ok(Math.abs(+audio.duration - duration) < 1 / 30)
  assert.ok(Math.abs(+video.duration - duration) < 1 / 60)
  console.log('Verified one 1080p60 film with its stereo score.', video.nb_frames, 'frames')
}
