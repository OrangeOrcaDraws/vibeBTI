import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import * as zlib from 'node:zlib';
import { test } from 'node:test';

import { extractUserTurns } from '../scripts/lib/adapters.mjs';
import { redact, deduplicate } from '../scripts/lib/redact.mjs';
import { computeMetrics, sampleTurns } from '../scripts/lib/metrics.mjs';
import { ARCHETYPES } from '../scripts/lib/archetypes.mjs';

const when = Date.parse('2026-10-20T02:00:00Z');
const iso = new Date(when).toISOString();
const jsonl = (...rows) => rows.map(row => JSON.stringify(row)).join('\n');
const root = new URL('../', import.meta.url);

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'vibebti-test-'));
  return {
    home,
    async put(path, value) {
      const target = join(home, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, value);
      return target;
    }
  };
}

async function extracted(options) {
  const turns = [];
  for await (const turn of extractUserTurns(options)) turns.push(turn);
  return turns;
}

test('redacts system envelopes, secrets, code and personal identifiers', () => {
  const key = 'sk-' + '123456789Ab'.repeat(4);
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJmb28iOiJiYXIifQ.abc12345678';
  const input = [
    '<environment_context>Hidden local config</environment_context>',
    '<USER_REQUEST>Keep this text</USER_REQUEST>',
    '<ADDITIONAL_METADATA>Internal tags</ADDITIONAL_METADATA>',
    key, jwt, 'Bearer cbTgW7u4m8Zq4f9A',
    '/Users/fixture_user/local/file.txt', 'C:\\Users\\fixture_user\\Repo',
    'fixture@example.com', '192.168.5.1', '+1 (415) 555-0199',
    '```js\nprivateSnippet()\n```'
  ].join('\n');
  const output = redact(input);
  assert.match(output, /Keep this text/);
  assert.match(output, /\[CODE_BLOCK/);
  assert.match(output, /\[REDACTED_SECRET\]/);
  assert.match(output, /\[PATH\]/);
  assert.doesNotMatch(output, /environment_context|Hidden local config|Internal tags|fixture_user|privateSnippet|fixture@example|192\.168\.5|555-0199/);
  assert.ok(!output.includes(jwt) && !output.includes(key));
  assert.equal(redact('/compact'), '');
});

test('seven built-ins extract user turns and skip wrong role or tool output', async () => {
  const { home, put } = await fixture();
  await put('.claude/projects/project/session.jsonl', jsonl(
    { type: 'user', timestamp: iso, message: { content: [{ type: 'text', text: 'Claude fixture' }, { type: 'tool_result', content: 'Discard this' }] } },
    { type: 'assistant', message: { content: 'Discard this' } }
  ) + '\n{malformed');
  await put('.codex/sessions/2026/rollout-local.jsonl', jsonl(
    { type: 'response_item', timestamp: iso, payload: { role: 'user', content: [{ type: 'input_text', text: '<environment_context>Discard this</environment_context>' }, { type: 'input_text', text: 'Codex fixture' }] } }
  ));
  await put('.gemini/antigravity/brain/sample/.system_generated/logs/transcript_full.jsonl', jsonl(
    { type: 'USER_INPUT', source: 'USER_EXPLICIT', content: '<USER_REQUEST>Antigravity fixture</USER_REQUEST>', created_at: iso },
    { type: 'ASSISTANT', content: 'Discard this', created_at: iso }
  ));
  await put('.gemini/tmp/sandbox/chats/session-demo.json', JSON.stringify({ messages: [
    { type: 'user', displayContent: 'Gemini fixture', content: 'Discard this', timestamp: iso }
  ] }));
  await put('.cursor/projects/demo/agent-transcripts/x.jsonl', jsonl(
    { role: 'user', message: { content: [{ type: 'text', text: 'Cursor fixture' }] }, timestamp: iso },
    { role: 'tool', text: 'Discard this' }
  ));
  await put('.pi/agent/sessions/local/log.jsonl', jsonl(
    { type: 'message', id: 'alpha', timestamp: iso, message: { role: 'user', content: [{ type: 'text', text: 'Pi fixture' }] } },
    { type: 'message', id: 'alpha', timestamp: iso, message: { role: 'user', content: [{ type: 'text', text: 'Pi fixture' }] } }
  ));
  const dsh = text => jsonl({ type: 'user', content: text, timestamp: iso }, { type: 'assistant', content: 'Discard this' });
  if (zlib.zstdCompressSync) {
    await put('.dsh/sessions/local/session-1.jsonl.zst', zlib.zstdCompressSync(dsh('DeepSeek zst fixture')));
    await put('.dsh/sessions/local/session-2.jsonl.zstd', zlib.zstdCompressSync(dsh('DeepSeek zstd fixture')));
  } else {
    await put('.dsh/sessions/local/session-1.jsonl', dsh('DeepSeek JSONL fixture'));
  }
  const turns = await extracted({ home, env: {} });
  assert.deepEqual([...new Set(turns.map(x => x.harness))].sort(), ['antigravity', 'claude-code', 'codex', 'cursor', 'dsh', 'gemini-cli', 'pi']);
  assert.ok(turns.every(x => !x.rawText.includes('Discard this')));
  assert.equal(turns.filter(x => x.harness === 'pi').length, 1);
  assert.equal(turns.filter(x => x.harness === 'dsh').length, zlib.zstdCompressSync ? 2 : 1);
  assert.deepEqual((await extracted({ home, env: {}, only: ['codex'] })).map(x => x.harness), ['codex']);
});

test('custom sniffer handles JSON, JSONL, Markdown and text without assistant messages', async () => {
  const { home, put } = await fixture();
  const customPaths = [
    await put('custom/one.json', JSON.stringify({ turns: [{ author: 'human', text: 'JSON fixture' }, { author: 'assistant', text: 'Discard this' }] })),
    await put('custom/two.jsonl', jsonl({ source: 'human', display: 'JSONL fixture' }, { type: 'system', text: 'Discard this' })),
    await put('custom/three.md', '# User\nMarkdown fixture\n# Assistant\nDiscard this\n'),
    await put('custom/four.txt', 'Q: Text fixture\nA: Discard this\n')
  ];
  const turns = await extracted({ home, env: {}, customPaths });
  assert.deepEqual(turns.map(x => x.rawText.trim()).sort(), ['JSON fixture', 'JSONL fixture', 'Markdown fixture', 'Text fixture']);
});

test('normalized cross-source dedup respects the five-second window', () => {
  const turn = (harness, timestampMs, text) => ({ harness, timestampMs, text });
  const turns = [
    turn('codex', when, 'Check   this.'),
    turn('claude-code', when + 4500, 'check this.'),
    turn('codex', when + 7000, 'Check this.'),
    turn('dsh', when + 7200, 'Another prompt.')
  ];
  assert.equal(deduplicate(turns).length, 3);
});

test('full metrics reflect all turns and the sample balances sources and token cap', () => {
  process.env.TZ = 'UTC';
  const turns = [
    { text: 'Fix now!', harness: 'codex', timestampMs: when },
    { text: 'Please check this??', harness: 'claude-code', timestampMs: when + 60_000 },
    { text: '1. Check A\n2. Check B', harness: 'codex', timestampMs: when + 43_200_000 }
  ];
  const stats = computeMetrics(turns);
  assert.equal(stats.totalTurns, 3);
  assert.equal(stats.activeDays, 1);
  assert.deepEqual({ ...stats.harnessBreakdown }, { codex: 2, 'claude-code': 1 });
  assert.ok(Math.abs(stats.lateNightRatio - 2 / 3) < 0.0001);
  assert.equal(stats.medianChars, 19);
  assert.equal(stats.hourlyDistribution.length, 24);
  assert.equal(stats.hourlyDistribution[2], 2);
  assert.equal(stats.hourlyDistribution[14], 1);
  assert.equal(stats.latestCodingHour, 14);
  assert.equal(stats.multiHarnessCount, 2);
  for (const metric of ['shortCommandRatio', 'punctuationBurstRate', 'politenessRate', 'structuredPromptRate']) {
    assert.ok(Math.abs(stats[metric] - 1 / 3) < 0.0001, metric);
  }

  const examples = Array.from({ length: 240 }, (_, index) => ({
    text: `Fix this!! Thread ${index}.`,
    harness: ['claude-code', 'codex', 'dsh', 'gemini-cli'][index % 4],
    timestampMs: when - index * 2 * 3_600_000
  }));
  const sampled = sampleTurns(examples, { now: when });
  assert.equal(sampled.turns.length, 48);
  assert.deepEqual(Object.values(sampled.coverage.sources), [12, 12, 12, 12]);
  assert.equal(new Set(sampled.turns.map(x => x.text)).size, 48);
  const cjk = sampleTurns(examples.map(x => ({ ...x, text: x.text + '测'.repeat(250) })), { now: when });
  assert.ok(cjk.turns.every(x => [...x.text].length <= 180));
  assert.ok(cjk.estimatedTokens <= 4500);
});

test('all 34 archetypes render distinct SVG geometry with shaded sticker art', async () => {
  const { renderVoxel } = await import('../scripts/lib/voxel.mjs');
  const codes = Object.keys(ARCHETYPES);
  assert.equal(codes.length, 34);
  assert.deepEqual(codes.filter(code => ARCHETYPES[code].mode === 'roast'),
    ['XQCC', 'POTE', 'KARP', 'SLOP', 'SWRM', 'SHIP', 'LINU', 'CLEN', 'HOPP',
      'TATO', '3AMC', 'YAPP', 'SIMP', 'GASL', 'LOOP', 'META', '404X', 'SING']);
  assert.deepEqual(codes.filter(code => ARCHETYPES[code].hidden), ['404X', 'SING']);
  const art = new Set();
  for (const code of codes) {
    const svg = renderVoxel(code, '#5e8a7d');
    assert.match(svg, /^<svg[\s>]/);
    assert.match(svg, /<\/svg>\s*$/);
    assert.match(svg, /operator="dilate"/);
    assert.match(svg, /<feDropShadow/);
    assert.ok((svg.match(/<polygon/g) ?? []).length >= 30, code);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    art.add(svg.match(/<polygon[^>]+>/g).join(''));
  }
  assert.equal(art.size, 34);
});

test('shipped source contains no network imports and package has no dependencies', async () => {
  const pkg = JSON.parse(await readFile(new URL('package.json', root)));
  assert.deepEqual(pkg.dependencies, {});
  for (const dir of ['scripts/', 'scripts/lib/']) {
    for (const entry of await readdir(new URL(dir, root))) {
      if (!entry.endsWith('.mjs')) continue;
      const source = await readFile(new URL(dir + entry, root), 'utf8');
      assert.doesNotMatch(source, /(?:['"](?:node:)?(?:http|https|net|http2|tls|dgram)['"]|\bfetch\s*\()/, entry);
    }
  }
});

test('optional Cursor database reads only bounded user bubbles and leaves the database intact', async t => {
  const sqlite = await import('node:sqlite').catch(() => null);
  if (!sqlite) return t.skip('This Node.js build does not expose node:sqlite.');
  const { DatabaseSync } = sqlite;
  const { home, put } = await fixture();
  const path = await put('.config/Cursor/User/globalStorage/state.vscdb', '');
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT); CREATE TABLE ItemTable (key TEXT, value TEXT)');
  const set = db.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)');
  for (let index = 0; index < 201; index++) {
    set.run(`composerData:${index}`, JSON.stringify({
      fullConversationHeadersOnly: [{ type: 1, bubbleId: 'question' }, { type: 2, bubbleId: 'response' }]
    }));
    set.run(`bubbleId:${index}:question`, JSON.stringify({ text: `User bubble ${index}`, timestamp: iso }));
    set.run(`bubbleId:${index}:response`, JSON.stringify({ text: 'Excluded assistant' }));
  }
  db.exec("INSERT INTO ItemTable VALUES ('auth', 'Excluded configuration')");
  db.close();
  const before = await readFile(path);
  assert.equal((await extracted({ home, env: {}, only: ['cursor'] })).length, 0);
  const turns = await extracted({ home, env: {}, only: ['cursor'], cursorDb: true });
  assert.equal(turns.length, 200);
  assert.ok(turns.every(turn => /^User bubble \d+$/.test(turn.rawText)));
  assert.deepEqual(await readFile(path), before);
});

test('poster copy is isolated by language, with optional handle and quotes', async () => {
  const { renderPosterHtml } = await import('../scripts/lib/template.mjs');
  const verdict = {
    stats: { totalTurns: 45, activeDays: 7, harnessBreakdown: { custom: 45 } },
    normal: { code: 'INTJ', scores: { E: 21, S: 25, T: 70, J: 80 } },
    roast: { code: 'TATO', scores: { night: 20, pressure: 25, potato: 78, hopping: 12 }, quotes: ['Test quote XX'] }
  };
  const visible = html => [...html.matchAll(/<(?:text|tspan|title|button)\b[^>]*>([^<]*)<\//g)].map(match => match[1]).join(' ');
  for (const mode of ['normal', 'roast']) {
    const en = renderPosterHtml(verdict, { mode, lang: 'en', noQuotes: true });
    const zh = renderPosterHtml(verdict, { mode, lang: 'zh', noQuotes: true });
    const ja = renderPosterHtml(verdict, { mode, lang: 'ja', noQuotes: true, ratio: '9:16' });
    assert.doesNotMatch(visible(en), /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
    assert.doesNotMatch(visible(zh), /[\p{Script=Hiragana}\p{Script=Katakana}]/u);
    assert.match(visible(zh), /初步速写.*人格档案.*最怕遇到.*天菜拍档.*死对头/u);
    assert.match(visible(ja), /性格プロフィール.*いちばん苦手.*最高の相棒.*天敵/u);
    for (const html of [zh, ja]) {
      // Archetype identifiers, product names and the installation command are literals.
      const labels = visible(html).replace(/OrangeOrcaDraws\/vibeBTI|vibeBTI|npx skills add|\b(?:AI|Vibe|[A-Z0-9]{4})\b/g, '');
      assert.doesNotMatch(labels, /[A-Za-z]{2,}/);
    }
    assert.match(ja, /font-feature-settings:\s*"palt"/);
    assert.match(ja, /viewBox="0 0 1080 1920"/);
  }
  const japanese = renderPosterHtml({
    ...verdict,
    roast: { ...verdict.roast, moment: 'あ'.repeat(21) + '。' },
  }, { mode: 'roast', lang: 'ja' });
  const continuations = [...japanese.matchAll(/dy="[1-9]\d*">(あ+。?)<\/tspan>/gu)].map(match => match[1]);
  assert.ok(continuations.length >= 1);
  const withQuote = renderPosterHtml({
    ...verdict,
    roast: { ...verdict.roast, commentary: 'I asked where to begin. You handed me the whole project.' },
  }, { mode: 'roast', handle: '@fixture' });
  const hidden = renderPosterHtml(verdict, { mode: 'roast', noQuotes: true });
  assert.match(visible(withQuote), /Test quote XX/);
  assert.match(visible(withQuote), /I asked where to begin\. You handed me the whole project/);
  assert.doesNotMatch(visible(hidden), /45 turns|7 active days|Custom logs|Evidence receipt/);
  assert.match(visible(hidden), /Instant turn-off.*Dream teammate.*Nemesis/);
  assert.match(visible(renderPosterHtml(verdict)), /79%/);
  const normalCommentary = renderPosterHtml({
    ...verdict, normal: { ...verdict.normal, commentary: 'My review caught <3> changes.' },
  });
  assert.match(normalCommentary, /My review caught &lt;3&gt; changes/);
  assert.doesNotMatch(visible(normalCommentary), /This portrait draws on/);
  const longCommentary = 'The checklist included the goal and a way to verify each change. '.repeat(7) + 'Finished.';
  const densePoster = renderPosterHtml({
    ...verdict, normal: { ...verdict.normal, commentary: longCommentary },
  });
  assert.match(visible(densePoster), /Finished\./);
  const alias = renderPosterHtml({ ...verdict, roast: { code: 'XQCC' } }, { mode: 'roast' });
  assert.match(alias, /XQCC<\/text>/);
  assert.match(alias, /data:image\/webp;base64,|operator="dilate"/);
  assert.doesNotMatch(visible(withQuote), /\b0[123]\b/u);
  assert.match(withQuote, /img-src blob: data:/);
  const embedded = /href="data:image\/webp;base64,([^"]+)"/.exec(withQuote);
  assert.ok(embedded, 'TATO uses its packaged WebP');
  assert.deepEqual(Buffer.from(embedded[1], 'base64'),
    await readFile(new URL('assets/characters/TATO.webp', root)));
  const fallback = renderPosterHtml({ ...verdict, normal: { code: 'INFP' } });
  const hasInfp = (await readdir(new URL('assets/characters/', root))).includes('INFP.webp');
  assert.equal(fallback.includes('data:image/webp;base64,'), hasInfp);
  assert.equal(fallback.includes('operator="dilate"'), !hasInfp);
  assert.deepEqual(['INTJ', 'ENTP', 'INFP', 'ISTJ', 'ESFP', 'TATO', 'XQCC', '3AMC', 'HOPP']
    .map(code => ARCHETYPES[code].color), [
    '#6E568F', '#6E568F', '#3F8E6E', '#3B7FA8', '#C98B2B',
    '#B87A2B', '#C93B2B', '#2B3A67', '#1E8A7A',
  ]);
  assert.match(visible(withQuote), /@fixture/);
  assert.doesNotMatch(visible(withQuote), /For fun only/);
  assert.doesNotMatch(visible(hidden), /Test quote XX|@fixture/);
});

test('v4 copy matches the commissioned archetypes and renders all four examples', async () => {
  const { renderPosterSvg } = await import('../scripts/lib/template.mjs');
  const copy = await readFile(new URL('docs/copy_v4_sbti.md', root), 'utf8');
  const rows = copy.split('\n').map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
    .filter(cells => cells.length === 6 && cells[3].includes('<br>'));
  assert.equal(rows.length, 34);
  for (const [code, bestMatch, nemesis, ...localized] of rows) {
    const archetype = ARCHETYPES[code];
    assert.equal(archetype.bestMatch, bestMatch);
    assert.equal(archetype.nemesis, nemesis);
    for (const [index, lang] of ['en', 'zh', 'ja'].entries()) {
      assert.deepEqual([archetype.tagline[lang], archetype.defaultKryptonite[lang]], localized[index].split('<br>'));
    }
  }
  const demos = JSON.parse(copy.split('```json\n').at(-1).split('```')[0]);
  assert.equal(Object.keys(demos).length, 4);
  const visible = html => [...html.matchAll(/<tspan\b[^>]*>([^<]*)/g)]
    .map(match => match[1]).join(' ').replaceAll('&amp;', '&');
  for (const verdict of Object.values(demos)) {
    const mode = verdict.normal ? 'normal' : 'roast';
    const variant = verdict[mode];
    const html = renderPosterSvg(verdict, { mode });
    const printed = visible(html);
    assert.match(html, /width="1080" height="1440"/);
    assert.doesNotMatch(html, /stroke-dasharray|…/u);
    for (const item of [variant.moment, variant.kryptonite, variant.commentary]) {
      assert.ok(printed.replace(/\s/g, '').includes(item.replace(/\s/g, '')), item);
    }
    for (const key of ['bestMatch', 'nemesis']) {
      assert.ok(printed.includes(variant[key]));
      assert.ok(printed.includes(ARCHETYPES[variant[key]].name[verdict.lang]));
    }
    const embedded = /href="data:image\/webp;base64,([^"]+)"/.exec(html);
    assert.deepEqual(Buffer.from(embedded[1], 'base64'),
      await readFile(new URL(`assets/characters/${variant.code}.webp`, root)));
    const hidden = visible(renderPosterSvg(verdict, { mode, noQuotes: true }));
    assert.ok(!hidden.includes(variant.moment));
    assert.ok(hidden.includes(variant.bestMatch));
    if (verdict.lang !== 'en') {
      const english = visible(renderPosterSvg(verdict, { mode, lang: 'en' }));
      assert.doesNotMatch(english, /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u);
    }
  }
  const legacy = renderPosterSvg({
    normal: { code: 'INTJ', evidence: ['Reviews the rollback first.'], highlights: ['31,866 turns'] },
  });
  assert.match(legacy, /Reviews the rollback first/);
  assert.doesNotMatch(legacy, /31,866 turns/);
});

test('render CLI creates both HTML cards with flags, without a browser', async () => {
  const { home, put } = await fixture();
  const verdict = await put('verdict.json', JSON.stringify({
    lang: 'en',
    stats: { totalTurns: 70 },
    normal: { code: 'INTJ', axes: {E:23,S:30,T:60,J:75}, commentary:'I saw a plan.', kryptonite:'No undo.' },
    roast: { code: 'TATO', axes: {night:1,pressure:3,potato:76,hopping:1}, commentary:'I got the keys.', kryptonite:'Another form.', quotes: ['Only shown with quotes enabled.'] },
  }));
  const invocation = spawnSync(process.execPath, [
    'scripts/render.mjs', verdict, '--out-dir', home, '--html-only',
    '--ratio', '9:16', '--handle', '@test', '--no-quotes',
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(invocation.status, 0, invocation.stderr);
  for (const filename of ['en_mbti.html', 'en_roast.html']) {
    const html = await readFile(join(home, filename), 'utf8');
    assert.match(html, /1080 1920/);
    assert.match(html, /@test/);
    assert.doesNotMatch(html, /Only shown with quotes enabled/);
    assert.match(html, /canvas\.toBlob/);
  }
});

test('collector CLI uses only explicitly supplied custom input and returns a safe inspect bundle', async () => {
  const { home, put } = await fixture();
  const input = await put('thread.jsonl', jsonl({
    role: 'user', timestamp: new Date().toISOString(),
    content: 'Please audit /Users/demo_user/project/private.txt',
  }));
  const invocation = spawnSync(process.execPath, [
    new URL('scripts/collect.mjs', root).pathname, '--only', 'custom', '--custom-path', input,
    '--days', '2', '--inspect',
  ], { cwd: home, encoding: 'utf8' });
  assert.equal(invocation.status, 0, invocation.stderr);
  assert.doesNotMatch(invocation.stdout, /demo_user|private\.txt/);
  const bundle = JSON.parse(invocation.stdout);
  assert.equal(bundle.stats.totalTurns, 1);
  assert.equal(bundle.sample[0].text, 'Please audit [PATH]');
});

test('OpenCode reads only main-session user text, groups parts, honors scope, and preserves SQLite', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { collect } = await import('../scripts/collect.mjs')
  const { home, put } = await fixture()
  const file = await put('.local/share/opencode/opencode.db','')
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE session(id TEXT, parent_id TEXT, directory TEXT);
    CREATE TABLE message(id TEXT, session_id TEXT, time_created INTEGER, data TEXT);
    CREATE TABLE part(id TEXT, session_id TEXT, message_id TEXT, data TEXT);
    INSERT INTO session VALUES('a',NULL,'/Users/demo/SecretRepo'),('b','a','/other');
    INSERT INTO message VALUES ('m','a',${when},'{"role":"user"}'),('x','a',${when},'{"role":"assistant"}'),('child','b',${when},'{"role":"user"}');`)
  const insert = db.prepare('INSERT INTO part VALUES(?,?,?,?)')
  for (const [i, part] of [{text:'Review SecretRepo'}, {text:'on Friday'}, {synthetic:true}, {ignored:true}, {type:'file'}].entries())
    insert.run(String(i),'a','m',JSON.stringify({type:'text',text:'discard',...part}))
  insert.run('5','a','x','{"type":"text","text":"discard"}')
  insert.run('6','b','child','{"type":"text","text":"discard"}')
  insert.run('7','a','m','{')
  db.close()
  const before = await readFile(file)
  const opt = {home, env:{}, now:when, only:['opencode']}
  const bundle = await collect(opt)
  assert.equal(bundle.stats.totalTurns,1)
  assert.match(bundle.sample[0].text,/Review Project-A\non Friday/)
  assert.doesNotMatch(JSON.stringify(bundle),/SecretRepo|discard|Users/)
  assert.deepEqual((await collect({...opt,only:['pi']})).installedHarnesses,[])
  assert.equal((await collect({...opt,home:join(home,'other'),env:{OPENCODE_DB:file}})).stats.totalTurns,1)
  assert.deepEqual(before,await readFile(file))
})

test('one shared verdict rejects contradictions, sparse samples, repeated copy and private text',async()=>{
  const { validateVerdict } = await import('../scripts/lib/validate.mjs')
  const guide = await readFile(new URL('references/rubric.md',root),'utf8')
  const verdict = JSON.parse(guide.split('```json\n').at(-1).split('```')[0])
  const check = v => validateVerdict(v,['normal','roast'],'zh')
  check(verdict)
  assert.throws(()=>check({...verdict,stats:{totalTurns:19}}))
  for(const patch of [{code:'ENTJ'}, {moment:null}, {symptoms:['old']}, {moment:verdict.roast.moment}, {commentary:'See https://example.org/test'}, {kryptonite:'test@example.com'}, {axes:{E:101}}])
    assert.throws(()=>check({...verdict, normal:{...verdict.normal,...patch}}))
  for(const code of ['404X','SING']) assert.throws(()=>check({...verdict, roast:{...verdict.roast,code}}))
  assert.doesNotMatch(redact('Bearer zyx9876543 https://example.org/xyz'),/zyx|example/)
})

test('a custom export alone never mixes in a discovered local transcript',async()=>{
  const {home,put}=await fixture()
  await put('.claude/history.jsonl',jsonl({display:'Other conversation'}))
  const input=await put('export.txt','User: Review the spacing')
  const run=spawnSync(process.execPath,[new URL('scripts/collect.mjs',root).pathname,'--custom-path',input,'--inspect'],{env:{...process.env,HOME:home,CLAUDE_CONFIG_DIR:join(home,'.claude')},encoding:'utf8'})
  assert.equal(run.status,0,run.stderr)
  assert.deepEqual(JSON.parse(run.stdout).stats.harnessBreakdown,{custom:1})
})

test('all 34 current sticker files are present and embedded',async()=>{
  const {renderPosterSvg}=await import('../scripts/lib/template.mjs')
  for(const {code,mode} of Object.values(ARCHETYPES)){
    const sticker=await readFile(new URL('assets/characters/'+code+'.webp',root))
    assert.equal(sticker.toString('ascii',8,12),'WEBP')
    assert.ok(renderPosterSvg({[mode]:{code}},{mode}).includes(sticker.toString('base64')))
  }
})

test('all localized examples pass release validation and fit their fields',async()=>{
  const {validateVerdict}=await import('../scripts/lib/validate.mjs')
  const copy=await readFile(new URL('docs/copy_v4_sbti.md',root),'utf8')
  for(const v of Object.values(JSON.parse(copy.split('```json\n').at(-1).split('```')[0]))){
    const mode=v.normal?'normal':'roast'
    v.stats={totalTurns:70}
    validateVerdict(v,[mode],v.lang)
    v[mode].moment='word '.repeat(150)
    assert.throws(()=>validateVerdict(v,[mode],v.lang),/Shorten/)
  }
})

test('adaptive layout aligns both columns 48px above footer across languages and lengths',async()=>{
  const {renderPosterSvg}=await import('../scripts/lib/template.mjs')
  for (const [lang,word] of Object.entries({zh:'你检查了名单。',ja:'動作を確認した。',en:'You checked the list. '})){
    for(const ratio of ['3:4','9:16']) for(const mode of ['normal','roast']) for(const length of [1,4,8]){
      const v={lang,[mode]:{code:mode==='normal'?'INTJ':'POTE',commentary:word.repeat(length),moment:word.repeat(Math.min(length,5)),kryptonite:word.repeat(2)}}
      const svg=renderPosterSvg(v,{mode,ratio})
      const y=Number(svg.match(/translate\(534 (\d+)\)/)[1])
      const h=Number(svg.match(/width="486" height="([.\d]+)"/)[1])
      const scale=Number(svg.match(/scale\(([.\d]+)\)/)[1])
      const bottom=(ratio==='3:4'?1440:1920)-112
      assert.ok(Math.abs(y+h*scale-bottom)<0.01)
      assert.ok(scale>=0.95)
      const bars=[...svg.matchAll(/y="([.\d]+)" width="422" height="14"/g)]
      assert.ok(Math.abs(y+Number(bars.at(-1)[1])+14-bottom)<0.01)
      assert.doesNotMatch(svg.replace(/href="[^"]+"/g,""), /NaN|…/)
    }
  }
})

test('default scan samples the ends of oversized logs without reading a giant middle row', async () => {
  const {collect}=await import('../scripts/collect.mjs')
  const {home,put}=await fixture()
  const msg=message=>JSON.stringify({type:'event_msg',timestamp:iso,payload:{type:'user_message',message}})
  await put('.codex/sessions/rollout-big.jsonl',[msg('opening'),msg('x'.repeat(2*1024*1024)),msg('latest')].join('\n'))
  const b=await collect({home,env:{},now:when,only:['codex']})
  assert.deepEqual(b.sample.map(x=>x.text).sort(),['latest','opening'])
  assert.equal(b.scan.sources.codex.partial,1)
  assert.ok(b.scan.sources.codex.plannedBytes <= 768*1024)
})

test('each source stops separately; full scan is opt-in',async()=>{
  const {collect}=await import('../scripts/collect.mjs')
  const {home,put}=await fixture()
  await put('.claude/history.jsonl',jsonl(...Array.from({length:700},(_,i)=>({display:'review '+i,timestamp:when+i}))))
  await put('.codex/history.jsonl',jsonl({text:'separate source',ts:when}))
  const opts={home,env:{},now:when+1000,only:['claude-code','codex']}
  const b=await collect(opts)
  assert.deepEqual(b.stats.harnessBreakdown,{'claude-code':512,codex:1})
  assert.equal(b.scan.sources['claude-code'].turnLimit,true)
  assert.equal((await collect({...opts,full:true})).stats.totalTurns,701)
  assert.equal(redact('keep this <USER_SETTINGS_CHANGE>omit'),'keep this')
})

test('bounded mode opens at most 48 files per source',async()=>{
  const {collect}=await import('../scripts/collect.mjs')
  const {home,put}=await fixture()
  for(let i=0;i<60;i++) await put('.pi/agent/sessions/'+i+'.jsonl',jsonl({type:'message',id:String(i),timestamp:iso,message:{role:'user',content:'task '+i}}))
  const b=await collect({home,env:{},now:when,only:['pi']})
  assert.equal(b.scan.sources.pi.files,48)
  assert.equal(b.stats.totalTurns,48)
})

test('balanced sampling covers quieter tools, varied dates, sessions and task groups without duplicates',()=>{
  const turns=Array.from({length:280},(_,i)=>({
    harness:i<256?'busy':'quiet',sessionId:i<180?'one':String(i),
    timestampMs:when-(i%18)*86400000-(i%4)*21600000,
    text:['画面','检查','代码','搜索','改写','发布','报错'][i%7]+' 的要求是第 '+i+' 个'
  }))
  const a=sampleTurns(turns), b=sampleTurns(turns,{seed:'another'})
  assert.deepEqual(a,sampleTurns(turns))
  assert.notDeepEqual(a.turns,b.turns)
  for (const sample of [a,b]){
    assert.ok(sample.coverage.sources.quiet>=9 && sample.coverage.sources.quiet<=14)
    assert.ok(sample.coverage.days>=16)
    assert.equal(Object.keys(sample.coverage.hours).length,4)
    assert.equal(Object.keys(sample.coverage.tasks).length,7)
    assert.ok(sample.turns.filter(t=>parseInt(t.text.split(' ')[2])<180).length<6)
    assert.ok(sample.estimatedTokens<=4500)
  }
  assert.equal(redact('你是 `producer`（制作员）。请开始。'),'')
  assert.equal(redact('>>> APPROVAL REQUEST END\nJudge only the call'),'')
})

test('multiple seeds reuse one private snapshot even when the input changes',async()=>{
  const {prepare}=await import('../scripts/collect.mjs')
  const {home,put}=await fixture()
  const file=await put('chat.jsonl',jsonl(...Array.from({length:120},(_,i)=>({role:'user',text:'Review the layout of page '+i}))))
  const sample=await prepare({home,env:{},only:['custom'],customPaths:[file]})
  const first=sample()
  await writeFile(file,jsonl({role:'user',text:'This was added later.'}))
  const second=sample('B')
  assert.deepEqual(first,sample())
  assert.notDeepEqual(first.sample,second.sample)
  assert.equal(second.stats.totalTurns,120)
  assert.equal(second.sampling.coverage.days,0)
  assert.doesNotMatch(JSON.stringify(second),/added later|sessionId|workspaceHash/)
})

test('private references require separate scenes and supported field positions',async()=>{
  const {validateEvidence}=await import('../scripts/lib/validate.mjs')
  const stats={totalTurns:50}
  const bundle={stats,sample:Array.from({length:8},(_,i)=>({text:'private '+i}))}
  const normal={commentary:[1,2],moment:[3],kryptonite:[4]}
  const roast={commentary:[5,6],moment:[7],kryptonite:[8]}
  const check=(patch={},noQuotes=false)=>validateEvidence({stats,normal:{evidence:normal},roast:{evidence:{...roast,...patch}}},['normal','roast'],bundle,noQuotes)
  check()
  check({moment:undefined},true)
  for(const patch of [{moment:[0]},{moment:[9]},{moment:[3]},{moment:[5]},{moment:[6,7]},{commentary:[5,5]},{commentary:[5]},{kryptonite:[6]},{kryptonite:['8']}]){
    assert.throws(()=>check(patch))
  }
})

test('Humanizer supports three languages without putting evidence text or indexes on the cards',async()=>{
  const guide=await readFile(new URL('references/humanizer.md',root),'utf8')
  const {home,put}=await fixture()
  const stats={totalTurns:25}
  const sample=Array.from({length:4},(_,i)=>({text:'private_sample_marker_'+i}))
  const file=await put('bundle.json',JSON.stringify({stats,sample}))
  for(const [lang,commentary,moment,kryptonite] of [
    ['zh','你让我先留好原图。还好我没点覆盖。','你想看看蓝色按钮放在白底上的样子。','原图被覆盖。'],
    ['en','You asked for a copy first. Good thing I checked.','You wanted to try the blue button on white.','Losing the original.'],
    ['ja','元の画像は残しておいてって。先に聞いてよかった。','白い背景で青いボタンを試したいとのこと。','元の画像が消えること。']
  ]){
    assert.ok(guide.includes('## '+lang+'\n'))
    const normal={code:'INTJ',axes:{E:31,S:32,T:70,J:80},commentary,moment,kryptonite,evidence:{commentary:[1,2],moment:[3],kryptonite:[4]}}
    const v=await put(lang+'.json',JSON.stringify({lang,stats,normal}))
    const args=['scripts/render.mjs',v,'--mode','normal','--out-dir',home,'--html-only']
    assert.notEqual(spawnSync(process.execPath,args,{cwd:root}).status,0)
    const r=spawnSync(process.execPath,[...args,'--bundle',file],{cwd:root,encoding:'utf8'})
    assert.equal(r.status,0,r.stderr)
    const html=await readFile(join(home,lang+'_mbti.html'),'utf8')
    assert.doesNotMatch(html,/private_sample_marker|"evidence"|"commentary":\[/)
    assert.ok(html.includes(commentary.split(/[。 .]/)[0]))
  }
})

test('installed skill works via a linked folder with spaces and preserves previous posters',async()=>{
  const {symlink}=await import('node:fs/promises')
  const {home,put}=await fixture()
  const link=join(home,'linked skill')
  await symlink(root,link,process.platform==='win32'?'junction':'dir')
  const run=(script,...args)=>spawnSync(process.execPath,[join(link,'scripts',script+'.mjs'),...args],{cwd:home,encoding:'utf8'})
  const input=await put('chat.jsonl',jsonl(...Array.from({length:30},(_,i)=>({role:'user',text:'please review page '+i}))))
  const collect=run('collect','--custom-path',input,'--out','bundle.json')
  assert.equal(collect.status,0,collect.stderr)
  assert.equal(JSON.parse(await readFile(join(home,'bundle.json'))).stats.totalTurns,30)
  const normal={code:'INTJ',axes:{E:31,S:32,T:70,J:80},commentary:'You asked to check several pages.',moment:'A review of one page.',kryptonite:'An overlooked page.',evidence:{commentary:[1,2],moment:[3],kryptonite:[4]}}
  await put('verdict.json',JSON.stringify({lang:'en',normal}))
  const render=()=>run('render','verdict.json','--bundle','bundle.json','--out-dir','my cards','--mode','normal','--html-only')
  const first=render()
  assert.equal(first.status,0,first.stderr)
  assert.match(await readFile(join(home,'my cards','en_mbti.html'),'utf8'),/Early sketch/)
  assert.match(render().stderr,/fresh --out-dir/)
})

test('automated brief headers stay out while ordinary requests about schedules survive',()=>{
  assert.equal(redact('今天是每日内容规划任务。请按以下顺序执行。'),'')
  assert.equal(redact('Analyzed example.md:L1-50 Analyzed next.md:L1-30'),'')
  assert.equal(redact('今天是每周更新的日子，稿子写好了吗？'),'今天是每周更新的日子，稿子写好了吗？')
})
