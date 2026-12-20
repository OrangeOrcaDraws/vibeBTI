import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { open, readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import * as zlib from 'node:zlib'

const JSONL = /\.jsonl(?:\.zst(?:d)?)?$/i
const CUSTOM = /\.(?:jsonl|json|md|txt)$/i
const COMPRESSED = /\.zst(?:d)?$/i
const MAX_DOCUMENT_BYTES = 64 * 1024 * 1024
const MAX_SCAN_DEPTH = 8
const MAX_FILES_PER_HARNESS = 5000
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', 'venv', '__pycache__', 'dist', 'build', 'target', 'media', 'browser_sandbox', 'scratch', 'Library', 'Applications'])
const HUMAN = /^(?:user|human|prompt|user_input|user_message|user\/message|user_prompt|1)$/i
const OTHER = /^(?:assistant|agent|model|bot|system|tool|tool_result|developer|reasoning|thinking|2)$/i

function textOf(value) {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join('\n')
  if (!value || typeof value !== 'object') return ''
  if (value.type && !/^(?:text|input_text|user|human|prompt|1)$/i.test(value.type)) return ''
  return textOf(value.text ?? value.content ?? value.message)
}

function promptOf(record) {
  for (const field of ['displayContent', 'display', 'text', 'message', 'prompt', 'content']) {
    const value = textOf(record[field])
    if (value.trim()) return value
  }
  return ''
}

function timestamp(value) {
  if (value == null || value === '') return null
  const numeric = Number(value)
  const date = Number.isFinite(numeric)
    ? numeric * (Math.abs(numeric) < 1e11 ? 1000 : 1)
    : Date.parse(value)
  return Number.isFinite(date) && Math.abs(date) <= 8.64e15 ? date : null
}

function timestampOf(record) {
  if (!record) return null
  if (Number.isFinite(record.timestampMs)) return record.timestampMs
  return timestamp(record.timestamp ?? record.ts ?? record.created_at ??
    record.createdAt ?? record.time ?? record.date)
}

async function exists(file) {
  try { return await stat(file) } catch { return null }
}

async function* files(root, matcher, depth = 0, state = { count: 0 }) {
  if (state.quick && (++state.directories > 5000 || performance.now() > state.until)) return
  if (depth > MAX_SCAN_DEPTH || state.count >= MAX_FILES_PER_HARNESS) return
  const match = matcher instanceof RegExp ? path => matcher.test(path) : matcher
  const info = await exists(root)
  if (!info) return
  if (info.isFile()) {
    if (match(root)) {
      state.count++
      yield root
    }
    return
  }
  if (!info.isDirectory()) return
  let entries
  try { entries = await readdir(root, { withFileTypes: true }) } catch { return }
  for (const entry of entries.sort((a, b) => state.quick ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name))) {
    if (state.count >= MAX_FILES_PER_HARNESS || (state.quick && (state.count >= 1200 || performance.now() > state.until))) return
    const path = join(root, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || (state.quick && entry.name === 'subagents')) continue
      yield* files(path, match, depth + 1, state)
    } else if (entry.isFile() && match(path)) {
      state.count++
      yield path
    }
  }
}

const MiB = 1024 * 1024

// Rank metadata first. Only open recent candidates, with separate budgets per tool.
async function* candidates(definitions, state, harness) {
  const list = []
  for (const [root, match, group] of definitions) {
    for await (const file of files(root, match, 0, state)) {
      if (!state.quick) { yield {file, group}; continue }
      const info = await exists(file)
      if (!info?.size) continue
      if (harness === 'antigravity' && basename(file) === 'transcript.jsonl' &&
          (await exists(join(dirname(file), 'transcript_full.jsonl')))?.size) continue
      list.push({file, group, size:info.size, time:info.mtimeMs})
    }
  }
  list.sort((a,b) => b.time-a.time)
  // Reserve the first few slots for recent activity, then alternate days.
  // Modification date is only a scheduling hint. Turn timestamps decide eligibility.
  const days = new Map()
  const ordered = list.slice(0, 8)
  for (const item of list.slice(8)) {
    const day = new Date(item.time).toDateString()
    if (!days.has(day)) days.set(day, [])
    days.get(day).push(item)
  }
  for (let i=0; ordered.length < list.length; i++) {
    for (const group of days.values()) if (group[i]) ordered.push(group[i])
  }
  for (const item of ordered) {
    if (state.saturated.has(harness)) break
    if (state.files >= 48 || state.bytes >= 24*MiB || performance.now() > state.until + 3000) break
    const limit = Math.min(24*MiB-state.bytes, /\.jsonl$/i.test(item.file) ? (item.group === 'history' ? 2*MiB : 768*1024) : 4*MiB)
    if (item.size > limit && !/\.jsonl$/i.test(item.file)) { state.skipped++; continue }
    state.files++
    state.bytes += Math.min(limit,item.size)
    if (item.size > limit) state.partial++
    yield {...item, limit}
  }
}

async function* boundedRows(file, size, limit) {
  let fd
  try {
    fd = await open(file,'r')
    // Keep the opening request and the newest follow-ups. Never parse a split row.
    const head = Math.min(256*1024, Math.floor(limit/4))
    const ranges = size <= limit ? [[0,size]] : [[0,head],[size-limit+head,limit-head]]
    for (const [start,length] of ranges) {
      const buf = Buffer.alloc(length)
      const {bytesRead} = await fd.read(buf,0,length,start)
      let data = buf.subarray(0,bytesRead)
      if (COMPRESSED.test(file)) data = zlib.zstdDecompressSync(data,{maxOutputLength:8*MiB})
      if (!JSONL.test(file)) { yield JSON.parse(data.toString()); return }
      let pos = start ? data.indexOf(10)+1 : 0
      if (start && !pos) continue
      while (pos < data.length) {
        let end = data.indexOf(10,pos)
        if (end < 0) {
          if (ranges.length > 1 && !start) break
          end = data.length
        }
        if (end-pos <= 256*1024) {
          try { yield JSON.parse(data.toString('utf8',pos,end)) } catch {}
        }
        pos=end+1
      }
    }
  } catch { /* Missing, rotating, oversized or unsupported log. */ }
  finally { await fd?.close() }
}

async function document(file) {
  const info = await exists(file)
  if (!info?.isFile() || info.size > MAX_DOCUMENT_BYTES) return ''
  try {
    const data = await readFile(file)
    if (!COMPRESSED.test(file)) return data.toString('utf8')
    return zlib.zstdDecompressSync?.(data, { maxOutputLength: MAX_DOCUMENT_BYTES })?.toString('utf8') ?? ''
  } catch { return '' }
}

async function* rows(file) {
  if (!JSONL.test(file)) {
    try { yield JSON.parse(await document(file)) } catch {}
    return
  }
  const lines = COMPRESSED.test(file)
    ? (await document(file)).split('\n')
    : createInterface({ input: createReadStream(file), crlfDelay: Infinity })
  try {
    for await (const line of lines) {
      try { yield JSON.parse(line) } catch {}
    }
  } catch {
    // A live harness can move or rotate a log during the scan.
  }
}

const roleFields = ['role', 'speaker', 'sender', 'author', 'source', 'type']
const collectionFields = ['messages', 'logs', 'entries', 'turns', 'history', 'events', 'items', 'sessions', 'data', 'conversation', 'conversations', 'records', 'transcript']

function* generic(record) {
  if (Array.isArray(record)) {
    for (const item of record) yield* generic(item)
    return
  }
  if (!record || typeof record !== 'object') return
  const roles = roleFields.map(key => record[key]?.role ?? record[key]?.type ?? record[key])
  if (roles.some(role => OTHER.test(role))) return
  if (roles.some(role => HUMAN.test(role))) {
    yield { rawText: promptOf(record), timestampMs: timestampOf(record) }
    return
  }
  for (const key of collectionFields) yield* generic(record[key])
}

function* gemini(record) {
  if (Array.isArray(record)) {
    for (const item of record) yield* gemini(item)
    return
  }
  if (!record || typeof record !== 'object') return
  if (record.type === 'user' || record.role === 'user') {
    yield { rawText: promptOf(record), timestampMs: timestampOf(record) }
    return
  }
  for (const key of ['messages', 'logs', 'entries', 'data']) yield* gemini(record[key])
}

function* humanSections(text) {
  const heading = /^(?:#{1,6}\s*)?(user|human|prompt|我|assistant|model|system|tool)(?=\s*[:：]|\s*$)\s*(?:[:：]\s*)?(.*)$/i
  const prefix = /^(Q|A)\s*[:：]\s*(.*)$/i
  const aider = /^####\s+(.*)$/
  const date = /^#\s+(\d{4}-\d{2}-\d{2})(?:\s|$)/
  let pending
  let time = null
  let marked = false
  let fence = ''
  for (const line of text.split(/\r?\n/)) {
    const fenceMark = /^(?:\s*)(`{3,}|~{3,})/.exec(line)?.[1]
    const match = !fence && (date.exec(line) || heading.exec(line) || prefix.exec(line) || aider.exec(line) ||
      (time != null ? /^\+\s+(.*)$/.exec(line) : null))
    if (match) {
      marked = true
      if (pending) yield { rawText: pending.join('\n'), timestampMs: time }
      pending = undefined
      if (date.test(line)) time = timestamp(match[1])
      else if (heading.test(line) || prefix.test(line)) {
        if (!/^(?:assistant|model|system|tool|a)$/i.test(match[1])) pending = [match[2]]
      } else pending = [match[1]]
    } else if (pending) pending.push(line)
    if (fenceMark && (!fence || fenceMark[0] === fence[0] && fenceMark.length >= fence.length)) {
      fence = fence ? '' : fenceMark
    }
  }
  if (pending) yield { rawText: pending.join('\n'), timestampMs: time }
  if (!marked) {
    for (const paragraph of text.split(/\r?\n\s*\r?\n/)) yield { rawText: paragraph, timestampMs: null }
  }
}

function roots(options) {
  const home = options.home ?? homedir()
  const env = options.env ?? process.env
  const claude = env.CLAUDE_CONFIG_DIR || join(home, '.claude')
  const codex = env.CODEX_HOME || join(home, '.codex')
  const gemini = join(home, '.gemini')
  return {
    claude, codex,
    opencode: env.OPENCODE_DB || join(env.XDG_DATA_HOME || join(home, '.local', 'share'), 'opencode', 'opencode.db'),
    claudeProjects: [join(claude, 'projects'), join(home, '.config', 'claude', 'projects')],
    agy: [...new Set([
      ...['antigravity', 'antigravity-cli', 'antigravity-ide'].map(name => join(gemini, name, 'brain')),
      ...(env.ANTIGRAVITY_DATA_DIR ? [join(env.ANTIGRAVITY_DATA_DIR, 'brain'), env.ANTIGRAVITY_DATA_DIR] : [])
    ])],
    gemini: join(env.GEMINI_CLI_HOME || gemini, 'tmp'),
    cursor: join(home, '.cursor', 'projects'),
    cursorDbs: [
      join(home, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
      join(env.XDG_CONFIG_HOME || join(home, '.config'), 'Cursor', 'User', 'globalStorage', 'state.vscdb'),
      ...(env.APPDATA ? [join(env.APPDATA, 'Cursor', 'User', 'globalStorage', 'state.vscdb')] : [])
    ],
    pi: [env.PI_AGENT_DIR || join(home, '.pi', 'agent', 'sessions'), join(home, '.omp', 'agent', 'sessions')],
    dsh: join(env.DSH_HOME || join(home, '.dsh'), 'sessions')
  }
}

export const HARNESS_IDS = ['claude-code', 'codex', 'antigravity', 'gemini-cli', 'cursor', 'pi', 'dsh', 'opencode']

export async function installedHarnesses(options = {}) {
  const paths = roots(options)
  const candidates = [
    [paths.claude, ...paths.claudeProjects], [paths.codex], paths.agy,
    [paths.gemini], [paths.cursor, ...paths.cursorDbs], paths.pi, [paths.dsh], [paths.opencode]
  ]
  const present = await Promise.all(candidates.map(async list => (await Promise.all(list.map(exists))).some(Boolean)))
  return HARNESS_IDS.filter((_, index) => present[index])
}

const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 24)

function turn(harness, file, data, workspace = '') {
  if (typeof data.rawText !== 'string' || !data.rawText.trim() || /^\s*\/[\w-]+(?:\s+[^\n]*)?\s*$/.test(data.rawText)) return null
  const workspacePath = typeof workspace === 'string' ? workspace : ''
  return {
    harness,
    sessionId: hash(file),
    timestampMs: data.timestampMs ?? null,
    rawText: data.rawText,
    workspaceHash: workspacePath ? hash(workspacePath) : null,
    workspace: workspacePath
  }
}

async function* cursorDatabase(file) {
  if (!(await exists(file))?.isFile()) return
  let db
  try {
    const { DatabaseSync } = await import('node:sqlite')
    db = new DatabaseSync(file, { readOnly: true })
    db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=100;')
    const users = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ? AND length(value) <= 262144 LIMIT 1')
    const composers = db.prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'composerData:%' AND length(value) <= 4194304 LIMIT 200")
    for (const { key, value } of composers.iterate()) {
      try {
        const composer = JSON.parse(value)
        const id = key.slice('composerData:'.length)
        const headers = composer.fullConversationHeadersOnly ?? composer.conversation ?? []
        for (const header of headers.slice(0, 2000)) {
          if (header.type !== 1 && header.type !== 'user' && header.role !== 'user') continue
          const bubbleId = header.bubbleId ?? header.id
          const row = bubbleId && users.get(`bubbleId:${id}:${bubbleId}`)
          const bubble = row ? JSON.parse(row.value) : header
          const item = turn('cursor', `${file}:${id}`, {
            rawText: promptOf(bubble), timestampMs: timestampOf(bubble) ?? timestampOf(header) ??
              timestamp(composer.lastUpdatedAt ?? composer.createdAt)
          })
          if (item) yield item
        }
      } catch {}
    }
  } catch {
    // SQLite may be unavailable, absent or locked by a live Cursor session.
  } finally { db?.close() }
}

function userRecord(harness, group, row) {
  if (!row || typeof row !== 'object') return null
  if (harness === 'claude-code') {
    if (group === 'history') return row.display
    if (row.type === 'user' && !row.isMeta && !row.isSidechain && row.message?.role !== 'assistant') {
      return textOf(row.message?.content)
    }
  }
  if (harness === 'codex') {
    if (group === 'history') return row.text
    if (row.type === 'response_item' && row.payload?.role === 'user') {
      const blocks = row.payload.content
      if (!Array.isArray(blocks)) return textOf(blocks)
      return blocks.map(textOf).filter(text => text && !/^\s*</.test(text)).join('\n')
    }
    if (row.type === 'event_msg' && row.payload?.type === 'user_message') return row.payload.message
  }
  if (harness === 'antigravity' && row.type === 'USER_INPUT' && (!row.source || row.source === 'USER_EXPLICIT')) return textOf(row.content)
  if (harness === 'pi' && row.type === 'message' && row.message?.role === 'user') return textOf(row.message.content)
  if (harness === 'dsh') {
    const payload = row.data ?? row.payload ?? row
    if (HUMAN.test(row.type ?? row.event) && !OTHER.test(payload.role)) return promptOf(payload)
    if (row.type === 'message' && (row.message ?? payload)?.role === 'user') return promptOf(row.message ?? payload)
  }
  return null
}

export async function* extractUserTurns(options = {}) {
  const paths = roots(options)
  const only = typeof options.only === 'string' ? options.only.split(',') : options.only
  const wanted = id => !only?.length || only.includes(id)
  const agyMatch = file => /[/\\]\.system_generated[/\\]logs[/\\]transcript(?:_full)?\.jsonl$/.test(file)
  const groups = {
    'claude-code': [
      [join(paths.claude, 'history.jsonl'), JSONL, 'history'],
      ...paths.claudeProjects.map(path => [path, JSONL])
    ],
    codex: [
      ...['history.jsonl', 'history/history.jsonl'].map(path => [join(paths.codex, path), JSONL, 'history']),
      [join(paths.codex, 'sessions'), file => /^rollout-/.test(basename(file)) && JSONL.test(file)],
      [join(paths.codex, 'archived_sessions'), JSONL]
    ],
    antigravity: paths.agy.map(path => [path, agyMatch]),
    'gemini-cli': [[paths.gemini, file => /[/\\]logs\.json$|[/\\]chats[/\\]session-[^/\\]+\.jsonl?$/.test(file)]],
    cursor: [[paths.cursor, file => /[/\\]agent-transcripts[/\\]/.test(file) && JSONL.test(file)]],
    pi: paths.pi.map(path => [path, JSONL]),
    dsh: [[paths.dsh, file => /^session/.test(basename(file)) && JSONL.test(file)]],
    custom: (options.customPaths ?? []).map(path => [resolve(path), file => CUSTOM.test(file)])
  }
  for (const [harness, definitions] of Object.entries(groups)) {
    if (!wanted(harness)) continue
    const seenFiles = new Set()
    const ids = new Set()
    const scanState = { count:0, directories:0, files:0, bytes:0, skipped:0, partial:0, quick:options.quick, saturated:options.saturated ?? new Set(), until:performance.now()+1500 }
    if (options.report && definitions.length) options.report[harness] = scanState
    for await (const {file,group,size,limit} of candidates(definitions,scanState,harness)) {
        if (options.saturated?.has(harness)) break
        if (seenFiles.has(file)) continue
        seenFiles.add(file)
        if (!options.quick && harness === 'antigravity' && basename(file) === 'transcript.jsonl' &&
            (await exists(join(dirname(file), 'transcript_full.jsonl')))?.size) continue
        if (harness === 'custom' && /\.(md|txt)$/i.test(file)) {
          for (const data of humanSections(await document(file))) {
            const item = turn(harness, file, data)
            if (item) yield item
          }
          continue
        }
        let workspace = ''
        let time = null
        const reported = new Map()
        for await (const row of (options.quick ? boundedRows(file,size,limit) : rows(file))) {
          if (options.saturated?.has(harness) || (options.quick && performance.now() > scanState.until + 3000)) break
          if (!row || typeof row !== 'object') continue
          const context = row.type === 'session_meta' || row.type === 'turn_context' ? row.payload : row
          workspace = context?.cwd ?? context?.project ?? workspace
          if (row.type === 'session' || row.type === 'session_meta') time = timestampOf(context) ?? time
          if (harness === 'gemini-cli' || harness === 'cursor' || harness === 'custom') {
            for (const data of (harness === 'gemini-cli' ? gemini(row) : generic(row))) {
              const item = turn(harness, file, data, workspace)
              if (item) yield item
            }
            continue
          }
          const rawText = userRecord(harness, group, row)
          if (!rawText) continue
          const item = turn(harness, file, { rawText, timestampMs: timestampOf(row) ?? timestampOf(row.message) ?? time }, workspace)
          if (!item) continue
          if (harness === 'pi' && row.id) {
            if (ids.has(row.id)) continue
            ids.add(row.id)
          }
          if (harness === 'codex' && group !== 'history') {
            const key = hash(item.rawText)
            const prior = reported.get(key)
            if (prior && prior.type !== row.type && item.timestampMs != null &&
                prior.time != null && Math.abs(item.timestampMs - prior.time) <= 5000) continue
            reported.set(key, { time: item.timestampMs, type: row.type })
          }
          yield item
        }
      }
  }
  if (wanted('opencode')) yield* openCodeDatabase(paths.opencode, options.quick)
  if (options.cursorDb && wanted('cursor')) {
    for (const file of typeof options.cursorDb === 'string' ? [options.cursorDb] : paths.cursorDbs) {
      yield* cursorDatabase(file)
    }
  }
}

// OpenCode MessageV2. Read only user text from top-level sessions.
async function* openCodeDatabase(file, quick) {
  if (!(await exists(file))?.isFile()) return
  let db
  try {
    const { DatabaseSync } = await import('node:sqlite')
    db = new DatabaseSync(file, { readOnly: true })
    db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=150;')
    const parts = db.prepare(`
      SELECT m.id, m.session_id, m.time_created, s.directory,
             json_extract(p.data,'$.text') AS text
      FROM ${quick ? "(SELECT * FROM message ORDER BY rowid DESC LIMIT 3000)" : "message"} m JOIN session s ON s.id=m.session_id
      JOIN part p ON p.message_id=m.id AND p.session_id=m.session_id
      WHERE s.parent_id IS NULL
        AND json_extract(iif(json_valid(m.data),m.data,'{}'),'$.role')='user'
        AND CASE WHEN length(p.data)<=262144 AND json_valid(p.data)
          THEN json_extract(p.data,'$.type')='text'
            AND NOT coalesce(json_extract(p.data,'$.synthetic'),0)
            AND NOT coalesce(json_extract(p.data,'$.ignored'),0)
            AND json_type(p.data,'$.text')='text' ELSE 0 END
      ORDER BY m.time_created, m.id, p.id`)
    let prev
    function flush() {
      return turn('opencode', file + ':' + prev.session_id,
        {rawText: prev.text, timestampMs: timestamp(prev.time_created)}, prev.directory)
    }
    for (const row of parts.iterate()) {
      if (prev?.id === row.id && prev.text.length > 12000 && quick) continue
      if (prev?.id === row.id) prev.text += '\n' + row.text
      else {
        if (prev) { const item = flush(); if (item) yield item }
        prev = row
      }
    }
    if (prev) { const item = flush(); if (item) yield item }
  } catch {
    console.error('OpenCode history could not be read. Check SQLite support, database format or lock.')
  } finally { db?.close() }
}
