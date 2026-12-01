#!/usr/bin/env node
// Verify the bytes and decoded dimensions of every published Site Entry shot.
// A private SHA keyed cache avoids decoding unchanged screenshots on each build.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { siteReleaseMode } from '../src/lib/public-release.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CACHE_VERSION = 2
export const SITE_IMAGE_ROLES = Object.freeze(['identity', 'breadth', 'proof'])
const FORMATS = { png: 'PNG', jpg: 'JPEG', jpeg: 'JPEG', webp: 'WEBP' }
const sha256 = /^[a-f0-9]{64}$/u
const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex')

export function siteValidationOptions({ images = false } = {}) {
  const options = { 'public-dir': { type: 'string' } }
  if (images) options['strict-production'] = { type: 'boolean' }
  const { values } = parseArgs({ options })
  return {
    publicDir: path.resolve(values['public-dir'] ?? path.join(ROOT, 'public')),
    strictProduction: values['strict-production'] ?? false,
  }
}

function inspect(files) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.VISLEXICON_PYTHON || 'python', [path.join(ROOT, 'scripts/inspect-capture-images.py'), '--site-evidence'], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
    })
    const out = []; const err = []
    const timer = setTimeout(() => { child.kill(); reject(new Error('SITE_IMAGE_DECODE_TIMEOUT')) }, 120000)
    child.stdout.on('data', (chunk) => out.push(chunk))
    child.stderr.on('data', (chunk) => err.push(chunk))
    child.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.stdin.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) return reject(new Error(Buffer.concat(err).toString('utf8') || 'SITE_IMAGE_DECODER_UNAVAILABLE'))
      try { resolve(JSON.parse(Buffer.concat(out).toString('utf8'))) } catch (error) { reject(error) }
    })
    child.stdin.end(JSON.stringify(files))
  })
}

export function siteEvidencePages(record) {
  const { pages, entryId } = record
  if (!Array.isArray(pages) || pages.length !== SITE_IMAGE_ROLES.length) throw new Error(`SITE_IMAGE_ROLES:${entryId}`)
  const byRole = new Map(pages.map((page) => [page?.role, page]))
  return SITE_IMAGE_ROLES.map((role) => {
    const page = byRole.get(role)
    if (!page?.shot?.src) throw new Error(`SITE_IMAGE_MISSING:${entryId}:${role}`)
    return page
  })
}

function resolveImage(src, roots, label) {
  const match = typeof src === 'string' && src.match(/^\/(shots|curation-v4)\/([A-Za-z0-9._/-]+\.(?:png|jpe?g|webp))$/iu)
  if (!match || !Object.hasOwn(roots, match[1]) || match[2].split('/').some((segment) => ['', '.', '..'].includes(segment))) {
    throw new Error(`SITE_IMAGE_PATH:${label}:${src}`)
  }
  const directory = roots[match[1]]
  const file = path.join(directory, match[2])
  if (!fs.existsSync(file)) throw new Error(`SITE_IMAGE_NOFILE:${label}:${src}`)
  const root = fs.realpathSync(directory)
  if (!fs.realpathSync(file).startsWith(root + path.sep)) {
    throw new Error(`SITE_IMAGE_PATH:${label}:${src}`)
  }
  const stat = fs.statSync(file)
  if (!stat.isFile() || stat.size === 0) throw new Error(`SITE_IMAGE_NOFILE:${label}:${src}`)
  return file
}

function hasDecodedPixels(result) {
  return Number.isSafeInteger(result?.width) && Number.isSafeInteger(result.height)
    && Number.isFinite(result.lumaStdDev) && sha256.test(result.pixelDigest || '')
    && Object.values(FORMATS).includes(result.format)
}

export async function validateSiteImages({
  frontend = ROOT,
  publicDir = path.join(frontend, 'public'),
  strictProduction = false,
  cacheFile = path.join(frontend, 'node_modules/.cache/vislexicon/site-image-validation-v2.json'),
} = {}) {
  const readJson = (file) => JSON.parse(fs.readFileSync(path.join(publicDir, file), 'utf8'))
  const release = readJson('release.json')
  const mode = siteReleaseMode(release)
  const index = readJson('data/site-index.json')
  if (!index.items?.length || index.items.length !== release.counts?.approvedEntries || index.releaseId !== release.releaseId
    || new Set(index.items.map((item) => item.entryId)).size !== index.items.length) throw new Error('SITE_IMAGE_RELEASE_INDEX')
  const roots = {
    shots: path.join(publicDir, 'shots'),
    'curation-v4': path.join(frontend, 'data/discovery/local-public/curation-v4'),
  }
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : null
  const decoded = cache?.version === CACHE_VERSION ? (cache.decoded ?? {}) : {}
  const pending = new Map()
  const evidence = []
  const issues = []
  const production = mode === 'production' || strictProduction
  for (const item of index.items) {
    try {
      if (!/^[a-z0-9][a-z0-9._-]*$/u.test(item.entryId)) throw new Error(`SITE_IMAGE_ENTRY_ID:${item.entryId}`)
      const detail = readJson(`data/site/${item.entryId}.json`)
      if (detail.entryId !== item.entryId) throw new Error(`SITE_IMAGE_ENTRY_ID:${item.entryId}:${detail.entryId}`)
      if (detail.status !== 'APPROVED' || detail.releaseId !== release.releaseId || detail.revision !== item.revision) {
        throw new Error(`SITE_IMAGE_RELEASE_DETAIL:${item.entryId}`)
      }
      const digests = new Set()
      for (const page of siteEvidencePages(detail)) {
        const { role, shot } = page
        const label = `${item.entryId}:${role}`
        try {
          if (!sha256.test(shot.sha256 || '') || !Number.isSafeInteger(shot.width) || shot.width <= 0
            || !Number.isSafeInteger(shot.height) || shot.height <= 0) throw new Error(`SITE_IMAGE_METADATA:${label}`)
          const file = resolveImage(shot.src, roots, label)
          const bytes = fs.readFileSync(file)
          if (production && bytes.length < 5000) throw new Error(`SITE_IMAGE_TINY:${label}:${bytes.length}`)
          if ((production || shot.bytes !== undefined) && shot.bytes !== bytes.length) throw new Error(`SITE_IMAGE_BYTES:${label}`)
          const digest = hash(bytes)
          if (digest !== shot.sha256) throw new Error(`SITE_IMAGE_HASH:${label}`)
          if (digests.has(digest)) throw new Error(`SITE_IMAGE_DUPLICATE:${label}`)
          digests.add(digest)
          for (const variant of Object.values(shot.display ?? {})) resolveImage(variant, roots, label)
          if (!hasDecodedPixels(decoded[digest]) && !pending.has(digest)) pending.set(digest, file)
          evidence.push({ shot, digest, label, file, entryId: item.entryId })
        } catch (error) { issues.push(error.message) }
      }
    } catch (error) { issues.push(error.message) }
  }

  const entries = [...pending.entries()]
  for (let offset = 0; offset < entries.length; offset += 50) {
    const chunk = entries.slice(offset, offset + 50)
    const results = await inspect(chunk.map(([, file]) => file))
    const byFile = new Map(results.map((result) => [result.file, result]))
    if (results.length !== chunk.length || byFile.size !== chunk.length) throw new Error('SITE_IMAGE_DECODER_INCOMPLETE')
    for (const [digest, file] of chunk) {
      const result = byFile.get(file)
      if (!result?.valid || result.sha256 !== digest || !hasDecodedPixels(result)) {
        issues.push(`SITE_IMAGE_DECODE:${file}:${result?.error || 'decoder input digest mismatch'}`)
        continue
      }
      const { width, height, format, lumaStdDev, pixelDigest } = result
      decoded[digest] = { width, height, format, lumaStdDev, pixelDigest }
    }
  }
  const pixelsByEntry = new Map()
  for (const { shot, digest, label, file, entryId } of evidence) {
    const result = decoded[digest]
    if (!hasDecodedPixels(result)) continue
    if (result.format !== FORMATS[path.extname(file).slice(1).toLowerCase()]) issues.push(`SITE_IMAGE_FORMAT:${label}`)
    if (result.width !== shot.width || result.height !== shot.height) issues.push(`SITE_IMAGE_DIMENSIONS:${label}:${result.width}x${result.height}`)
    if (production && result.lumaStdDev < 8) issues.push(`SITE_IMAGE_BLANK:${label}:${result.lumaStdDev}`)
    const pixels = pixelsByEntry.get(entryId) ?? new Set()
    if (pixels.has(result.pixelDigest)) issues.push(`SITE_IMAGE_DUPLICATE_PIXELS:${label}`)
    pixels.add(result.pixelDigest)
    pixelsByEntry.set(entryId, pixels)
  }

  if (entries.length || !cache || cache.version !== CACHE_VERSION) {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true })
    const temporary = `${cacheFile}.${process.pid}.tmp`
    fs.writeFileSync(temporary, JSON.stringify({ version: CACHE_VERSION, decoded }, null, 2) + '\n')
    fs.renameSync(temporary, cacheFile)
  }
  const r2Shots = evidence.filter(({ shot }) => shot.src.startsWith('/curation-v4/')).length
  console.log(`[validate-site-images] mode=${mode} imagePolicy=${production ? 'production' : 'standard'} sites=${index.items.length} shots=${evidence.length} r2Shots=${r2Shots} uniqueDecodes=${entries.length} issues=${issues.length}`)
  if (issues.length) {
    const counts = new Map()
    for (const issue of issues) {
      const key = issue.split(':', 1)[0]
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    throw new Error(`${[...counts].map(([key, n]) => `${key}=${n}`).join(' ')}\n${issues.slice(0, 30).join('\n')}`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  Promise.resolve().then(() => validateSiteImages(siteValidationOptions({ images: true }))).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
