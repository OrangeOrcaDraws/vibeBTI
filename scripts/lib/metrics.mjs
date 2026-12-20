import { createHash } from 'node:crypto'

const DAY = 86_400_000
const POLITE = /\b(?:please|thanks?|thank you|could you|would you|appreciate)\b|请|麻烦|谢谢|辛苦|お願い|ください|ありがとう/iu
const CORRECTION = /\b(?:wrong|incorrect|fix it|try again|you missed|you forgot|redo|revert|stop)\b|不对|错了|重来|撤回|不是说|改回来|違う|やり直|修正して/iu
const BURST = /[!?！？]{2,}/u
const STRUCTURED = /(?:^|\n)\s*(?:#{1,6}\s|[-*]\s|\d+[.)、]\s*|\|.+\|)/u
const CODE_ONLY = /^(?:\s*\[(?:CODE_BLOCK: \d+ lines|STACK_TRACE|PASTED_STACK_TRACE)\]\s*)+$/
const countChars = value => [...value].length
const getText = turn => turn.text ?? turn.rawText ?? ''
const localDate = value => `${value.getFullYear()}-${value.getMonth() + 1}-${value.getDate()}`
const ratio = (count, total) => total ? Math.round(count / total * 10000) / 10000 : 0

export function computeMetrics(turns, { now = Date.now() } = {}) {
  const lengths = []
  const activeDays = new Set()
  const sessions = new Set()
  const harnessBreakdown = Object.create(null)
  const monthly = Object.create(null)
  const hourlyDistribution = Array(24).fill(0)
  let datedTurns = 0
  let recentMonthTurns = 0
  let lastTimestamp = -Infinity
  let latestCodingHour = null
  let short = 0
  let punctuation = 0
  let polite = 0
  let correction = 0
  let structured = 0
  let pasted = 0
  for (const turn of turns) {
    const text = getText(turn)
    const length = countChars(text)
    lengths.push(length)
    harnessBreakdown[turn.harness] = (harnessBreakdown[turn.harness] ?? 0) + 1
    if (turn.sessionId) sessions.add(`${turn.harness}:${turn.sessionId}`)
    short += Number(length < 12)
    punctuation += Number(BURST.test(text))
    polite += Number(POLITE.test(text))
    correction += Number(CORRECTION.test(text))
    structured += Number(STRUCTURED.test(text))
    pasted += Number(CODE_ONLY.test(text))
    if (!Number.isFinite(turn.timestampMs)) continue
    datedTurns++
    const date = new Date(turn.timestampMs)
    const hour = date.getHours()
    const month = `${date.getFullYear()}-${date.getMonth() + 1}`
    hourlyDistribution[hour]++
    monthly[month] = (monthly[month] ?? 0) + 1
    activeDays.add(localDate(date))
    if (turn.timestampMs >= now - 30 * DAY && turn.timestampMs <= now) recentMonthTurns++
    if (turn.timestampMs > lastTimestamp) {
      lastTimestamp = turn.timestampMs
      latestCodingHour = hour
    }
  }
  const totalTurns = turns.length
  const sorted = lengths.sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const medianChars = sorted.length ?
    (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : 0
  const late = hourlyDistribution.slice(0, 6)
  const lateNightCount = late.reduce((sum, count) => sum + count, 0)
  return {
    totalTurns,
    totalSessions: sessions.size,
    activeDays: activeDays.size,
    datedTurns,
    harnessBreakdown: { ...harnessBreakdown },
    hourlyDistribution,
    activeHours: hourlyDistribution.filter(Boolean).length,
    lateNightRatio: ratio(lateNightCount, datedTurns),
    peakLateNightHour: lateNightCount ? late.indexOf(Math.max(...late)) : null,
    latestCodingHour,
    medianChars,
    meanChars: totalTurns ? Math.round(sorted.reduce((sum, length) => sum + length, 0) / totalTurns * 10) / 10 : 0,
    shortCommandRatio: ratio(short, totalTurns),
    punctuationBurstRate: ratio(punctuation, totalTurns),
    politenessRate: ratio(polite, totalTurns),
    harshCorrectionRate: ratio(correction, totalTurns),
    structuredPromptRate: ratio(structured, totalTurns),
    pastedCodeOnlyRate: ratio(pasted, totalTurns),
    multiHarnessCount: Object.keys(harnessBreakdown).length,
    recentMonthTurns,
    peakMonthTurns: Math.max(0, ...Object.values(monthly))
  }
}

export const SAMPLE_LIMIT = 48
export const SAMPLE_CHAR_LIMIT = 180
export const SAMPLE_TOKEN_LIMIT = 4500

// Conservative estimate for a compact JSON payload. Common CJK characters use one estimated token each.
export function estimateTokens(value) {
  const json = typeof value === 'string' ? value : JSON.stringify(value)
  let ascii = 0
  let nonAscii = 0
  let punctuation = 0
  for (const char of json) {
    if (char.codePointAt(0) > 127) nonAscii += char.codePointAt(0) > 0xffff ? 2 : 1
    else if (/[{}[\],:"\\]/.test(char)) punctuation++
    else ascii++
  }
  return nonAscii + punctuation + Math.ceil(ascii / 3.5)
}

// Hints for sampling diversity only. Never infer personality from these labels.
const tasks = [
  ['debug', /报错|卡死|修复|连不上|排查|不生效|故障|\b(?:bug|crash|debug|error)\b|エラー|不具合/i],
  ['writing', /文案|文章|改写|句子|翻译|台词|措辞|标题|\b(?:copywriting|translate|rewrite|essay)\b|翻訳|書き直/i],
  ['visual', /配图|图片|画面|颜色|海报|水印|立绘|头像|构图|画风|视频|封面|排版|\b(?:poster|image|video|layout|illustration)\b|画像|動画/i],
  ['ops', /发布|排期|定时|发帖|评论|回复|安装|配置|部署|上线|\b(?:schedule|publish|install|deploy)\b|投稿|設定/i],
  ['build', /脚本|代码|编程|函数|插件|实现|单测|\b(?:test|implement|script|code|refactor|plugin)\b|実装|コード/i],
  ['research', /调研|搜索|资料|查一下|找一下|对比|分析|评估|复盘|\b(?:research|search|compare|analyze)\b|調査|比較/i],
  ['review', /核对|检查|确认|不对|错了|改一下|验证|\b(?:verify|review|check)\b|確認|修正/i]
]
const timeBand = ms => !Number.isFinite(ms) ? 'unknown' : ['night','morning','afternoon','evening'][Math.floor(new Date(ms).getHours()/6)]
const bump = (map,key) => map.set(key,(map.get(key) ?? 0)+1)
const placeholderOnly = /^(?:\s*\[(?:REDACTED_SECRET|PATH|EMAIL|IP|PHONE|USER|URL|CODE_BLOCK: \d+ lines|STACK_TRACE|PASTED_STACK_TRACE)\]\s*)+$/
export function sampleTurns(turns, {seed = 'default', sanitize = text => text} = {}) {
  const seen = new Set(), pool = [], output = []
  const bins = Array.from({length:5},()=>new Map())
  const groups = new Map()
  for (const turn of turns) {
    const {harness,timestampMs,sessionId} = turn
    const text = getText(turn).trim()
    const norm = text.slice(0,120).normalize('NFKC').replace(/\s+/gu,' ').toLowerCase()
    if (!norm || placeholderOnly.test(text) || seen.has(norm)) continue
    seen.add(norm)
    const date = Number.isFinite(timestampMs) ? localDate(new Date(timestampMs)) : 'unknown'
    const task = tasks.find(([,pattern])=>pattern.test(norm))?.[0] ?? 'other'
    const rank = createHash('sha256').update(JSON.stringify([seed,harness,timestampMs,norm])).digest().readUInt32BE(0)/2**32
    const entry = {turn,task,rank,keys:[sessionId,date,timeBand(timestampMs),task,harness]}
    if (!groups.has(harness)) groups.set(harness,[])
    groups.get(harness).push(entry)
  }
  // Square-root quotas preserve frequent sources without letting them crowd out smaller ones.
  for (const [id,items] of groups) pool.push({id,items,weight:Math.sqrt(items.length)})
  const weights = [1.6,1.25,1.1,1.2]
  const displayed = new Set()
  while (output.length < SAMPLE_LIMIT && pool.length) {
    const next = group => ((bins[4].get(group.id) ?? 0)+0.5)/group.weight
    pool.sort((a,b)=>next(a)-next(b))
    const {items} = pool[0]
    let best = -Infinity, pos = 0
    for (let i=0;i<items.length;i++) {
      const {rank,keys,turn} = items[i]
      let score = rank - (getText(turn).length < 9 ? 1.1 : 0)
      for (let j=0;j<weights.length;j++) {
        if (keys[j] != null && keys[j] !== 'unknown') score += weights[j]/(1+(bins[j].get(keys[j]) ?? 0))
      }
      if (score>best) { best=score; pos=i }
    }
    const {turn,task,keys} = items.splice(pos,1)[0]
    if (!items.length) pool.shift()
    const text = [...sanitize(getText(turn)).trim()].slice(0,SAMPLE_CHAR_LIMIT).join('')
    if (!text || placeholderOnly.test(text) || displayed.has(text)) continue
    displayed.add(text)
    keys.forEach((key,i)=>bump(bins[i],key))
    output.push({harness:turn.harness,timestampMs:turn.timestampMs ?? null,text,task})
  }
  // Trim evenly down to a readable floor, keeping each CJK turn meaningful.
  let estimatedTokens = estimateTokens(output)
  const longest = [...output].sort((a, b) => b.text.length - a.text.length)
  while (estimatedTokens > SAMPLE_TOKEN_LIMIT) {
    let changed = false
    for (const turn of longest) {
      const chars = [...turn.text]
      if (chars.length <= 45) continue
      turn.text = chars.slice(0, Math.max(45, chars.length - 18)).join('').trimEnd()
      changed = true
      estimatedTokens = estimateTokens(output)
      if (estimatedTokens <= SAMPLE_TOKEN_LIMIT) break
    }
    if (!changed) break
  }
  while (estimatedTokens > SAMPLE_TOKEN_LIMIT && output.length) {
    output.pop()
    estimatedTokens = estimateTokens(output)
  }
  const histogram = key => {
    const counts = new Map()
    for (const item of output) bump(counts, key(item))
    return Object.fromEntries(counts)
  }
  return { turns: output, estimatedTokens, coverage: {
    sources:histogram(t=>t.harness), tasks:histogram(t=>t.task),
    days:new Set(output.filter(t=>Number.isFinite(t.timestampMs)).map(t=>localDate(new Date(t.timestampMs)))).size,
    hours:histogram(t=>timeBand(t.timestampMs))
  } }
}
