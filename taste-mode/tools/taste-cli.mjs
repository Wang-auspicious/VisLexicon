#!/usr/bin/env node
// Direct local bridge. No service needs to be running before the first call.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const installation = path.join(__dirname, 'installation.json')
const options = fs.existsSync(installation) ? JSON.parse(fs.readFileSync(installation,'utf8')) : {}
const originDefault = process.env.VISLEXICON_ORIGIN || 'https://taste-mode.com'
if (options.root) process.env.TASTE_LIBRARY_ROOT = options.root
if (options.pictures) process.env.TASTE_PICTURES = options.pictures

function resolveServerPath() {
  const candidates = [
    process.env.VISLEXICON_MCP_SERVER,
    path.resolve(__dirname, '../../mcp/server.mjs'),
    options.server,
  ].filter(Boolean)
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  throw new Error(`VisLexicon MCP server.mjs not found. Checked: ${candidates.join(', ')}`)
}

function parseFlags(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token.startsWith('--')) {
      const key = token.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next
        i += 1
      } else {
        flags[key] = true
      }
    } else {
      positional.push(token)
    }
  }
  return { positional, flags }
}

async function callMcp(method, params) {
  const serverPath = resolveServerPath()
  const origin = originDefault
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [serverPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, VISLEXICON_ORIGIN: origin, TASTE_MCP_DISABLE_JEV:'1', TASTE_MCP_DISABLE_TELEMETRY:'1' },
      windowsHide: true,
    })
    let buf = ''
    let stderr = ''
    const timer = setTimeout(() => {
      proc.kill()
      reject(new Error(`MCP timeout after 25s (${method}). stderr=${stderr.slice(0, 300)}`))
    }, 25000)

    proc.stderr.on('data', (d) => { stderr += d.toString('utf8') })
    proc.on('error', (err) => { clearTimeout(timer); reject(err) })
    proc.stdout.setEncoding('utf8')
    proc.stdout.on('data', (chunk) => {
      buf += chunk
      const lines = buf.split('\n')
      buf = lines.pop()
      for (const line of lines) {
        if (!line.trim()) continue
        let msg
        try { msg = JSON.parse(line) } catch { continue }
        if (msg.id === 1) {
          proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method, params })}\n`)
        } else if (msg.id === 2) {
          clearTimeout(timer)
          proc.kill()
          if (msg.error) return reject(new Error(msg.error.message || JSON.stringify(msg.error)))
          resolve(msg.result)
        }
      }
    })
    proc.stdin.write(`${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'taste-cli', version: '1.0.0' } },
    })}\n`)
  })
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const { positional, flags } = parseFlags(rest)
  const limit = flags.limit ? Number(flags.limit) : undefined

  if (!cmd || cmd === 'help' || cmd === '--help') {
    console.log('Usage: node taste-cli.mjs <map|find|plan|get|make|apply|tools|scout|sites|atlas|components|call> [args] [--limit N] [--scope S] [--locale L]')
    process.exit(0)
  }

  if (cmd === 'tools') {
    const res = await callMcp('tools/list', {})
    console.log(JSON.stringify((res.tools || []).map((t) => ({ name: t.name, description: t.description })), null, 2))
    return
  }

  if (cmd === 'make' || cmd === 'apply') {
    const target=pathToFileURL(path.join(path.dirname(resolveServerPath()),'export-resource.mjs')).href
    const { exportResource } = await import(target)
    const apply = cmd==='apply'
    const [id, second, third, fourth, ...more]=positional
    if(!apply && fourth)throw Error('Use make ID output [settings.json]')
    const result=await exportResource(id,apply?third:second,{
      photo:apply?second:null,edit:apply?(fourth==='-'?null:fourth):third,more:apply?more:[],
    })
    console.log(JSON.stringify(result,null,2))
    return
  }

  let toolName
  let toolArgs
  if (cmd === 'map') {
    toolName='taste_library_map'
    toolArgs={}
  } else if (cmd === 'find' || cmd === 'plan') {
    const [section,...words]=positional
    const scope = flags.scope || section || 'all'
    const queries = flags.scope ? positional : words
    toolName=cmd==='find'?'taste_library_search':'taste_library_plan'
    toolArgs=cmd==='plan'
      ? {scope,sections:queries,limit:limit||4}
      : {scope,query:queries.join(' '),limit:limit||8,format:flags.format,group:flags.group,diverse:!flags.variants}
  } else if (cmd === 'get') {
    toolName='taste_library_get'
    toolArgs={id:positional[0],scope:flags.scope||'all',locale:flags.locale||'zh',includeCode:!flags.brief}
  } else if (cmd === 'scout') {
    toolName = 'taste_smart_search'
    toolArgs = {
      query: positional.join(' '),
      scope: flags.scope || 'all',
      limit: limit || 12,
      retrieval_mode: flags.mode || 'llm_candidates',
    }
  } else if (cmd === 'sites') {
    toolName = 'vislexicon_search_sites'
    const queries = positional.length > 1 ? positional : [positional[0] || '']
    toolArgs = {
      queries,
      limit: limit || 10,
      ...(flags.category ? { category: flags.category } : {}),
      ...(flags.style ? { style: flags.style } : {}),
    }
  } else if (cmd === 'atlas') {
    toolName = 'vislexicon_search_atlas'
    toolArgs = { queries: positional.length > 1 ? positional : [positional[0] || ''], limit: limit || 10 }
  } else if (cmd === 'components') {
    toolName = 'vislexicon_search_components'
    toolArgs = { queries: positional.length > 1 ? positional : [positional[0] || ''], limit: limit || 10 }
  } else if (cmd === 'call') {
    toolName = positional[0]
    toolArgs = positional[1] ? JSON.parse(positional[1]) : {}
  } else {
    throw new Error(`Unknown command: ${cmd}`)
  }

  const result = await callMcp('tools/call', { name: toolName, arguments: toolArgs })
  const text = result?.content?.[0]?.text
  if(result?.isError)throw Error(text || 'Tool unavailable')
  if (text) {
    try {
      console.log(JSON.stringify(JSON.parse(text), null, 2))
    } catch {
      console.log(text)
    }
  } else {
    console.log(JSON.stringify(result, null, 2))
  }
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
