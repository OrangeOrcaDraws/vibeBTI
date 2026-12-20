#!/usr/bin/env node
import { existsSync, realpathSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { homedir, userInfo } from 'node:os'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { extractUserTurns, HARNESS_IDS, installedHarnesses } from './lib/adapters.mjs'
import { deduplicate, redact } from './lib/redact.mjs'
import { computeMetrics, sampleTurns } from './lib/metrics.mjs'

const DAY = 86_400_000
const SAFE_HARNESS = [...HARNESS_IDS, 'custom']
const EXCLUDED_WORKSPACES = new Set(['workspace', 'workspaces', 'projects', 'repos', 'desktop', 'documents', 'tmp', 'home', 'users'])

function projectNames(workspace) {
  if (typeof workspace !== 'string' || !/^(?:\/|[a-z]:[\\/])/i.test(workspace)) return []
  const parts = workspace.split(/[\\/]/).filter(Boolean)
  if (parts.length < 3) return []
  const homeFolder = parts[0].toLowerCase() === 'users' || parts[0].toLowerCase() === 'home' ? parts[1] : null
  const name = parts.at(-1)
  return name !== homeFolder && !EXCLUDED_WORKSPACES.has(name.toLowerCase()) ? [name] : []
}

export async function prepare(options = {}) {
  const now = options.now ?? Date.now()
  const cutoff = options.days ? now - options.days * DAY : -Infinity
  const collected = []
  const projectSet = new Set()
  const usernames = [basename(options.home ?? homedir())]
  if (!options.home) {
    try { usernames.push(userInfo().username) } catch {}
  }
  const quick = !options.full
  const report = {}, saturated = new Set(), counts = new Map()
  for await (const turn of extractUserTurns({...options,quick,report,saturated})) {
    if (quick && (saturated.has(turn.harness) || turn.rawText.length > 12000)) continue
    for (const project of projectNames(turn.workspace)) projectSet.add(project)
    for (const match of turn.rawText.matchAll(/<cwd>\s*([^<\r\n]+)\s*<\/cwd>/gi)) {
      for (const project of projectNames(match[1].trim())) projectSet.add(project)
    }
    if (options.days && !(Number.isFinite(turn.timestampMs) && turn.timestampMs >= cutoff && turn.timestampMs <= now)) continue
    const { rawText, workspace, ...safeFields } = turn
    const text = redact(rawText, { usernames })
    if (text) {
      collected.push({ ...safeFields, text: quick ? text.slice(0,2048) : text })
      const n = (counts.get(turn.harness) ?? 0) + 1
      counts.set(turn.harness,n)
      if (quick && n >= 512) saturated.add(turn.harness)
    }
  }
  const projects = [...projectSet].sort((a, b) => b.length - a.length || a.localeCompare(b))
  const turns = deduplicate(collected)
  const stats = computeMetrics(turns, { now })
  const common = {
    scan: {mode:quick?'bounded':'full', sources:Object.fromEntries(Object.entries(report).map(([k,v]) =>
      [k,{files:v.files, plannedBytes:v.bytes, partial:v.partial, skipped:v.skipped, turnLimit:saturated.has(k)}]))},
    stats,

    installedHarnesses: (await installedHarnesses(options)).filter(id => !options.only?.length || options.only.includes(id))
  }
  // The private pool stays in memory. Only the selected excerpts leave this closure.
  const cache = new Map()
  return (seed = 'default') => {
    const sample = sampleTurns(turns, {seed, now, sanitize(text) {
      if (!cache.has(text)) cache.set(text, redact(text, {projects, usernames}))
      return cache.get(text)
    }})
    return {...common, sample:sample.turns, sampling:{coverage:sample.coverage, estimatedTokens:sample.estimatedTokens}}
  }
}

export async function collect(options = {}) {
  return (await prepare(options))(options.seed)
}

const HELP = `vibebti collect [--out <file>] [--inspect] [--custom-path <file-or-dir>]
                [--only <harness1,harness2>] [--days <number>] [--cursor-db] [--full]
Default: bounded recent-file sample. --full opts into the slower historical scan.

Reads local user-turn logs and writes redacted JSON. Default: .vibebti-bundle.json.
--inspect prints the redacted bundle without writing a default file.
Use --out - to write JSON to stdout. --cursor-db enables read-only Cursor SQLite.
Harnesses: ${SAFE_HARNESS.join(', ')}.
`

export async function collectCli(args = process.argv.slice(2)) {
  const { values } = parseArgs({
    args,
    options: {
      out: { type: 'string' },
      inspect: { type: 'boolean' },
      full: { type: 'boolean' },
      'custom-path': { type: 'string', multiple: true },
      only: { type: 'string' },
      days: { type: 'string' },
      'cursor-db': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }
    }
  })
  if (values.help) {
    process.stdout.write(HELP)
    return
  }
  const only = values.only?.split(',').map(name => name.trim()) ?? (values['custom-path'] ? ['custom'] : undefined)
  if (values['custom-path'] && !only.includes('custom')) throw new Error('Include custom in --only when passing --custom-path.')
  if (only?.some(name => !SAFE_HARNESS.includes(name))) throw new Error('Unknown harness. See --help.')
  const days = values.days === undefined ? undefined : Number(values.days)
  if (days !== undefined && (!Number.isSafeInteger(days) || days <= 0)) throw new Error('--days must be a positive integer.')
  const bundle = await collect({ full: values.full, only, days, customPaths: values['custom-path'], cursorDb: values['cursor-db'] })
  const json = JSON.stringify(bundle, null, 2) + '\n'
  const out = values.out ?? (values.inspect ? '-' : '.vibebti-bundle.json')
  if (out !== '-') await writeFile(out, json, { mode: 0o600, flag: 'wx' })
  if (out === '-' || values.inspect) process.stdout.write(json)
}

if (import.meta.main ?? (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href)) {
  collectCli().catch(error => {
    // Avoid echoing file paths or log content from lower-level errors.
    console.error(error.code ? `Collection failed (${error.code}).` : error.message)
    process.exitCode = 1
  })
}
