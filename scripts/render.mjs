#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { constants, existsSync, realpathSync } from 'node:fs';
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { validateVerdict, validateEvidence } from './lib/validate.mjs';
import { packs } from './lib/i18n.mjs';
import { renderPosterHtml } from './lib/template.mjs';

const execute = promisify(execFile);
const usage = `Usage: node scripts/render.mjs verdict.json [--bundle FILE] [--lang en|zh|zh-Hant|ja|ko|es|pt-BR]
  [--mode normal|roast|both] [--ratio 3:4|9:16] [--out-dir DIR]
  [--handle NAME] [--no-quotes] [--chrome EXECUTABLE] [--html-only]`;

async function chromePath(override) {
  const applications = [
    'Google Chrome/Google Chrome',
    'Chromium/Chromium',
    'Brave Browser/Brave Browser',
    'Microsoft Edge/Microsoft Edge',
  ].map(entry => {
    const [app, executable] = entry.split('/');
    return `/Applications/${app}.app/Contents/MacOS/${executable}`;
  });
  const winRoots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const windows = winRoots.flatMap(root => [
    join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(root, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  ]);
  const linux = (process.env.PATH ?? '').split(delimiter).filter(Boolean)
    .flatMap(dir => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'brave', 'microsoft-edge'].map(name => join(dir, name)));
  const candidates = override ? [resolve(override)] : [...applications, ...windows, ...linux];
  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  if (override) throw new Error('The browser passed to --chrome is unavailable or not executable.');
  return null;
}

async function screenshot(browser, html, png, height) {
  const temp = await mkdtemp(join(tmpdir(), 'vibebti-chrome-'));
  const candidate = join(temp, 'poster.png');
  try {
    await execute(browser, [
      '--headless=new',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=1080,${height}`,
      `--screen-info={0,0 1080x${height}}`,
      `--user-data-dir=${join(temp, 'profile')}`,
      `--screenshot=${candidate}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-sync',
      '--disable-component-update',
      '--disable-domain-reliability',
      '--disable-client-side-phishing-detection',
      '--disable-extensions',
      '--disable-features=MediaRouter,OptimizationHints,AutofillServerCommunication',
      '--proxy-server=127.0.0.1:9',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      pathToFileURL(html).href,
    ], { timeout: 45000, maxBuffer: 512 * 1024 });
    const data = await readFile(candidate);
    const magic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (data.length < 24 || !data.subarray(0, 8).equals(magic) ||
      data.readUInt32BE(16) !== 1080 || data.readUInt32BE(20) !== height) {
      throw new Error(`Browser screenshot did not have dimensions 1080×${height}.`);
    }
    try {
      await rename(candidate, png);
    } catch (error) {
      if (error.code !== 'EXDEV') throw error;
      await writeFile(png, data);
    }
  } catch (error) {
    throw new Error(`PNG rendering failed. Open the HTML and use its save button. ${error.message}`);
  } finally {
    await rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args: argv, allowPositionals: true, options: {
      lang: { type: 'string' },
      bundle: { type: 'string' },
      mode: { type: 'string' },
      ratio: { type: 'string', default: '3:4' },
      'out-dir': { type: 'string', default: '.' },
      handle: { type: 'string' },
      chrome: { type: 'string' },
      'no-quotes': { type: 'boolean' },
      'html-only': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (positionals.length !== 1 || !['normal', 'roast', 'both'].includes(values.mode ?? 'both') ||
    !['3:4', '9:16'].includes(values.ratio)) throw new Error(usage);
  const verdict = JSON.parse(await readFile(positionals[0], 'utf8'));
  const lang = values.lang ?? verdict.lang ?? 'en';
  if (!Object.hasOwn(packs, lang)) throw new Error('Supported poster languages: en, zh, zh-Hant, ja, ko, es, pt-BR.');
  const out = resolve(values['out-dir']);
  const availableModes = ['normal', 'roast'].filter(mode => verdict[mode]);
  const modes = !values.mode || values.mode === 'both' ? ['normal', 'roast'] : [values.mode];
  if (!modes.length || modes.some(mode => !availableModes.includes(mode))) {
    throw new Error('The verdict is missing a requested profile (normal or roast).');
  }
  const bundle = values.bundle === undefined ? null : JSON.parse(await readFile(values.bundle, 'utf8'));
  if (bundle && verdict.stats && verdict.stats.totalTurns !== bundle.stats?.totalTurns) {
    throw Error('This verdict has a different turn count. Check the bundle.');
  }
  if (bundle) verdict.stats = bundle.stats;
  validateVerdict(verdict, modes, lang, values['no-quotes']);
  if (values.bundle !== undefined) {
    validateEvidence(verdict, modes, bundle, values['no-quotes']);
  } else if (modes.some(mode => verdict[mode].evidence)) {
    throw Error('Provide --bundle for evidence-backed profiles.');
  }
  if (values.handle && !/^@?[\p{L}\p{N}_.-]{1,32}$/u.test(values.handle)) throw Error('Invalid handle.');
  const docs = modes.map(mode => ({
    name: `${lang}_${mode === 'normal' ? 'mbti' : 'roast'}`,
    html: renderPosterHtml(verdict, {
      mode, lang, ratio: values.ratio, handle: values.handle,
      noQuotes: values['no-quotes'],
    }),
  }));
  await mkdir(out, { recursive: true });
  for (const doc of docs) {
    if (['html', 'png'].some(ext => existsSync(join(out, doc.name + '.' + ext)))) {
      throw Error('A previous card is here. Choose a fresh --out-dir to keep both results.');
    }
  }
  for (const doc of docs) {
    const html = join(out, `${doc.name}.html`);
    await writeFile(html, doc.html, { mode: 0o600, flag: 'wx' });
    console.log(html);
  }
  const browser = values['html-only'] ? null : await chromePath(values.chrome);
  if (!browser && !values['html-only']) {
    console.error('Chrome, Chromium, Brave or Edge was not found. Open the HTML and use its save button.');
  }
  if (browser) {
    const height = values.ratio === '3:4' ? 1440 : 1920;
    for (const doc of docs) {
      const png = join(out, `${doc.name}.png`);
      await screenshot(browser, join(out, `${doc.name}.html`), png, height);
      console.log(png);
    }
  }
}

if (import.meta.main ?? (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
