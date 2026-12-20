import { getArchetype } from './archetypes.mjs';

const unit = 43;
const ink = '#322d3d';
const ivory = '#fff5dd';
const wood = '#b7734e';
const mint = '#95f2c4';
const golden = '#ffd365';
const scarlet = '#f47a72';
const blue = '#a6dbff';

function project(x, y, z) {
  return [(x - y) * unit * Math.cos(Math.PI / 6), (x + y) * unit / 2 - z * unit];
}

function shade(hex, target, strength) {
  return '#' + [1, 3, 5].map(index => {
    const from = Number.parseInt(hex.slice(index, index + 2), 16);
    const to = Number.parseInt(target.slice(index, index + 2), 16);
    return Math.round(from + (to - from) * strength).toString(16).padStart(2, '0');
  }).join('');
}

function corners({ x, y, z, w, d, h }) {
  return [
    project(x, y, z), project(x + w, y, z), project(x + w, y + d, z), project(x, y + d, z),
    project(x, y, z + h), project(x + w, y, z + h), project(x + w, y + d, z + h), project(x, y + d, z + h),
  ];
}

function bounds(points) {
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

function paintOrder(boxes) {
  const graph = boxes.map(() => []);
  const incoming = boxes.map(() => 0);
  for (const [i, a] of boxes.entries()) {
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (a.bounds.left >= b.bounds.right || b.bounds.left >= a.bounds.right ||
          a.bounds.top >= b.bounds.bottom || b.bounds.top >= a.bounds.bottom) continue;
      const behind = (v, u) => v.x + v.w <= u.x + 0.0001 ||
        v.y + v.d <= u.y + 0.0001 || v.z + v.h <= u.z + 0.0001;
      if (behind(a, b) === behind(b, a)) continue;
      const [from, to] = behind(a, b) ? [i, j] : [j, i];
      graph[from].push(to);
      incoming[to]++;
    }
  }
  const pending = [...boxes.keys()].sort((a, b) => boxes[a].depth - boxes[b].depth);
  const ordered = [];
  while (pending.length) {
    const ready = pending.findIndex(index => incoming[index] === 0);
    const [index] = pending.splice(Math.max(0, ready), 1);
    ordered.push(boxes[index]);
    for (const next of graph[index]) incoming[next]--;
  }
  return ordered;
}

function blockSVG({ points, color, outline }) {
  return [
    [[5, 1, 2, 6], shade(color, '#2b223d', 0.27)],
    [[7, 3, 2, 6], color],
    [[4, 5, 6, 7], shade(color, '#fff4dc', 0.25)],
  ].map(([face, fill]) => {
    const coords = face.map(index => points[index].map(value => value.toFixed(2)).join(',')).join(' ');
    return `<polygon points="${coords}" fill="${fill}" stroke="${outline ? ink : fill}" stroke-width="${outline ? 1.4 : 0.38}"/>`;
  }).join('');
}

const hairpieces = {
  part: [[0.00, .08, 6.67, 2.82, 3.71, .27], [0, 2.62, 6.2, 1.03, 1.18, .47], [.2, .35, 6.94, 1.52, 2.25, .28], [2.82, .03, 6.66, 1.57, 3.5, .19]],
  bedhead: [[0, .03, 6.59, 4.4, 3.82, .29], [.2, .53, 6.88, .74, .8, .53], [1.8, 2.18, 6.88, .70, .83, .64], [2.43, 1.45, 6.88, .8, .92, .29], [3.35, 2.7, 6.38, .75, .98, .23]],
  pompadour: [[0, .05, 6.60, 4.38, 3.78, .29], [.39, 1.35, 6.89, 3.3, 2.2, .35], [.83, 2.38, 7.24, 2.55, 1.17, .23], [1.18, 2.88, 7.47, 1.61, .67, .23]],
  cowlick: [[0, .03, 6.58, 4.4, 3.79, .28], [.52, 2.95, 6.28, .97, .88, .3], [1.85, 1.18, 6.86, .84, 1.43, .28], [2.28, 1.18, 7.14, .53, .84, .35], [2.63, 1.18, 7.49, .47, .57, .28]],
  long: [[0, .03, 6.54, 4.42, 3.74, .36], [3.98, .06, 3.9, .49, 3.0, 2.64], [-.18, .1, 4.02, .52, 3.66, 2.52], [0, 3.29, 5.95, .65, .55, .59]],
  flower: [[0, .05, 6.53, 4.38, 3.7, .34], [3.86, .4, 4.9, .59, 3.32, 1.63], [.15, 2.73, 6.88, 1.02, .87, .28], [.43, 2.99, 7.15, .53, .47, .23, golden], [.16, 2.8, 7.08, .42, .38, .21, scarlet], [.91, 3.21, 7.08, .44, .36, .21, scarlet]],
  ribbon: [[0, .05, 6.6, 4.4, 3.68, .27], [.4, 2.7, 6.26, 1.23, 1.03, .34], [2.55, 2.32, 6.87, .64, .68, .54, scarlet], [3.16, 2.4, 6.89, .43, .59, .34, golden], [3.59, 2.32, 6.87, .64, .68, .54, scarlet]],
  puffs: [[0, .05, 6.58, 4.38, 3.73, .3], [.02, 1.82, 6.88, 1.27, 1.46, .44], [3.19, 1.82, 6.88, 1.22, 1.46, .44], [.15, 1.94, 7.32, .99, 1.24, .29], [3.32, 1.96, 7.32, .97, 1.2, .29]],
  crop: [[0, .04, 6.58, 4.38, 3.76, .32], [.06, 2.45, 6.37, .98, 1.32, .22], [1.14, .51, 6.90, 2.25, 2.4, .10]],
  beret: [[0, .03, 6.64, 4.4, 3.76, .22], [.40, .13, 6.86, 3.95, 3.10, .33, 'main'], [.68, .25, 7.19, 3.76, 2.67, .17, 'main'], [2.35, .93, 7.36, .31, .33, .24, 'light']],
  cap: [[.03, .03, 6.63, 4.34, 3.73, .24], [.25, .25, 6.87, 3.95, 2.96, .39, 'main'], [.49, 3.16, 6.57, 3.37, 1.34, .22, 'main'], [1.82, 3.26, 6.94, .7, .045, .2, 'light']],
  undercut: [[.08, .03, 6.62, 4.2, 3.77, .22], [.03, 2.19, 6.84, 2.51, 1.59, .36], [.26, 2.47, 7.2, 1.68, 1.25, .21], [4.38, .46, 5.85, .08, 1.83, .48]],
  beanie: [[.01, .01, 6.42, 4.4, 3.83, .29, 'light'], [.13, .16, 6.71, 4.13, 3.54, .47, 'main'], [.39, .39, 7.18, 3.61, 3.0, .23, 'main'], [1.78, 1.14, 7.41, .76, .75, .30, 'light']],
  band: [[0, .02, 6.55, 4.4, 3.8, .3], [.29, .25, 6.85, 3.71, 2.95, .23], [.01, 3.79, 6.15, 4.39, .13, .22, 'light'], [4.4, .2, 6.15, .13, 3.59, .22, 'light'], [4.54, 1.36, 5.92, .5, .2, .24, 'main']],
  flame: [[0, .03, 6.54, 4.4, 3.79, .32], [.2, 1.12, 6.86, 3.95, 2.39, .27, 'main'], [.36, 2.46, 7.13, .69, .75, .55, scarlet], [1.46, 1.88, 7.13, .82, 1.02, .74, 'light'], [2.94, 2.03, 7.13, .72, .94, .53, scarlet], [1.28, 1.88, 7.87, .50, .61, .23, golden]],
  sprout: [[.13, .14, 6.58, 4.15, 3.49, .2, '#a66b42'], [.36, .43, 6.78, 3.61, 2.88, .2, '#bd8454'], [1.91, 1.71, 6.98, .25, .31, .53, '#638647'], [1.32, 1.43, 7.39, .61, .57, .19, '#a4c874'], [2.13, 1.65, 7.49, .72, .51, .18, '#7ca659'], [2.63, 1.7, 7.67, .33, .37, .14, '#a4c874']],
  nightcap: [[0, .03, 6.49, 4.40, 3.79, .28, 'light'], [.14, .18, 6.77, 4.18, 3.5, .36, 'main'], [.75, .32, 7.13, 3.56, 3.03, .27, 'main'], [1.62, .45, 7.4, 2.96, 2.45, .25, 'main'], [3.72, 1.42, 7.15, .87, .77, .25, 'main'], [4.41, 1.42, 6.91, .57, .76, .34, 'light']],
  headset: [[0, .03, 6.59, 4.4, 3.79, .27], [.14, 1.0, 6.86, 4.13, .78, .28, 'main'], [-.22, .98, 5.59, .4, .79, 1.3, 'main'], [4.25, .98, 5.61, .41, .79, 1.28, 'main'], [-.32, .57, 5.02, .43, 1.37, .9, 'light'], [4.41, .57, 5.02, .47, 1.37, .9, 'light'], [4.48, 1.82, 5.16, .18, 2.02, .15, 'main'], [4.08, 3.78, 5.14, .61, .2, .23, 'light']],
  hood: [[-.13, .03, 6.51, 4.6, 3.83, .47, 'main'], [-.16, .11, 4.33, .48, 3.74, 2.18, 'main'], [4.03, .13, 4.36, .49, 3.68, 2.15, 'main'], [.21, .32, 6.98, 3.93, 3.18, .18, 'light']],
  visor: [[.01, .05, 6.58, 4.37, 3.77, .31, 'main'], [.22, 3.71, 6.1, 4.13, .18, .25, 'light'], [4.38, .29, 6.07, .19, 3.58, .28, 'main'], [4.5, 1.03, 6.17, .15, .55, .15, mint]],
};

function faceDecals(add, face) {
  const flat = (x, z, w, h, c = ink, layer = 0) => add(x, 3.815 + layer * .012, z, w, .025, h, c, false);
  const mouthZ = 4.22;
  for (const [i, x] of [.84, 2.92].entries()) {
    if (face === 'tired' || face === 'drowsy') flat(x - .13, 4.72, .84, .26, '#a56e89');
    if (face === 'rage' || face === 'resolve' || face === 'brow') {
      flat(x - .08, 5.50 + i * .04, .76, .19);
      flat(x + (i ? .01 : .48), 5.38, .22, .19);
    }
    if (face === 'glasses' || face === 'visor') {
      flat(x - .2, 4.86, 1.03, .69, '#40344a');
      flat(x - .07, 4.99, .77, .43, face === 'visor' ? mint : '#c3d9ee', 3);
      flat(x + .42, 5.06, .18, .30, '#fff9e9', 6);
      continue;
    }
    if (face === 'star' || face === 'sparkle' || face === 'swirl') {
      const color = face === 'star' ? '#ffdd70' : face === 'swirl' ? '#9df5dc' : '#fffdf4';
      flat(x + .02, 4.85, .66, .71);
      flat(x + .09, 5.13, .52, .13, color, 3);
      flat(x + .28, 4.95, .13, .48, color, 3);
      if (face === 'swirl') flat(x + .41, 5.31, .16, .12, '#75adff', 4);
      continue;
    }
    if ((face === 'wink' && i === 1) || face === 'smile' || face === 'soft') {
      flat(x, 5.06, .68, .14);
      flat(x + .12, 5.19, .44, .14);
      continue;
    }
    const low = ['drowsy', 'unimpressed', 'deadpan', 'sideeye'].includes(face);
    if (low) {
      flat(x, 5.06, .67, .25, ivory);
      flat(x + (face === 'sideeye' ? .46 : .26), 5.04, .15, .25, ink, 3);
      flat(x - .02, 5.28, .70, .12);
      continue;
    }
    flat(x + .08, 4.97, .51, .46);
    flat(x + .17, 5.23, .15, .12, '#fffdf4', 3);
  }
  if (face === 'glasses' || face === 'visor') flat(1.65, 5.2, 1.1, .14);
  flat(.33, 4.58, .48, .16, '#e78d84');
  flat(3.73, 4.58, .43, .16, '#e78d84');
  if (['rage', 'talk'].includes(face)) {
    flat(1.81, mouthZ, .73, .38);
    flat(1.94, mouthZ + .04, .47, .10, '#f8838e', 3);
    if (face === 'rage') flat(1.9, mouthZ + .24, .54, .12, '#fff3d9', 3);
  } else {
    flat(1.91, mouthZ + .05, .56, .13);
    if (!['drowsy', 'deadpan', 'unimpressed', 'tired'].includes(face)) {
      flat(1.77, mouthZ + .18, .15, .14);
      flat(2.46, mouthZ + .18, .15, .14);
    }
  }
}

const props = {
  sweetPotato: [
    [.12, .09, .13, .30, .56, .31, '#a85761'],
    [.42, .04, .04, .93, .68, .48, '#b85b69'],
    [1.35, .15, .13, .36, .43, .34, '#e5a169'],
    [1.71, .23, .20, .14, .26, .21, '#ffd17d'],
  ],
  blueprint: [[0, 0, 0, 1.80, .29, 1.19, '#6389e0'], [0, -.05, -.05, .24, .4, 1.29, '#a6d9ff'], [.39, .30, .22, .96, .06, .08, '#d9f6ff'], [.39, .30, .28, .09, .06, .55, '#d9f6ff'], [.43, .30, .76, .85, .06, .08, '#d9f6ff'], [1.22, .30, .48, .08, .06, .31, '#d9f6ff'], [.78, .30, .46, .67, .06, .075, '#d9f6ff']],
  orb: [[.18, .18, .02, 1.15, .70, .21, ink], [.32, .24, .23, .86, .59, .75, '#72cbb9'], [.48, .35, .98, .55, .38, .19, mint], [.55, .83, .65, .17, .06, .17, '#e1fff2']],
  stamp: [[.05, .05, 0, 1.44, .72, .25, '#942d47'], [.48, .19, .25, .57, .46, .59, '#c44a54'], [.23, .09, .84, 1.08, .66, .26, '#ff9c75']],
  megaphone: [[.49, .17, 0, .45, .38, .59, '#805345'], [.14, .05, .56, .95, .64, .54, scarlet], [1.08, -.05, .43, .44, .87, .8, ivory], [1.52, .08, .55, .06, .59, .55, '#923f51']],
  lantern: [[.28, .2, 0, 1.1, .78, .16, '#867153'], [.40, .32, .16, .86, .52, .73, '#ffe696'], [.28, .20, .89, 1.1, .78, .16, '#867153'], [.65, .34, 1.05, .36, .44, .27, '#665145'], [.43, .86, .20, .11, .045, .65, wood], [1.12, .86, .20, .11, .045, .65, wood]],
  book: [[.03, .03, 0, 1.46, .39, 1.13, '#bf6da4'], [.08, .43, .10, 1.22, .13, .89, ivory], [.15, .56, .12, 1.31, .13, .95, '#df92c2'], [.44, .7, .69, .72, .05, .11, '#ffdb71']],
  flag: [[.22, .3, 0, .12, .12, 1.39, wood], [.35, .25, .73, 1.22, .19, .61, '#8cceac'], [1.54, .25, .91, .20, .19, .24, '#8cceac'], [.67, .45, .95, .57, .05, .10, ivory]],
  camera: [[.07, .12, .15, 1.5, .58, .81, '#4e4653'], [.22, .24, .96, .42, .38, .19, '#eec38c'], [.54, .70, .34, .65, .18, .52, '#acadd0'], [.66, .88, .42, .43, .12, .36, '#36435b'], [.76, 1.00, .57, .12, .04, .13, blue], [1.28, .72, .74, .24, .05, .16, '#fff5d8']],
  clipboard: [[.08, .05, 0, 1.31, .26, 1.25, wood], [.22, .31, .10, 1.04, .07, .99, ivory], [.53, .39, .99, .43, .11, .25, '#758da2'], [.54, .39, .76, .51, .045, .09, '#85a393'], [.54, .39, .50, .51, .045, .09, '#85a393'], [.54, .39, .26, .51, .045, .09, '#85a393'], ...[.26,.5,.76].map(z => [.32, .40, z, .12, .04, .1, '#587e67'])],
  mug: [[.22, .17, .02, 1.01, .71, .75, '#abd9dc'], [.31, .25, .77, .81, .55, .07, '#744e3f'], [1.23, .36, .14, .35, .28, .12, '#abd9dc'], [1.23, .36, .60, .35, .28, .12, '#abd9dc'], [1.50, .36, .26, .10, .28, .34, '#abd9dc'], [.58, .44, .85, .11, .11, .31, '#fff5d9'], [.68, .42, 1.15, .12, .10, .23, '#fff5d9']],
  tray: [[0, .10, .05, 1.72, .78, .12, '#936050'], [.23, .21, .17, .55, .53, .49, '#ffabab'], [.30, .30, .65, .41, .35, .05, '#845745'], [1.00, .28, .17, .50, .39, .34, '#d3a469'], [1.07, .31, .51, .35, .31, .08, '#f8d394']],
  wrench: [[.51, .18, 0, .42, .31, .76, '#a2b4c3'], [.19, .18, .75, 1.08, .31, .19, '#b5c7cf'], [.16, .18, .91, .26, .31, .36, '#b5c7cf'], [1.04, .18, .91, .26, .31, .36, '#b5c7cf']],
  brush: [[.65, .19, 0, .24, .28, .73, wood], [.46, .14, .72, .62, .36, .17, '#b5c7cf'], [.47, .15, .89, .60, .35, .26, '#b7795e'], [.54, .15, 1.15, .51, .35, .17, scarlet]],
  rocket: [[.45, .25, .14, .70, .55, .84, ivory], [.52, .29, .98, .54, .47, .22, scarlet], [.62, .34, 1.20, .35, .35, .23, scarlet], [.15, .29, .13, .30, .43, .33, scarlet], [1.16, .29, .13, .31, .43, .33, scarlet], [.64, .82, .66, .29, .08, .24, blue], [.66, .36, -.09, .26, .3, .23, golden]],
  mic: [[.63, .42, .05, .25, .33, .73, '#545166'], [.48, .31, .78, .55, .51, .42, '#e4a8dd'], [.53, .35, 1.2, .45, .42, .12, '#e4a8dd'], [.53, .82, .98, .45, .06, .085, '#71547c']],
  keyboard: [[0, .06, .31, .83, .76, .24, '#9c758d'], [.93, .19, .04, .92, .76, .24, '#9c758d'], ...[.12,.37,.61,1.07,1.33,1.58].flatMap((x, i) => [.22,.46].map(y => [x,y+(i > 2 ? .13 : 0),i > 2 ? .28 : .55,.15,.16,.11,ivory])), [.80, .44, .65, .16, .13, .14, golden], [.98, .57, .52, .13, .13, .14, golden]],
  potato: [[.17, .12, 0, 1.12, .78, .25, '#a97044'], [.07, .07, .25, 1.33, .88, .50, '#bf8a57'], [.27, .22, .75, .90, .61, .23, '#bf8a57'], [.39, .95, .48, .14, .045, .10, '#714832'], [.93, .95, .48, .14, .045, .10, '#714832'], [.65, .95, .32, .16, .045, .065, '#714832']],
  iced: [[.30, .22, 0, .85, .65, .19, '#bb8b6b'], [.23, .15, .19, 1.01, .79, .61, '#ac7257'], [.19, .11, .8, 1.09, .88, .17, '#e7d5bd'], [.94, .33, .97, .15, .15, .46, mint], [.33, .95, .24, .81, .066, .28, '#f4e3cc'], [.48, 1.015, .30, .48, .04, .13, '#507465'], [.40, .27, .98, .25, .23, .095, '#d4e6e4'], [.71, .50, .98, .22, .23, .09, '#d4e6e4']],
  eraser: [[.19, .23, .11, 1.36, .65, .39, '#e5a1bf'], [.42, .22, .08, .69, .68, .45, '#75a1c5'], [.57, .90, .20, .39, .035, .12, ivory]],
  heart: [[.48,.28,.11,.58,.38,.25,scarlet],[.22,.28,.36,1.11,.38,.37,scarlet],[.22,.28,.73,.48,.38,.28,scarlet],[.86,.28,.73,.46,.38,.28,scarlet],[.36,.66,.76,.16,.04,.12,'#ffc0b3']],
  switch: [[.18,.21,.05,1.22,.57,.65,'#b0bec6'],[.30,.78,.22,.98,.12,.28,'#374650'],[.38,.9,.24,.39,.1,.24,mint]],
  loop: [[.15,.2,.15,1.25,.35,.23,mint],[.15,.2,.38,.22,.35,.61,mint],[1.18,.2,.38,.22,.35,.61,mint],[.15,.2,.99,1.25,.35,.22,mint],[.81,.22,.78,.37,.36,.20,ivory],[.94,.22,.58,.24,.36,.21,ivory]],
  stack: [[.02,.08,0,1.74,.74,.23,'#a6c8cb'],[.14,.14,.23,1.48,.74,.22,ivory],[.04,.04,.45,1.61,.75,.22,'#d7a9bc'],[.17,.10,.67,1.38,.73,.23,ivory],[.21,.85,.63,.72,.035,.07,'#826f7a']],
  arrow: [[.07,.2,.14,1.38,.41,.27,'#8cddd6'],[1.18,.2,.41,.27,.41,.58,'#8cddd6'],[.91,.2,.78,.27,.41,.21,'#8cddd6'],[.67,.2,.98,.78,.41,.2,'#8cddd6']],
  terminals: [[-.15,.14,.48,.96,.33,.82,'#384261'],[.76,.29,.11,.96,.34,.82,'#414664'],[.01,.48,.67,.66,.06,.49,'#212e43'],[.89,.64,.29,.66,.06,.49,'#212e43'],[.09,.55,.99,.23,.035,.07,mint],[.21,.55,.88,.33,.035,.07,mint],[.96,.70,.6,.20,.035,.075,mint],[1.1,.70,.49,.30,.035,.075,mint]],
  hourglass: [[.18,.15,0,1.22,.77,.19,'#807fb7'],[.18,.15,1.11,1.22,.77,.19,'#807fb7'],[.37,.27,.19,.83,.54,.29,'#a0dbda'],[.47,.34,.48,.64,.41,.17,'#93f1db'],[.61,.38,.65,.35,.31,.18,mint],[.47,.34,.83,.64,.41,.28,'#a0dbda']],
};

const companions = {
  cactus: [[0,0,0,.67,.58,.33,wood],[.18,.14,.33,.30,.28,.73,'#619a6f'],[.01,.14,.55,.17,.22,.30,'#8ab982'],[.49,.20,.68,.15,.20,.31,'#8ab982'],[.25,.21,1.06,.13,.15,.12,scarlet]],
  bug: [[.08,.10,.1,.59,.47,.40,'#6c5978'],[0,.12,0,.72,.47,.13,'#6c5978'],[.17,.57,.26,.13,.045,.10,ivory],[.42,.57,.26,.13,.045,.10,ivory],[.12,.2,.50,.11,.11,.14,'#9b7eb0'],[.52,.32,.50,.11,.11,.14,'#9b7eb0']],
  flag: [[.1,.12,0,.52,.48,.17,'#ba8d6b'],[.32,.3,.17,.11,.12,.77,wood],[.43,.3,.55,.49,.14,.37,golden]],
  duck: [[.03,.08,0,.66,.53,.30,golden],[.26,.12,.30,.37,.40,.34,golden],[.11,.50,.37,.36,.20,.13,'#f39c48'],[.4,.52,.51,.10,.05,.105,ink]],
  fern: [[0,0,0,.65,.57,.30,wood],[.23,.17,.30,.16,.18,.50,'#639781'],[.06,.14,.55,.56,.22,.14,'#72a76b'],[.18,.03,.77,.21,.45,.14,'#a4c17c']],
  mushroom: [[.22,.10,0,.31,.36,.45,ivory],[.05,.03,.43,.64,.50,.2,'#e57972'],[.17,.10,.63,.41,.35,.15,'#f39483'],[.22,.53,.47,.14,.05,.10,ivory],[.55,.52,.5,.08,.05,.08,ivory]],
  star: [[.17,.04,0,.42,.4,.18,'#bd8b60'],[.30,.18,.18,.18,.19,.72,golden],[.09,.18,.44,.61,.19,.19,golden]],
  clock: [[.14,.05,0,.53,.45,.55,'#617890'],[.21,.50,.07,.39,.07,.41,ivory],[.40,.57,.25,.07,.04,.17,ink],[.33,.57,.23,.12,.04,.06,ink]],
  bird: [[.04,.1,0,.6,.45,.27,'#adbeeb'],[.27,.16,.27,.37,.36,.25,'#adbeeb'],[.24,.5,.3,.17,.19,.1,wood],[.48,.52,.36,.112,.04,.10,ink]],
};

function pedestal(add, pattern, accent, palette) {
  add(-.94, -.63, 0, 6.58, 5.24, .24, palette.dark);
  add(-.94, -.63, .24, 6.58, 5.24, .40, '#d9c8ba');
  add(-.89, -.58, .64, 6.48, 5.14, .12, '#f0dfcd');
  add(-.86, 4.615, .34, 6.43, .042, .16, accent, false);
  add(5.64, -.55, .34, .042, 5.19, .16, accent, false);
  const patterns = {
    grid: [.02,.15,.28,.41,.54,.67,.80,.93],
    dots: [.08,.22,.36,.50,.64,.78,.92],
    line: [.06,.48,.90],
    steps: [.04,.16,.29,.43,.60,.79,.94],
    arches: [.10,.16,.33,.40,.58,.65,.82,.88],
    bolts: [.07,.12,.47,.52,.87,.92],
    crack: [.10,.29,.55,.63,.73,.86],
    stars: [.08,.22,.28,.50,.70,.76,.9],
  };
  for (const [i, x] of patterns[pattern].entries()) {
    const widths = { line: .35, dots: .14, grid: .09 };
    const w = widths[pattern] ?? .19;
    add(x * 6.1 - .70, 4.658, .30 + (pattern === 'steps' ? i * .027 : 0), w, .035, .24, palette.main, false);
    if (pattern === 'grid' || pattern === 'stars') {
      add(x * 6.2 - .61, 4.10, .76, .12, .17, .025, palette.light, false);
    }
  }
}

function figure(add, loadout, palette) {
  const { main, dark, light, skin } = palette;
  const shoes = shade(dark, '#e4cbb3', .24);
  for (const x of [.63, 2.64]) {
    add(x, .68, .76, 1.16, 2.47, .22, ivory);
    add(x, .79, .98, 1.16, 2.32, .35, shoes);
    add(x + .07, 3.11, 1.09, .96, .049, .10, light, false);
    add(x + .1, .93, 1.33, .97, 1.62, .46, dark);
  }
  add(.52, .76, 1.77, 3.26, 2.19, 1.53, main);
  add(.50, 2.94, 1.76, 3.30, .11, .24, dark);
  add(1.22, 1.0, 3.3, 1.82, 1.76, .29, light);
  if (loadout.outfit === 'hoodie' || loadout.outfit === 'sweater') {
    add(1.10, 2.967, 2.02, 2.06, .08, .30, shade(main, ivory, .25));
    if (loadout.outfit === 'hoodie') {
      add(1.49, 2.98, 2.66, .10, .07, .60, light, false);
      add(2.67, 2.98, 2.80, .10, .07, .46, light, false);
    } else {
      for (const z of [2.45, 2.6]) add(.62, 2.962, z, 3.04, .025, .068, light, false);
    }
  } else {
    add(2.08, 2.959, 1.99, .14, .08, 1.24, light, false);
    for (const z of [2.18, 2.50, 2.82]) add(2.12, 3.04, z, .07, .031, .073, dark, false);
    add(.75, 2.96, 2.40, .75, .04, .35, shade(main, ivory, .3));
    if (loadout.outfit === 'coat') add(.72, 2.96, 2.88, 2.90, .05, .26, dark);
  }
  add(-.08, 1.03, 2.05, .78, 1.62, 1.08, main);
  add(3.70, 1.07, 2.09, .79, 1.64, 1.03, main);
  add(-.08, 2.64, 2.05, .78, .32, .58, light);
  add(3.70, 2.70, 2.09, .79, .31, .54, light);
  add(-.055, 2.96, 2.08, .66, .48, .49, skin);
  add(3.82, 3.01, 2.12, .64, .57, .51, skin);
  add(.11, .13, 3.50, 4.18, 3.57, .16, shade(skin, wood, .18));
  add(0, 0, 3.66, 4.40, 3.81, 2.99, skin);
  add(-.15, 2.59, 4.58, .16, .75, .61, skin);
  add(4.39, 2.25, 4.52, .23, .72, .63, skin);
  add(4.62, 2.45, 4.70, .05, .31, .26, '#e48d89', false);
  for (const [x, y, z, w, d, h, c = 'dark'] of hairpieces[loadout.hair]) {
    add(x, y, z, w, d, h, palette[c] ?? c);
  }
  faceDecals(add, loadout.face);
}

/** Draw a collectible figure in a fitted 30° isometric SVG viewport. */
export function renderVoxel(code, accent = '#739f8a') {
  const archetype = getArchetype(typeof code === 'string' ? code : code?.code);
  if (!/^#[0-9a-f]{6}$/i.test(accent)) accent = '#739f8a';
  const { loadout, palette } = archetype;
  const boxes = [];
  function add(x, y, z, w, d, h, color, outline = true) {
    const box = { x, y, z, w, d, h, color, outline };
    box.points = corners(box);
    box.bounds = bounds(box.points);
    box.depth = x + y + z + (w + d + h) / 2;
    boxes.push(box);
  }
  pedestal(add, loadout.pedestal, accent, palette);
  figure(add, loadout, palette);
  for (const [x, y, z, w, d, h, color] of props[loadout.prop]) {
    add(x + 2.89, y + 3.46, z + 2.04, w, d, h, color);
  }
  for (const [x, y, z, w, d, h, color] of companions[loadout.companion]) {
    add(x - .63, y + 3.62, z + .76, w, d, h, color);
  }
  const { left, right, top, bottom } = bounds(boxes.flatMap(box => box.points));
  const pad = 21;
  const viewport = [left - pad, top - pad, right - left + 2 * pad, bottom - top + 2 * pad]
    .map(number => number.toFixed(2)).join(' ');
  const id = `sticker-${archetype.code}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewport}" role="presentation">
<defs><filter id="${id}" x="-20%" y="-20%" width="140%" height="145%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="7" result="edge"/>
<feFlood flood-color="#FFFFFF" result="white"/><feComposite in="white" in2="edge" operator="in" result="cut"/>
<feDropShadow in="cut" dx="1.2" dy="4.5" stdDeviation="4" flood-color="#3d2d30" flood-opacity=".24" result="raised"/>
<feMerge><feMergeNode in="raised"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter></defs>
<g filter="url(#${id})" stroke-linejoin="round">${paintOrder(boxes).map(blockSVG).join('')}</g></svg>`;
}
