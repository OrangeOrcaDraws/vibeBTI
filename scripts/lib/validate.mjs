import { wrap } from './template.mjs'
import { getArchetype } from './archetypes.mjs'
import { redact } from './redact.mjs'

export function validateVerdict(verdict, modes, lang, noQuotes = false) {
  const { stats } = verdict
  if (verdict.lang !== lang) throw Error('Write the verdict in the requested language first.')
  if (!Number.isInteger(stats?.totalTurns) || stats.totalTurns < 20) throw Error('Need at least 20 valid turns.')
  const seen = new Set()
  for (const mode of modes) {
    const profile = verdict[mode]
    const type = getArchetype(profile?.code)
    if (type.mode !== mode) throw Error('Wrong type for ' + mode)
    const tools = Object.entries(stats.harnessBreakdown ?? {}).filter(([k,n]) => k !== 'custom' && n > 0)
    if (type.code === '404X' && !(stats.totalTurns <= 35 && tools.length >= 3)) throw Error('404X needs 20–35 turns across three sources.')
    if (type.code === 'SING' && !(stats.peakMonthTurns > 3000 || stats.activeHours === 24)) throw Error('SING threshold not reached.')
    const keys = mode === 'normal' ? [...'ESTJ'] : ['night','pressure','potato','hopping']
    for (const [i,key] of keys.entries()) {
      const score = profile.axes?.[key]
      if (!Number.isInteger(score) || score < 0 || score > 100) throw Error('Invalid score: ' + key)
      if (mode === 'normal' && score !== 50 && (score > 50) !== (type.code[i] === key)) throw Error('Type and axis disagree: ' + key)
    }
    for (const field of ['bestMatch','nemesis']) {
      if (profile[field] != null && profile[field] !== type[field]) throw Error('Omit or correct ' + field)
    }
    if (profile.symptoms != null) throw Error('Use one moment paragraph.')
    for (const key of ['commentary','moment','kryptonite','tagline']) {
      const value = profile[key]
      if (value == null && (key === 'tagline' || (noQuotes && key === 'moment'))) continue
      if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value)) throw Error('Write one paragraph for ' + mode + '.' + key)
      if (redact(value) !== value.trim() || /\[(?:REDACTED_SECRET|SECRET|PATH|USER|URL|EMAIL|PHONE|IP)\]/i.test(value)) throw Error('Remove private details from ' + key)
      const [size, width, lines] = {moment:[21,432,5], commentary:[28,887,5], kryptonite:[20,432,3], tagline:[31,512,3]}[key]
      if (wrap(value, size, width, Infinity).length > lines) throw Error('Shorten ' + mode + '.' + key + ' to fit the poster.')
      const normalized = value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')
      if (!normalized || seen.has(normalized)) throw Error('Rewrite repeated or empty ' + key)
      seen.add(normalized)
    }
  }
}

// Indexes are private, one-based positions in this run's sample. A model still
// has to check whether the meaning of the prose follows from those passages.
export function validateEvidence(verdict, modes, bundle, noQuotes = false) {
  if (!bundle || !Array.isArray(bundle.sample) || bundle.stats?.totalTurns !== verdict.stats.totalTurns)
    throw Error('Supply the matching sample bundle and scan count.')
  const scenes = new Set()
  for (const mode of modes) {
    const profile = verdict[mode]
    const refs = profile.evidence
    const fields = ['commentary', 'kryptonite']
    if (!noQuotes) fields.push('moment')
    if (profile.tagline) fields.push('tagline')
    for (const field of fields) {
      const ids = refs?.[field]
      if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
        ids.some(i => !Number.isSafeInteger(i) || i < 1 || i > bundle.sample.length ||
          typeof bundle.sample[i-1]?.text !== 'string' || !bundle.sample[i-1].text.trim()))
        throw Error('Check private sample references for ' + mode + '.' + field)
    }
    if (refs.commentary.length < 2) throw Error('A recurring habit needs two distinct sources.')
    if (refs.kryptonite.some(i=>refs.commentary.includes(i))) throw Error('Use a separate preference for the frustration.')
    if (!noQuotes) {
      const [id] = refs.moment
      if (refs.moment.length !== 1 || scenes.has(id) || refs.commentary.includes(id) || refs.kryptonite.includes(id))
        throw Error('Choose one distinct scene per card.')
      scenes.add(id)
    }
  }
}
