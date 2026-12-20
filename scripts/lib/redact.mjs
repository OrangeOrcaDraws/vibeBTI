import { createHash } from 'node:crypto'

const USER_ENVELOPES = 'USER_REQUEST|USER_INPUT'
const PRIVATE_ENVELOPES = 'environment_context|system[-_]reminder|system[-_]message|additional[-_]metadata|system[-_]instructions?|user[-_]instructions?|developer[-_]message|tool[-_]results?|tool[-_]response|permissions[-_]instructions|skills[-_]instructions|sandbox[-_]permissions|multi_agent_role|multi_agent_mode'
const privateElement = new RegExp(`<(${PRIVATE_ENVELOPES})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, 'gi')
const openPrivateElement = new RegExp(`<(?:${PRIVATE_ENVELOPES})\\b[^>]*>[\\s\\S]*$`, 'i')
const userTag = new RegExp(`<\\/?(?:${USER_ENVELOPES})\\b[^>]*>`, 'gi')
const escapedSystemTags = /&lt;(\/?(?:USER_REQUEST|USER_INPUT|environment_context|system[-_]reminder|system[-_]message|additional[-_]metadata|permissions[-_]instructions))\s*&gt;/gi

const BOILERPLATE_PREFIXES = [
  /^\s*(?:今天是|现在是)(?:每日|每周|每月).{0,100}任务[。.:：\s]+请按(?:以下|下列)/,
  /^\s*Analyzed [^\n]+:\s*L\d+(?:-\d+)?\s+Analyzed /i,
  /^\s*(?:>>>\s*APPROVAL REQUEST|Codex could not read the local image|Edit this image \(local edit only\)|Inspect this plugin project \(read-only)/i,
  /^\s*你是\s*[`"']?(?:producer|reviewer|copywriter|auditor|specialist|researcher)[`"']?(?=[。，\s（(:：]|$)/i,
  /^\s*(?:# .*精修单|现在是每周.{0,45}只读巡检任务)/,
  /^\s*#.*(?:制作任务书|交给子代理|交 producer)/i,
  /^\s*(?:Automation:|<task-notification>|<teammate-message|<local-command-caveat>)/i,
  /^\s*# AGENTS\.md instructions\b/i,
  /^\s*You are (?:a newly spawned child agent|now a newly spawned child agent|performing offline background)\b/i,
  /^\s*The following is the Codex agent history\b/i,
  /^\s*# (?:Files|Applications) mentioned by the user:/i,
  /^\s*<(?:task-notification|command-name|command-message|local-command-stdout)\b/i,
  /^\s*This session is being continued from a previous conversation\b/i,
  /^\s*Time sampled while preparing turn\b/i,
  /^\s*Owner message \(quoted data\):/i,
  /^\s*\[\d+\]\s*(?:assistant|tool\s+exec\s+call|user|system)\b/i,
]

function stripEnvelopes(text) {
  let source = text.split(/<USER_SETTINGS_CHANGE>/i,1)[0].replace(escapedSystemTags, '<$1>')
  let previous
  do {
    previous = source
    source = source.replace(privateElement, '\n')
  } while (source !== previous)
  source = source.replace(openPrivateElement, '\n').replace(userTag, '')
  if (BOILERPLATE_PREFIXES.some(pattern => pattern.test(source))) return ''
  return source
}

function stripCode(text) {
  const blocks = text.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*(?:\n|$)([\s\S]*?)(?:^[ \t]*\1[`~]*[ \t]*(?=\n|$)|$(?![\s\S]))/gm,
    (_, fence, body) => `[CODE_BLOCK: ${body.trimEnd() ? body.trimEnd().split('\n').length : 0} lines]`)
  const traces = blocks.replace(/^[ \t]*(?:Traceback \(most recent call last\):|(?:\w*Error|\w*Exception):[^\n]*(?=\n\s+at ))(?:[^\n]*\n)(?:(?:\s+(?:at |File |\^|\S)|(?:\w*Error|\w*Exception):)[^\n]*(?:\n|$)){2,}/gm, '[STACK_TRACE]\n')
  if (traces.length <= 3000) return traces
  const lines = traces.split('\n')
  const technical = line => /^(?:\s*(?:[{}[\];]+|(?:const|let|var|import|export|def|class|return|function)\s|at\s+\S+\(|File\s+"|\|[\s+-])|[+-](?!\s)|@@|diff --git)/.test(line) ||
    (line.length > 30 && (line.match(/[{}()[\];=<>]/g)?.length ?? 0) / line.length > .12)
  if (lines.filter(technical).length < 5 && (traces.match(/[{}()[\];=<>]/g)?.length ?? 0) / traces.length < .10) return traces
  const kept = []
  let body = false
  for (const line of lines) {
    if (technical(line) || line.length > 1000) {
      if (!body) kept.push('[PASTED_STACK_TRACE]')
      body = true
    } else {
      kept.push(line)
      body = false
    }
  }
  return kept.join('\n')
}

function entropy(value) {
  const counts = new Map()
  for (const character of value) counts.set(character, (counts.get(character) ?? 0) + 1)
  let bits = 0
  for (const count of counts.values()) {
    const probability = count / value.length
    bits -= probability * Math.log2(probability)
  }
  return bits
}

const SECRET = '[REDACTED_SECRET]'
const knownSecrets = [
  /\b(?:sk-(?:[\w-]*?)[\w-]{12,}|gh[pousr]_[\w-]{12,}|github_pat_[\w-]{12,}|AKIA[A-Z0-9]{16}|ASIA[A-Z0-9]{16}|AIza[\w-]{20,}|xox[baprs]-[\w-]{12,})\b/g,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g,
  /\b(?:Bearer|Basic)\s+[\w.~+/=-]{8,}/gi,
  /\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis(?:s)?|mssql|amqp(?:s)?):\/\/[^\s`'"<>]+/gi,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(?:api[-_ ]?key|access[-_ ]?token|secret[-_ ]?key|client[-_ ]?secret|password|passwd)\s*[:=]\s*(?:"[^"\n]+"|'[^'\n]+'|[^\s,;`<>{}\[\]]{4,})/gi,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
]

const email = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu
const ipv4 = /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g
const phone = /(?<!\w)(?:\+\d{1,3}[- .]?)?(?:\(\d{2,4}\)[- .]?|\d{2,4}[- .])\d{3,4}[- .]?\d{3,4}(?!\w)|(?<!\w)\+?\d{10,15}(?!\w)/g
const absolutePath = /(?:file:\/{2,})?(?:(?<![\w:/])(?:~\/|\/(?!\/)(?=(?:[\w.%+-]+\/|\p{L}+\/)))|(?<![\w])(?:[a-z]:[\\/]|\\\\))[^\n\r\t<>"'`\]}),;!?，。；！？、）】]+/giu

export function redact(text, { projects = [], usernames = [] } = {}) {
  let result = stripEnvelopes(String(text ?? '')).replace(/^\s*\/(?:clear|compact|exit|quit|help|model|resume|reset|new|status|init|config)(?:[^\n]*)$/gim, '')
  result = stripCode(result)
  result = result.replace(/https?:\/\/[^\s<>"'`]+/giu, '[URL]')
    .replace(/\bBearer\s+[\w.+\/=~-]+/gi, SECRET)
  for (const pattern of knownSecrets) result = result.replace(pattern, SECRET)
  // Paths precede generic entropy filtering so hashes within paths cannot interrupt a match.
  result = result.replace(absolutePath, '[PATH]').replace(email, '[EMAIL]').replace(ipv4, '[IP]').replace(phone, '[PHONE]')
  result = result.replace(/(?<![\p{L}\p{N}_])[\p{L}\p{N}_+\-/=]{24,}(?![\p{L}\p{N}_])/gu, token =>
    /[\x00-\x7f]/.test(token) && entropy(token) > 4.2 ? SECRET : token)
  for (const [index, project] of projects.entries()) {
    if (typeof project !== 'string' || project.length < 2) continue
    const name = project.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const suffix = index < 26 ? String.fromCharCode(65 + index) : String(index + 1)
    const bounded = /^[a-z0-9_]+$/i.test(project)
      ? `(?<![a-z0-9_])${name}(?![a-z0-9_])`
      : name
    result = result.replace(new RegExp(bounded, 'giu'), `Project-${suffix}`)
  }
  for (const username of usernames) {
    if (!username || username.length < 2) continue
    const name = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${name}(?![\\p{L}\\p{N}_])`, 'giu'), '[USER]')
  }
  return result.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim()
}

export function deduplicate(turns) {
  const sorted = [...turns].sort((a, b) => (a.timestampMs ?? Infinity) - (b.timestampMs ?? Infinity))
  const recent = new Map()
  const undated = new Set()
  return sorted.filter(turn => {
    const raw = turn.dedupText ?? turn.text ?? turn.rawText
    if (typeof raw !== 'string') return false
    const normalized = raw.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
    if (!normalized) return false
    const key = createHash('sha256').update(normalized).digest('base64url')
    if (turn.timestampMs == null) {
      const id = `${turn.harness}:${turn.sessionId ?? ''}:${key}`
      if (undated.has(id)) return false
      undated.add(id)
      return true
    }
    const prior = recent.get(key)
    if (prior && turn.timestampMs - prior.timestampMs <= 5000 &&
        (prior.harness !== turn.harness || prior.sessionId !== turn.sessionId)) return false
    recent.set(key, turn)
    return true
  })
}
