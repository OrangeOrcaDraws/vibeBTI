import { readFileSync } from 'node:fs';
import { ARCHETYPES, getArchetype } from './archetypes.mjs';
import { packs } from './i18n.mjs';
import { renderVoxel } from './voxel.mjs';

const ink = '#14171A';
const muted = '#50504B';
const paper = '#F6F5F0';
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const clamp = value => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 50));
const glyphWidth = char => /\s/u.test(char) ? .3 : /[ilI!|.,:'‘’]/u.test(char) ? .3
  : /[A-ZMWm@%]/u.test(char) ? .76 : /[\x20-\x7e\p{Script=Latin}]/u.test(char) ? .59 : 1;

export function wrap(text, size, width, maxLines) {
  const tokens = String(text ?? '').trim().split(/(\s+|(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}。、！？：「」『』，（）])|(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}。、！？：「」『』，（）]))/u);
  const words = [];
  let opening = '';
  for (const token of tokens) {
    if (!token) continue;
    if (/^[（「『【《〈〔〖〘〚“‘]+$/u.test(token)) {
      opening += token;
    } else if (!opening && /^[、。，．！？：；）」』】》〉〕〗〙〛”’…・ー々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]+$/u.test(token) && words.length) {
      words[words.length - 1] += token;
    } else {
      words.push(opening + token);
      opening = '';
    }
  }
  if (opening) words.push(opening);
  const rows = [''];
  let used = 0;
  for (const word of words) {
    if (!word || (!used && /^\s+$/u.test(word))) continue;
    const lineWidth = [...word].reduce((sum, char) => sum + glyphWidth(char) * size, 0);
    if (used + lineWidth > width && used) {
      rows.push('');
      used = 0;
    }
    for (const char of word) {
      const next = glyphWidth(char) * size;
      if (used + next > width && used) {
        rows.push('');
        used = 0;
      }
      if (!used && /\s/u.test(char)) continue;
      rows[rows.length - 1] += char;
      used += next;
    }
  }
  if (rows.length > maxLines) {
    rows.length = maxLines;
    let last = rows[maxLines - 1].trimEnd();
    while ([...last].reduce((sum, char) => sum + glyphWidth(char) * size, size, 0) > width) {
      last = [...last].slice(0, -1).join('');
    }
    rows[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return rows;
}

function label(x, y, words, options = {}) {
  const { size = 24, weight = 550, fill = ink, anchor = 'start', width = 600, lines = 1,
    leading = Math.round(size * 1.38), spaced = 0 } = options;
  let rows = wrap(words, size, width, lines);
  // Keep a short CJK tail with a few preceding characters without adding a row.
  if (rows.length > 1 && rows.at(-1).length <= 3 && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(rows.at(-1))) {
    const balanced = wrap(words, size, width - 3 * size, Infinity);
    if (balanced.length === rows.length) rows = balanced;
  }
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${spaced}">${rows.map((row, i) =>
    `<tspan x="${x}" dy="${i ? leading : 0}">${safe(row)}</tspan>`).join('')}</text>`;
}

function rect(x, y, width, height, fill, radius = 0, extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" ${extra}/>`;
}

function axes(variant, mode, pack, color, spacing) {
  const width = 422;
  const rows = pack[mode].map(([key, left, right], index) => {
    const score = clamp(variant.axes?.[key] ?? variant.scores?.[key]);
    const y = 109 + index * spacing;
    const labelWidth = right ? 170 : 335;
    let fontSize = 21;
    while (fontSize > 14 && [left, right].some(t => wrap(t, fontSize, labelWidth, Infinity).length > 1)) fontSize--;
    const amount = score * width / 100;
    const start = right ? Math.min(width - amount, width / 2) : 0;
    const length = right ? Math.abs(amount - width / 2) : amount;
    const percent = Math.round(right ? Math.max(score, 100 - score) : score);
    const leftWeight = right && score < 50 ? 500 : 750;
    const rightWeight = score <= 50 ? 750 : 500;
    return `
      ${label(0, y, left, { size: fontSize, width: labelWidth, weight: leftWeight })}
      ${right ? label(width, y, right, { size: fontSize, anchor: 'end', width: labelWidth, weight: rightWeight }) : ''}
      ${label(right ? width / 2 : width, y, `${percent}%`, { size: 24, anchor: right ? 'middle' : 'end', weight: 800 })}
      ${rect(0, y + 17, width, 14, '#DFDDD6', 2)}
      ${rect(start, y + 17, length, 14, color, Math.min(2, length / 2))}
      ${right ? `<path d="M${width / 2} ${y + 13}v22" stroke="${ink}" stroke-opacity=".65"/>` : ''}`;
  }).join('');
  return label(0, 32, pack.editions[mode], { size: 25, weight: 800 }) +
    '<path d="M0 52H422" stroke="#CECBC2"/>' + rows;
}

const textValue = value => typeof value === 'string' ? value.trim() : '';
const textList = items => Array.isArray(items) ? items.map(textValue).filter(Boolean) : [];

function profile(variant, archetype, lang, noQuotes, height) {
  const pack = packs[lang];
  const color = archetype.color;
  const symptoms = textList(variant.symptoms);
  // Older highlights were aggregate statistics. Only reuse prose evidence or reviewed quotes.
  const legacy = [...textList(variant.evidence), ...textList(variant.quotes).slice(0, 1)];
  const moment = noQuotes ? '' : (textValue(variant.moment) || symptoms[0] || legacy[0] || '');
  const divider = y => `<path d="M26 ${y}H460" stroke="#D8D4CA"/>`;
  const width = 432;

  const weakness = textValue(variant.kryptonite) || archetype.defaultKryptonite[lang];

  const matches = ['bestMatch', 'nemesis'].map(key => {
    const code = Object.hasOwn(ARCHETYPES, variant[key]) ? variant[key] : archetype[key];
    return { key, code, name: ARCHETYPES[code].name[lang] };
  });
  const pairSize = matches.some(({ name }) => wrap(name, 17, 195, 2).length > 1) ? 16 : 17;
  const pairHeight = 116 + (matches.some(({ name }) => wrap(name, pairSize, 195, 2).length > 1) ? 22 : 0);
  const fields = moment ? [[pack.moment, moment], [pack.kryptonite, weakness]] : [[pack.kryptonite, weakness]];
  // Measure both paragraphs together. Keep their headings close to the first line.
  let rows, leading, slack, size;
  for (size = height > 620 ? 28 : 24; size >= 18; size--) {
    leading = Math.round(size * 1.43);
    rows = fields.map(([title, text]) => ({title, text, count: wrap(text, size, width, Infinity).length}));
    slack = height - 52 - pairHeight - rows.reduce((sum, r) => sum + 24 + leading * r.count, 0);
    if (slack >= 24 * rows.length || size === 18) break;
  }
  const cardHeight = height + Math.max(0, 20 * rows.length - slack);
  const scale = height / cardHeight;
  const pad = Math.max(10, slack / (2 * rows.length));
  let y = 52;
  const sections = rows.map(({ title, text, count }) => {
    const headingY = y + pad + 16;
    y += 2 * pad + 24 + count * leading;
    return label(26, headingY, title, { size: 19, weight: 800, fill: muted }) +
      label(26, headingY + leading, text, { size, width, lines: count, leading, weight: 550 }) + divider(y);
  }).join('');
  const pairingY = cardHeight - pairHeight;
  return `
    <g transform="translate(${486 * (1 - scale)} 0) scale(${scale})">
    ${rect(0, 0, 486, cardHeight, 'url(#profile-paper)', 3, 'stroke="#D8D4CA"')}
    ${label(26, 34, pack.profile, { size: 25, weight: 800 })}
    ${divider(52)}
    ${sections}
    <path d="M243 ${pairingY + 16}v${pairHeight - 32}" stroke="#D8D4CA"/>
    ${matches.map(({ key, code, name }, index) => {
      const x = index ? 265 : 26;
      return label(x, pairingY + 30, pack[key], { size: 18, weight: 750, fill: muted, width: 195 }) +
        label(x, pairingY + 64, code, { size: 29, weight: 850, width: 195 }) +
        label(x, pairingY + 90, name, { size: pairSize, weight: 550, width: 195, lines: 2, leading: 21 });
    }).join('')}
    </g>`;
}

function character(archetype, floor, height) {
  const codes = archetype.code === 'XQCC' ? ['XQCC', 'RAGE'] : [archetype.code];
  const wide = archetype.code === 'KARP';
  for (const code of codes) {
    try {
      const image = readFileSync(new URL(`../../assets/characters/${code}.webp`, import.meta.url));
      return `<image x="${wide ? 579 : 562}" y="${floor - height}" width="${wide ? 461 : 492}" height="${height}"
        preserveAspectRatio="xMidYMax meet" filter="url(#sticker-lift)"
        href="data:image/webp;base64,${image.toString('base64')}"/>`;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return renderVoxel(archetype.code, archetype.color)
    .replace('<svg ', `<svg x="609" y="${floor - height}" width="407" height="${height}"
      preserveAspectRatio="xMidYMax meet" `);
}

export function renderPosterSvg(verdict, { mode = 'normal', lang = verdict.lang ?? 'en', ratio = '3:4', handle = '', noQuotes = false } = {}) {
  if (!Object.hasOwn(packs, lang) || !['normal', 'roast'].includes(mode) || !['3:4', '9:16'].includes(ratio)) {
    throw new Error('Unsupported poster language, mode or ratio.');
  }

  const pack = packs[lang];
  const source = verdict[mode];
  const variant = verdict.lang && verdict.lang !== lang ? {
    code: source?.code, axes: source?.axes, scores: source?.scores,
    bestMatch: source?.bestMatch, nemesis: source?.nemesis,
  } : source;
  const archetype = getArchetype(variant?.code);
  if (archetype.mode !== mode) throw new Error(`Invalid ${mode} archetype code.`);

  const title = archetype.name[lang];
  const tagline = textValue(variant.tagline) || archetype.tagline[lang];
  const color = archetype.color;
  const stageInk = ['#B87A2B', '#C98B2B'].includes(color) ? ink : paper;
  const height = ratio === '9:16' ? 1920 : 1440;
  const extra = height - 1440;

  const count = verdict.stats?.totalTurns;
  const note = Number.isFinite(count) && count <= 50 ? pack.confidence[count < 20 ? 0 : 1] : '';
  const commentary = textValue(variant.commentary);
  let commentaryWidth = 887;
  const targetSize = extra ? 34 : 30;
  const commentarySize = wrap(commentary, targetSize, commentaryWidth, Infinity).length <= 4 ? targetSize : 28;
  const commentaryLeading = Math.round(commentarySize * 1.42);
  const lines = wrap(commentary, commentarySize, commentaryWidth, 8).length;
  if (['zh','zh-Hant','ja','ko'].includes(lang) && lines > 1 && wrap(commentary, commentarySize, commentaryWidth, 8).at(-1).length < 8) {
    const narrower = commentaryWidth - 3 * commentarySize;
    if (wrap(commentary, commentarySize, narrower, 9).length === lines) commentaryWidth = narrower;
  }
  // Reserve a consistent gap above the footer and share the remaining height.
  const cardHeight = Math.max(134 + Math.round(extra * .12), 44 + lines * commentaryLeading);
  const stage = Math.round(591 + extra * .36 - Math.max(0, lines - 3) * 25);
  const stageShift = stage - 574;
  const cardY = stage + 66;
  const detailY = commentary ? cardY + cardHeight + 30 : stage + 58;
  const detailRoom = height - 112 - detailY;
  const axisSpacing = (detailRoom - 140) / 3;
  const titleY = 337 + stageShift * .52;
  const taglineY = titleY + 58 + (wrap(title, 42, 537, 2).length - 1) * 47;
  return `<svg id="poster" xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}" xml:lang="${pack.languageTag}" role="img" aria-labelledby="poster-title">
  <title id="poster-title">${safe(title)} | ${safe(pack.untitled)}</title>
  <style>
    #poster { font-family: ${pack.font}; ${lang === 'ja' ? 'font-feature-settings: "palt";' : ''} }
    #poster .code { font-family: "Avenir Next", "Arial Black", system-ui, sans-serif; }
  </style>
  <defs>
    <linearGradient id="profile-paper" x2="0" y2="1">
      <stop stop-color="#FFFDF8"/>
      <stop offset="1" stop-color="#F8F5ED"/>
    </linearGradient>
    <filter id="sticker-lift" x="-12%" y="-10%" width="124%" height="122%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#201912" flood-opacity=".19"/>
    </filter>
  </defs>
  ${rect(0, 0, 1080, height, paper)}
  <path d="M0 0H1080V${stage - 28}L0 ${stage}Z" fill="${color}"/>
  <path d="M1080 154V${stage - 28}L0 ${stage}V${stage - 97}Z" fill="#1A1D21" opacity=".13"/>
  <text class="code" x="60" y="78" font-size="37" letter-spacing="-1.2" font-weight="850" fill="${stageInk}">vibeBTI</text>
  ${label(239, 76, pack.edition[mode], { size: 21, fill: stageInk, weight: 650 })}
  <path d="M60 105H1020" stroke="${stageInk}" opacity=".35"/>
  <text class="code" x="53" y="${267 + stageShift * .38}" font-weight="900"
    font-size="159" letter-spacing="-5" fill="${stageInk}">${archetype.code}</text>
  ${label(60, titleY, title, { size: 42, weight: 800, width: 537, lines: 2, leading: 47, fill: stageInk })}
  ${label(60, taglineY, tagline, { size: 31, weight: 650, width: 512, lines: 3, leading: 39, fill: stageInk })}
  ${character(archetype, stage + 27, 478 + stageShift)}
  ${commentary ? `
    ${label(60, cardY - 16, pack.commentary[mode], { size: 25, weight: 800 })}
    ${rect(60, cardY, 960, cardHeight, '#FFFCF6')}
    ${rect(60, cardY, 6, cardHeight, color)}
    ${label(96, cardY + (cardHeight - (lines - 1) * commentaryLeading) / 2 + 10, commentary,
      { size: commentarySize, leading: commentaryLeading, width: commentaryWidth, lines: 8, weight: 550 })}
  ` : ''}
  ${note ? label(1020, commentary ? cardY - 16 : detailY - 14, note, { size: 17, width: 230, anchor: 'end', fill: muted }) : ''}
  <g transform="translate(60 ${detailY})">${axes(variant, mode, pack, color, axisSpacing)}</g>
  <g transform="translate(534 ${detailY})">${profile(variant, archetype, lang, noQuotes, detailRoom)}</g>
  <path d="M60 ${height - 64}H1020" stroke="#C7C6BE"/>
  ${label(60, height - 26, handle, { size: 19, width: 555, fill: muted })}
  ${label(1020, height - 26, 'OrangeOrcaDraws/vibeBTI', { size: 19, width: 440, anchor: 'end', fill: muted })}
</svg>`;
}

export function renderPosterHtml(verdict, options = {}) {
  const poster = renderPosterSvg(verdict, options);
  const file = options.mode === 'roast' ? 'roast' : 'mbti';
  const lang = options.lang ?? verdict.lang ?? 'en';
  const pack = packs[lang];
  return `<!doctype html>
<html lang="${pack.languageTag}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src blob: data:">
<title>${safe(pack.untitled)}</title>
<style>
html,body{margin:0;padding:0;background:#F6F5F0}
#poster{display:block;width:min(100%,1080px);height:auto;margin:0 auto}
button{display:block;margin:20px auto;padding:12px 24px;border:1px solid #1A1D21;background:#fff;color:#1A1D21;font:600 16px system-ui;cursor:pointer}
@media print{button{display:none}}
</style>
<body>
${poster}
<button type="button" id="save">${safe(pack.save)}</button>
<script>
document.getElementById('save').addEventListener('click', () => {
  const svg = document.getElementById('poster');
  const source = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], {type:'image/svg+xml;charset=utf-8'}));
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Number(svg.getAttribute('width'));
    canvas.height = Number(svg.getAttribute('height'));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(source);
    canvas.toBlob(blob => {
      if (!blob) return;
      const download = document.createElement('a');
      download.href = URL.createObjectURL(blob);
      download.download = '${lang}_${file}.png';
      download.click();
      setTimeout(() => URL.revokeObjectURL(download.href), 1000);
    }, 'image/png');
  };
  img.onerror = () => URL.revokeObjectURL(source);
  img.src = source;
});
</script>
</body>
</html>`;
}
