#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

import {
  assertNoInternalKeys,
  assertPublicIndex,
  assertRegistry,
  assertReleaseManifest,
  findPublishedQuarantineLeaks,
  quarantinedEndpointPattern,
  siteReleaseMode,
} from '../src/lib/public-release.js'
import { SITE_IMAGE_ROLES, siteEvidencePages, siteValidationOptions } from './validate-site-images.mjs'
import { selectHomeHighlights } from './home-highlights.mjs'

let PUBLIC
const ORIGIN = new URL(process.env.VL_SITE_ORIGIN || 'https://vislexicon.com').origin
const MEDIA_ORIGIN = new URL(process.env.VISLEXICON_MEDIA_ORIGIN || 'https://media.vislexicon.com').origin
const ENTRY_ID = /^[a-z0-9][a-z0-9._-]*$/u

const fail = (message) => {
  throw new Error(`[validate-public-release] ${message}`)
}

function readJson(relativePath) {
  const file = path.join(PUBLIC, relativePath)
  if (!fs.existsSync(file)) fail(`缺少 ${relativePath}`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`${relativePath} 不是有效 JSON：${error.message}`)
  }
}

function assertSame(left, right, pathLabel) {
  if (left !== right) fail(`${pathLabel} 不一致：${left} !== ${right}`)
}

function assertIds(actual, expected, label) {
  const actualIds = new Set(actual)
  const missing = [...expected].filter((id) => !actualIds.has(id))
  const extra = [...actualIds].filter((id) => !expected.has(id))
  if (actualIds.size !== actual.length || missing.length || extra.length) {
    fail(`${label} 重复=${actual.length - actualIds.size} 缺少=${missing.length} [${missing.slice(0, 5)}] 多余=${extra.length} [${extra.slice(0, 5)}]`)
  }
}

function assertEndpointCounts(record, release, label) {
  assertSame(record.releaseId, release.releaseId, `${label}.releaseId`)
  assertSame(record.schemaVersion, release.schemaVersion, `${label}.schemaVersion`)
  assertSame(record.counts?.approvedEntries, release.counts.approvedEntries, `${label}.counts.approvedEntries`)
}

function endpointPath(value, origins, label) {
  const url = new URL(value)
  if (!origins.includes(url.origin) || url.username || url.password || url.search || url.hash) fail(`${label} URL 无效：${value}`)
  return url.pathname
}

function assertEvidenceSummary(summary, label) {
  for (const key of ['roles', 'requiredRoles']) {
    if (!Array.isArray(summary?.[key])) fail(`${label}.${key} 缺少角色`)
    assertIds(summary[key], new Set(SITE_IMAGE_ROLES), `${label}.${key}`)
  }
  assertSame(summary.verifiedCount, SITE_IMAGE_ROLES.length, `${label}.verifiedCount`)
}

function assertPaginatedEndpoints(release, indexById, mode) {
  const ids = new Set(indexById.keys())
  const readPage = (endpoint, kind) => {
    const pattern = new RegExp(`^/data/${kind}\\.([a-f0-9]{16})\\.json$`, 'u')
    const match = pattern.exec(endpoint)
    if (!match) fail(`${kind} 端点路径无效：${endpoint}`)
    const bytes = fs.readFileSync(path.join(PUBLIC, endpoint.slice(1)))
    const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
    assertSame(digest, match[1], endpoint)
    const page = assertPublicIndex(JSON.parse(bytes.toString('utf8')))
    assertEndpointCounts(page, release, endpoint)
    const seen = new Set()
    for (const item of page.items) {
      const indexItem = indexById.get(item.entryId)
      if (!indexItem || seen.has(item.entryId)) fail(`${endpoint} 有未知或重复的条目 ${item.entryId}`)
      seen.add(item.entryId)
      for (const field of ['releaseId', 'revision', 'status']) {
        assertSame(item[field], indexItem[field], `${endpoint}:${item.entryId}.${field}`)
      }
      assertSame(item.shot?.src, indexItem.shot?.src, `${endpoint}:${item.entryId}.shot.src`)
      assertSame(JSON.stringify(item.shots?.map((shot) => shot.src)), JSON.stringify(indexItem.shots?.map((shot) => shot.src)), `${endpoint}:${item.entryId}.shots`)
    }
    return page
  }
  const { siteCards, siteFirstPage, curationHome } = release.endpoints
  if (mode !== 'production' && siteCards === undefined && siteFirstPage === undefined && curationHome === undefined) return
  const cards = readPage(siteCards, 'site-list').items
  assertIds(cards.map((item) => item.entryId), ids, 'siteCards')
  const firstPage = readPage(siteFirstPage, 'site-first')
  const pagination = firstPage.pages.flatMap((url) => readPage(url, 'curation-page').items)
  assertIds([...firstPage.items, ...pagination].map((item) => item.entryId), ids, 'siteFirstPage + pages')
  const home = readPage(curationHome, 'curation-page')
  const sectionIds = home.sections.flatMap((section) => {
    const rest = section.pages.flatMap((url) => readPage(url, 'curation-page').items.map((item) => item.entryId))
    const entries = [...section.first, ...rest]
    assertSame(entries.length, section.total, `${curationHome}:${section.id}.total`)
    return entries
  })
  const initialIds = new Set(home.sections.flatMap(section => section.first))
  for (const item of selectHomeHighlights(cards)) initialIds.add(item.entryId)
  assertIds(home.items.map(item => item.entryId), initialIds, 'curationHome 初始条目')
  assertIds(sectionIds, ids, 'curationHome 全部条目')
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const rows = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) rows.push(...walkFiles(full))
    else rows.push(full)
  }
  return rows
}

function assertFileHasMetadata(file, metadata, label) {
  const text = fs.readFileSync(file, 'utf8')
  const frontMatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/u)?.[1].split(/\r?\n/u) ?? []
  for (const [key, value] of Object.entries(metadata)) {
    const lines = frontMatter.filter((line) => line.startsWith(`${key}:`))
    if (lines.length !== 1 || ![`${key}: ${value}`, `${key}: ${JSON.stringify(String(value))}`].includes(lines[0])) {
      fail(`${label} 缺少或重复 ${key}: ${value}`)
    }
  }
}

function main() {
  PUBLIC = siteValidationOptions().publicDir
  const release = assertReleaseManifest(readJson('release.json'))
  const mode = siteReleaseMode(release)
  if (!/^[a-f0-9]{64}$/u.test(release.sourceDigest)) fail('release.sourceDigest 缺少完整 SHA-256')
  for (const [key, url] of Object.entries({ siteIndex: '/data/site-index.json', registry: '/r/registry.json', llms: '/llms.txt' })) {
    assertSame(release.endpoints[key], url, `release.endpoints.${key}`)
  }
  assertSame(release.counts.quarantinedEntries, release.quarantined.length, 'release.counts.quarantinedEntries')
  const index = assertPublicIndex(readJson('data/site-index.json'))
  const registry = assertRegistry(readJson('r/registry.json'))
  const llmsFile = path.join(PUBLIC, 'llms.txt')
  if (!fs.existsSync(llmsFile)) fail('缺少 llms.txt')
  const llmsText = fs.readFileSync(llmsFile, 'utf8')
  const llmsLines = llmsText.split(/\r?\n/u)
  for (const field of ['releaseId', 'sourceDigest', 'generatedAt']) {
    if (!llmsLines.includes(`> ${field}: ${release[field]}`)) fail(`llms.txt 缺少当前 ${field}`)
  }

  assertEndpointCounts(index, release, 'site-index')
  assertEndpointCounts(registry, release, 'registry')
  assertSame(registry.counts.quarantinedEntries, release.counts.quarantinedEntries, 'registry.counts.quarantinedEntries')
  assertSame(index.items.length, release.counts.approvedEntries, 'site-index.items.length')
  assertSame(registry.items.length, release.counts.approvedEntries, 'registry.items.length')

  const indexById = new Map(index.items.map((item) => [item.entryId, item]))
  const registryById = new Map(registry.items.map((item) => [item.entryId, item]))
  const ids = new Set(indexById.keys())
  if ([...ids].some((id) => !ENTRY_ID.test(id) || id === 'registry')) fail('site-index 含无效 entryId')
  assertIds(index.items.map((item) => item.entryId), ids, 'site-index')
  assertIds(registry.items.map((item) => item.entryId), ids, 'registry')
  for (const [dir, extension, extraFiles] of [['data/site', '.json', []], ['r', '.json', ['registry.json']], ['site', '.md', []]]) {
    assertIds(fs.readdirSync(path.join(PUBLIC, dir)), new Set([...extraFiles, ...[...ids].map((id) => `${id}${extension}`)]), dir)
  }
  for (const [prefix, extension] of [['r', 'json'], ['site', 'md']]) {
    const matches = [...llmsText.matchAll(new RegExp(`https?://[^\\s)]+/${prefix}/([a-z0-9._-]+)\\.${extension}(?=[\\s)]|$)`, 'gu'))]
    if (prefix === 'r') {
      const indexLinks = matches.filter((match) => match[1] === 'registry')
      assertSame(indexLinks.length, 1, 'llms.txt registry link')
      assertSame(endpointPath(indexLinks[0][0], [ORIGIN], 'llms.txt'), '/r/registry.json', 'llms.txt registry link')
    }
    const entryLinks = matches.filter((match) => prefix !== 'r' || match[1] !== 'registry')
    for (const [url, id] of entryLinks) {
      assertSame(endpointPath(url, [ORIGIN], 'llms.txt'), `/${prefix}/${id}.${extension}`, 'llms.txt')
    }
    assertIds(entryLinks.map((match) => match[1]), ids, `llms.txt ${prefix}`)
  }

  for (const item of index.items) {
    assertEvidenceSummary(item.evidenceSummary, `${item.entryId}.evidenceSummary`)
    assertSame(item.independentlyReviewed, true, `${item.entryId}.independentlyReviewed`)
    assertSame(item.releaseId, release.releaseId, `${item.entryId}.releaseId`)
    assertSame(item.detailUrl, `/data/site/${item.entryId}.json`, `${item.entryId}.detailUrl`)
    const registryItem = registryById.get(item.entryId)
    if (!registryItem) fail(`registry 缺少 ${item.entryId}`)
    assertSame(registryItem.releaseId, item.releaseId, `${item.entryId}.releaseId`)
    assertSame(registryItem.revision, item.revision, `${item.entryId}.revision`)
    assertSame(registryItem.status, item.status, `${item.entryId}.status`)
    assertSame(endpointPath(registryItem.url, [ORIGIN], `${item.entryId}.url`), `/r/${item.entryId}.json`, `${item.entryId}.url`)

    const detail = readJson(`data/site/${item.entryId}.json`)
    const detailLabel = `data/site/${item.entryId}.json`
    assertNoInternalKeys(detail, '$')
    assertSame(detail.entryId, item.entryId, `${detailLabel}.entryId`)
    assertSame(detail.releaseId, item.releaseId, `${detailLabel}.releaseId`)
    assertSame(detail.revision, item.revision, `${detailLabel}.revision`)
    assertSame(detail.status, 'APPROVED', `${detailLabel}.status`)
    assertSame(detail.schemaVersion, release.schemaVersion, `${detailLabel}.schemaVersion`)
    assertSame(detail.classification?.independentlyReviewed, true, `${detailLabel}.classification.independentlyReviewed`)
    assertSame(detail.registryUrl, `/r/${item.entryId}.json`, `${detailLabel}.registryUrl`)
    assertSame(detail.designMdUrl, `/site/${item.entryId}.md`, `${detailLabel}.designMdUrl`)
    assertEvidenceSummary(detail.evidenceSummary, `${detailLabel}.evidenceSummary`)

    const registryDetail = readJson(`r/${item.entryId}.json`)
    const registryLabel = `r/${item.entryId}.json`
    assertNoInternalKeys(registryDetail, '$')
    assertSame(registryDetail.entryId, item.entryId, `${registryLabel}.entryId`)
    assertSame(registryDetail.releaseId, item.releaseId, `${registryLabel}.releaseId`)
    assertSame(registryDetail.revision, item.revision, `${registryLabel}.revision`)
    assertSame(registryDetail.status, 'APPROVED', `${registryLabel}.status`)
    assertSame(registryDetail.schemaVersion, release.schemaVersion, `${registryLabel}.schemaVersion`)
    assertSame(registryDetail.classification?.independentlyReviewed, true, `${registryLabel}.classification.independentlyReviewed`)
    const pages = siteEvidencePages(detail)
    const registryPages = siteEvidencePages(registryDetail)
    const summaryPages = siteEvidencePages({ entryId: `${item.entryId}.evidenceSummary`, pages: detail.evidenceSummary.pages })
    const cardPaths = []
    for (const [offset, { role, shot, sourceUrl }] of pages.entries()) {
      const registryPage = registryPages[offset]
      const registryShot = registryPage.shot
      const evidence = summaryPages[offset]
      for (const field of ['sourceUrl', 'finalUrl', 'title', 'selectionRationale']) {
        assertSame(registryPage[field], pages[offset][field], `${registryLabel}:${role}.${field}`)
      }
      for (const key of ['sha256', 'bytes', 'width', 'height', 'alt']) {
        assertSame(registryShot[key], shot[key], `${registryLabel}:${role}.${key}`)
      }
      assertSame(endpointPath(registryShot.src, [ORIGIN, MEDIA_ORIGIN], `${registryLabel}:${role}.src`), shot.src, `${registryLabel}:${role}.src`)
      for (const key of ['full', 'card']) {
        const variant = registryShot.display?.[key]
        const variantPath = variant === undefined ? undefined : endpointPath(variant, [ORIGIN, MEDIA_ORIGIN], `${registryLabel}:${role}.display.${key}`)
        assertSame(variantPath, shot.display?.[key], `${registryLabel}:${role}.display.${key}`)
      }
      assertSame(evidence.sourceUrl, sourceUrl, `${detailLabel}:${role}.evidenceSummary.sourceUrl`)
      assertSame(evidence.selectionRationale, pages[offset].selectionRationale, `${detailLabel}:${role}.evidenceSummary.selectionRationale`)
      for (const key of ['src', 'alt', 'width', 'height']) assertSame(evidence.shot[key], shot[key], `${detailLabel}:${role}.evidenceSummary.shot.${key}`)
      cardPaths.push(shot.display?.card ?? shot.src)
    }
    assertSame(item.shot?.src, cardPaths[0], `${item.entryId}.shot.src`)
    for (const field of ['width', 'height', 'alt']) assertSame(item.shot[field], pages[0].shot[field], `${item.entryId}.shot.${field}`)
    assertSame(JSON.stringify(item.shots?.map((shot) => shot.src)), JSON.stringify(cardPaths), `${item.entryId}.shots`)

    assertFileHasMetadata(
      path.join(PUBLIC, `site/${item.entryId}.md`),
      { version: release.schemaVersion, releaseId: item.releaseId, revision: item.revision, status: 'APPROVED' },
      `site/${item.entryId}.md`,
    )
  }
  assertPaginatedEndpoints(release, indexById, mode)

  const publicFiles = [
    ...walkFiles(path.join(PUBLIC, 'data')),
    ...walkFiles(path.join(PUBLIC, 'r')),
    ...walkFiles(path.join(PUBLIC, 'site')),
    llmsFile,
  ]
  /* 跟 build-public-data 用同一条判据：查**键**，不查文本。
   *
   * 纯文本 `includes('qa')` 会被真实 URL 点着——`https://convo.app/visitor-qa`
   * 就是这样让整个发布校验失败的。泄漏的定义是「产物里有个叫 qa 的键」，
   * 不是「出现了 qa 这两个字母」。两处门禁必须同口径，否则一个过一个不过。 */
  const FORBIDDEN = ['attemptId', 'curatorId', 'reviewerId', 'qa']
  const META_LINE = new RegExp(`^\\s*(${FORBIDDEN.join('|')})\\s*:`, 'u')
  const findKeyLeaks = (node, trail, out) => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => findKeyLeaks(item, `${trail}[${index}]`, out))
      return
    }
    if (!node || typeof node !== 'object') return
    for (const [key, value] of Object.entries(node)) {
      if (FORBIDDEN.includes(key)) out.push(`${trail}.${key}`)
      findKeyLeaks(value, `${trail}.${key}`, out)
    }
  }

  for (const file of publicFiles) {
    const relative = path.relative(PUBLIC, file)
    const text = fs.readFileSync(file, 'utf8')
    if (file.endsWith('.json')) {
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        fail(`${relative} 不是合法 JSON`)
      }
      const leaks = []
      findKeyLeaks(parsed, '$', leaks)
      if (leaks.length) fail(`${relative} 含内部字段 ${leaks.slice(0, 3).join(', ')}`)
      continue
    }
    for (const line of text.split('\n')) {
      if (META_LINE.test(line)) fail(`${relative} 含内部字段行：${line.trim().slice(0, 60)}`)
    }
  }

  /* 隔离候选按身份判，不按子串判。
   *
   * 旧写法是 `text.includes(candidateId)` 扫每个公开文件，被真实数据点着：
   * 隔离 id `layercake` 是已发布条目 `layercake-graphics` 的子串，导致校验
   * 恒失败。判据见 src/lib/public-release.js 的 quarantinedEndpointPattern。
   * 顺带把这一段的复杂度从 O(隔离数 × 公开文件数) 降到 O(隔离数)。 */
  const publishedLeaks = findPublishedQuarantineLeaks(release.quarantined, [
    ...index.items,
    ...registry.items,
  ])
  if (publishedLeaks.length) {
    fail(`隔离条目出现在公开索引或 registry：${publishedLeaks.join(', ')}`)
  }

  for (const candidate of release.quarantined) {
    const entryId = candidate.entryId
    if (quarantinedEndpointPattern(entryId).test(llmsText)) {
      fail(`隔离条目 ${entryId} 的端点出现在 llms.txt`)
    }
  }

  if (mode === 'production' && index.items.length < 3700) {
    fail(`mode=${mode} approved=${index.items.length}，低于生产发布门槛 3700`)
  }
  if (mode === 'production' && release.quarantined.length) fail('生产发布含未通过审核的 canonical 条目')

  process.stdout.write(
    `[validate-public-release] OK mode=${mode} ${release.releaseId} approved=${release.counts.approvedEntries} quarantined=${release.counts.quarantinedEntries}\n`,
  )
}

try {
  main()
} catch (error) {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
}
