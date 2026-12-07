// Das Zuhause des Hais (Skill „zeichnen“): vier Räume als Bühnenbilder (360 × 260, der Hai sitzt links vorn, Möbel
// stehen rechts), Tapeten zum Kaufen und das Fenster, durch das man den Ort sieht, an dem er gerade ist.
// Reine SVG-Zeichenketten ohne React, wie components/hai-art.js.

import { SCENES } from './hai-orte.js';

const INK = '#141414';
const sh = (d, fill, w = 1.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const ln = (d, color, w = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rect = (x, y, w, h, fill, sw = 1.6, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const heartD = 'M0 3.2 C-1.6 0.4 -5.6 0.6 -5.6 -2.6 C-5.6 -5 -2.6 -6.2 0 -3.4 C2.6 -6.2 5.6 -5 5.6 -2.6 C5.6 0.6 1.6 0.4 0 3.2 Z';
const heart = (x, y, s, fill, stroke = '') =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="${heartD}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${(1.2 / s).toFixed(2)}"` : ''}/>`;

const WALL = 190; // Unterkante der Wand, darunter Fußleiste und Boden
const P = {
  wood: '#9c7a55',
  woodLight: '#c9a27a',
  woodDark: '#7a5a3c',
  cream: '#f3ede1',
  paper: '#fbf9f4',
  red: '#c0392b',
  blue: '#3a6b98',
  ochre: '#e8c547',
  green: '#4f8a4a',
};

// --- Tapeten (Fläche 360 × 190) ---

const wallFill = (fill) => `<rect width="360" height="${WALL}" fill="${fill}"/>`;
const grid = (dx, dy, fn) =>
  range(Math.ceil(WALL / dy) + 1)
    .flatMap((r) => range(Math.ceil(360 / dx) + 1).map((c) => fn(c * dx + (r % 2 ? dx / 2 : 0), r * dy, r, c)))
    .join('');

const fish = (x, y, flip, fill) =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)"><path d="M-7 0 C-4 -4.4 3 -4.4 5 0 C3 4.4 -4 4.4 -7 0 Z M5 0 L9 -3.4 L9 3.4 Z" fill="${fill}"/><circle cx="-3.6" cy="-0.8" r=".9" fill="#e3eef2"/></g>`;
const star = (x, y, r, fill) => {
  const pts = range(10)
    .map((i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      return `${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
    })
    .join(' L');
  return `<path d="M${pts} Z" fill="${fill}"/>`;
};
const flower = (x, y) =>
  `<g transform="translate(${x} ${y})">${range(5)
    .map((i) => `<ellipse transform="rotate(${i * 72})" cx="0" cy="-3.6" rx="2.2" ry="3.2" fill="#e0675a"/>`)
    .join('')}<circle r="1.8" fill="#e8c547"/><path d="M4 3 C8 4 9 8 7 9 C5 8 4 6 4 3 Z" fill="#86b36f"/></g>`;

export const WALLPAPERS = {
  // Eigene Tapeten der Räume
  kueche: () =>
    `${wallFill('#f4ecd8')}${range(19)
      .map((i) => `<path d="M${10 + i * 20} 0 V${WALL}" stroke="#ebdfc3" stroke-width="5"/>`)
      .join('')}`,
  bad: () =>
    `${wallFill('#dceaf0')}${range(16)
      .map((i) => `<path d="M${i * 24} 0 V${WALL}" stroke="#c3d9e3" stroke-width="1.4"/>`)
      .join('')}${range(9)
      .map((i) => `<path d="M0 ${i * 24} H360" stroke="#c3d9e3" stroke-width="1.4"/>`)
      .join('')}`,
  schlaf: () =>
    `${wallFill('#efe3cf')}${range(15)
      .map((i) => `<path d="M${12 + i * 24} 0 V${WALL}" stroke="#e7d8bf" stroke-width="6"/>`)
      .join('')}`,
  spiel: () =>
    `${wallFill('#f2ead8')}${grid(36, 30, (x, y) => `<path d="M${x - 4} ${y + 4} L${x + 4} ${y - 4}" stroke="#e5d8bb" stroke-width="2.4" stroke-linecap="round"/>`)}`,
  // Zum Kaufen
  't-punkte': () => `${wallFill('#f3ede1')}${grid(26, 22, (x, y) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#e9a79d"/>`)}`,
  't-wellen': () =>
    `${wallFill('#dceaf0')}${range(11)
      .map(
        (r) =>
          `<path d="M-10 ${8 + r * 18} ${range(13)
            .map((i) => `q7.5 ${r % 2 ? 6 : -6} 15 0 t15 0`)
            .join(' ')}" fill="none" stroke="#8fb5cc" stroke-width="2"/>`,
      )
      .join('')}`,
  't-karo': () =>
    `${wallFill('#f3ede1')}${range(10)
      .map((i) => `<rect x="${i * 40 + 6}" y="0" width="14" height="${WALL}" fill="#c0392b" opacity=".16"/>`)
      .join('')}${range(6)
      .map((i) => `<rect x="0" y="${i * 40 + 6}" width="360" height="14" fill="#c0392b" opacity=".16"/>`)
      .join('')}${range(10)
      .map((i) => `<path d="M${i * 40 + 13} 0 V${WALL}" stroke="#3a6b98" stroke-width="1" opacity=".5"/>`)
      .join('')}${range(6)
      .map((i) => `<path d="M0 ${i * 40 + 13} H360" stroke="#3a6b98" stroke-width="1" opacity=".5"/>`)
      .join('')}`,
  't-fische': () => `${wallFill('#e3eef2')}${grid(44, 30, (x, y, r) => fish(x, y + 8, r % 2, '#7fa9c4'))}`,
  't-sterne': () =>
    `${wallFill('#2f4a5f')}${grid(40, 34, (x, y, r, c) => star(x, y + 10, (r + c) % 3 ? 3.4 : 5.4, '#e8c547'))}${grid(40, 34, (x, y) => `<circle cx="${x + 20}" cy="${y + 26}" r="1.2" fill="#f3ede1"/>`)}`,
  't-blumen': () => `${wallFill('#f4ecd8')}${grid(38, 32, (x, y) => flower(x, y + 10))}`,
};
/** Tapete als kleines Muster für den Laden. */
export const wallpaperSvg = (id, className = '') =>
  `<svg class="${className}" viewBox="0 0 90 70" aria-hidden="true">${(WALLPAPERS[id] ?? WALLPAPERS.kueche)()}<rect x=".8" y=".8" width="88.4" height="68.4" fill="none" stroke="${INK}" stroke-width="1.6"/></svg>`;

// --- Fenster: der Ort, an dem er gerade ist ---

// Aussicht von zu Hause: Strand und Meer
function aussicht() {
  return `<rect width="360" height="260" fill="#dfeef5"/>
<circle cx="300" cy="58" r="16" fill="#f2c14e" stroke="${INK}" stroke-width="1.4" class="hai-sun"/>
<path d="M180 70 C179 64 185 61 189 64 C191 57 202 57 204 64 C209 62 214 66 212 71 Z" fill="#fff" stroke="${INK}" stroke-width="1.3"/>
${sh('M140 110 H362 V262 H140 Z', '#7fa9c4', 1.4)}
${ln('M160 124 q6 -4 12 0 M210 134 q6 -4 12 0 M268 120 q6 -4 12 0 M300 140 q6 -4 12 0 M180 146 q6 -4 12 0', '#fff', 1.4)}
${sh('M256 114 L268 92 L272 114 Z', '#fbf9f4', 1.2)}${sh('M252 114 H280 L276 120 H256 Z', '#c0392b', 1.2)}
${sh('M138 170 C200 156 280 162 362 152 V262 H138 Z', '#ecd08f', 1.4)}`;
}

/**
 * Ein Fenster bei (x, y) mit Breite w und Höhe h, durch das man den Ort sieht. round = Bullauge (Bad).
 * Die Landschaft ist das Bühnenbild des Orts, auf den Ausschnitt rechts oben zugeschnitten (das Wahrzeichen).
 */
let ports = 0;
function windowView(place, x, y, w, h, { round = false } = {}) {
  const art = place === 'zuhause' || !SCENES[place] ? aussicht() : SCENES[place]();
  const view = `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="150 14 210 170" preserveAspectRatio="xMidYMid slice" style="overflow:hidden">${art}<g class="hai-window-night"><rect x="0" y="0" width="360" height="260" fill="#17202a" opacity=".55"/><path d="M318 34 A14 14 0 1 0 332 56 A11 11 0 1 1 318 34 Z" fill="#f3ede1" stroke="${INK}" stroke-width="1.4"/>${[
    [200, 40],
    [240, 26],
    [270, 60],
    [180, 80],
  ]
    .map(([sx, sy]) => star(sx, sy, 4, '#f3ede1'))
    .join('')}</g></svg>`;
  if (round) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = w / 2;
    // Eigene id pro Zeichnung: Beim Raumwechsel stehen kurz zwei Räume nebeneinander (Skill „zeichnen“)
    const id = `hai-port-${++ports}`;
    return `<g class="hai-window"><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><g clip-path="url(#${id})">${view}</g><circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${r + 3.5}" fill="none" stroke="#b8c2c6" stroke-width="6"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.6"/>${range(6)
      .map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        return `<circle cx="${(cx + Math.cos(a) * (r + 3.5)).toFixed(1)}" cy="${(cy + Math.sin(a) * (r + 3.5)).toFixed(1)}" r="1.4" fill="#8a9499" stroke="${INK}" stroke-width=".7"/>`;
      })
      .join('')}${ln(`M${cx - r * 0.5} ${cy - r * 0.62} A${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.1} ${cy - r * 0.8}`, '#fff', 2)}</g>`;
  }
  return `<g class="hai-window">${view}${rect(x, y, w, h, 'none', 4.6)}${rect(x, y, w, h, 'none', 3, 0).replace(`stroke="${INK}"`, `stroke="${P.paper}"`)}${rect(x - 3, y - 3, w + 6, h + 6, 'none', 1.6)}${rect(x + 2, y + 2, w - 4, h - 4, 'none', 1.2)}<path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="${P.paper}" stroke-width="4"/><path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="${INK}" stroke-width="1" fill="none"/>${rect(x - 8, y + h + 2, w + 16, 7, P.paper, 1.5)}</g>`;
}

// --- Böden ---

const baseboard = () => `${rect(-2, WALL - 4, 364, 9, P.paper, 1.6)}`;
const planks = (fill, line) =>
  `<rect x="0" y="${WALL + 5}" width="360" height="${260 - WALL}" fill="${fill}"/>${range(4)
    .map((i) => ln(`M0 ${WALL + 18 + i * 16} H360`, line, 1.3))
    .join('')}${range(14)
    .map((i) => ln(`M${(i * 53 + (i % 3) * 19) % 360} ${WALL + 5 + (i % 4) * 16} v${i % 4 === 3 ? 12 : 13}`, line, 1.2))
    .join('')}`;
const checker = (a, b) =>
  range(4)
    .flatMap((r) => range(13).map((c) => `<rect x="${c * 30 - (r % 2) * 15}" y="${WALL + 5 + r * 17}" width="30" height="17" fill="${(r + c) % 2 ? a : b}"/>`))
    .join('') + ln(`M0 ${WALL + 5} H360`, INK, 1.6);
const tiles = (fill, line) =>
  `<rect x="0" y="${WALL + 5}" width="360" height="${260 - WALL}" fill="${fill}"/>${range(3)
    .map((i) => ln(`M0 ${WALL + 24 + i * 22} H360`, line, 1.2))
    .join('')}${range(12)
    .map((i) => ln(`M${i * 32 + 10} ${WALL + 5} V260`, line, 1.2))
    .join('')}`;

// --- Räume ---

function kueche(place) {
  return `${windowView(place, 196, 30, 92, 74)}
<g class="hai-lamp-pendant">${ln('M128 0 V30', INK, 1.4)}${sh('M112 46 C112 36 119 30 128 30 C137 30 144 36 144 46 Z', P.red)}${ln('M117 42 C118 37 122 34 126 33.4', '#e0675a', 1.4)}<path d="M122 46 A6 4 0 0 0 134 46 Z" fill="#f6dc7a" stroke="${INK}" stroke-width="1.2"/></g>
${rect(118, 92, 54, 6, P.wood, 1.4)}${ln('M126 98 L130 106 M164 98 L160 106', INK, 1.3)}
${sh('M124 92 C124 84 128 80 133 80 C138 80 142 84 142 92 Z', '#e8dcc0', 1.3)}${sh('M146 92 V76 H158 V92 Z', '#fbf9f4', 1.3)}${ln('M148 80 H156', '#c0392b', 2)}${sh('M162 92 C160 86 161 80 166 80 C170 80 171 86 169 92 Z', '#86b36f', 1.2)}
${rect(188, 132, 102, 62, P.wood)}${rect(184, 124, 110, 10, '#e4ddd0', 1.6)}${ln('M188 128 H290', '#fbf9f4', 1.4)}
${rect(194, 140, 42, 48, P.woodLight, 1.3)}${rect(242, 140, 42, 48, P.woodLight, 1.3)}<circle cx="230" cy="164" r="2" fill="${INK}"/><circle cx="248" cy="164" r="2" fill="${INK}"/>
${sh('M204 124 V112 C204 108 206 106 210 106 H232 C236 106 238 108 238 112 V124 Z', '#3a6b98')}${ln('M200 112 H204 M238 112 H242', INK, 2)}${ln('M210 110 H220', '#7fa9c4', 1.6)}${ln('M214 102 C212 98 216 96 214 92 M224 102 C222 98 226 96 224 92', '#9aa3a8', 1.3)}
${sh('M252 124 C250 116 256 112 264 112 C272 112 278 116 276 124 Z', '#fbf9f4', 1.4)}<circle cx="258" cy="112" r="5" fill="#d33a2c" stroke="${INK}" stroke-width="1.2"/>${sh('M262 114 C264 106 270 104 274 107 C270 108 266 111 265 116 Z', '#f2c94c', 1.1)}
${rect(296, 58, 58, 138, P.paper, 1.8, 6)}${ln('M296 108 H354', INK, 1.6)}${rect(302, 70, 4, 26, '#b8c2c6', 1.2, 2)}${rect(302, 116, 4, 40, '#b8c2c6', 1.2, 2)}
${ln('M341 64 V100 M341 114 V190', '#e4ddd0', 2.4)}
<g transform="translate(322 80) rotate(-6)">${rect(-9, -8, 18, 16, '#fbf9f4', 1.1)}${ln('M-6 2 C-3 -4 0 4 4 -3', '#3a6b98', 1.3)}<circle cx="0" cy="-8" r="2" fill="#c0392b" stroke="${INK}" stroke-width=".8"/></g>
${heart(324, 132, 1.3, P.red, INK)}<circle cx="314" cy="150" r="3.4" fill="#e8c547" stroke="${INK}" stroke-width="1"/>
${rect(300, 194, 8, 5, INK, 0)}${rect(342, 194, 8, 5, INK, 0)}
${baseboard()}${checker('#e9e2d2', '#fbf9f4')}<rect class="hai-hit" data-tap="essen" x="290" y="56" width="68" height="144" fill="transparent"/><rect class="hai-hit" data-tap="trinken" x="184" y="100" width="110" height="96" fill="transparent"/>`;
}

function bad(place) {
  return `${windowView(place, 214, 26, 66, 66, { round: true })}
<g transform="translate(96 46)">${sh('M-24 0 A24 28 0 1 0 24 0 A24 28 0 1 0 -24 0 Z', '#e8c547', 1.6)}<ellipse cx="0" cy="0" rx="19" ry="23" fill="#e3eef2" stroke="${INK}" stroke-width="1.3"/>${ln('M-10 -12 L-4 -18 M-12 -4 L-2 -14', '#fff', 2)}</g>
${ln('M26 60 H62', INK, 2.6)}${ln('M26 60 H62', '#b8c2c6', 1.2)}${sh('M30 60 H58 V98 C52 102 36 102 30 98 Z', '#e0675a')}${ln('M30 90 H58 M30 94 H58', '#f3ede1', 1.6)}
${sh('M330 8 V36 C330 44 322 48 314 48 H308', 'none', 2.6)}${ln('M330 8 V36 C330 44 322 48 314 48 H308', '#b8c2c6', 1.2)}${sh('M296 44 H312 L310 54 H298 Z', '#b8c2c6', 1.4)}${range(4)
    .map((i) => `<circle class="hai-drop" cx="${299 + i * 3.6}" cy="${62 + (i % 2) * 6}" r="1.2" fill="#7fa9c4"/>`)
    .join('')}
${sh('M188 138 H356 V150 C356 176 340 192 316 192 H228 C204 192 188 176 188 150 Z', '#fbf9f4', 1.8)}${ln('M196 154 C198 172 210 184 228 186', '#e3eef2', 2)}
${sh('M200 196 L204 186 H212 L214 196 Z', P.ochre, 1.3)}${sh('M332 196 L334 186 H342 L346 196 Z', P.ochre, 1.3)}
${rect(184, 132, 176, 8, '#fbf9f4', 1.6, 3)}
${[
  [202, 130, 9],
  [218, 126, 12],
  [238, 128, 10],
  [256, 124, 13],
  [276, 128, 10],
  [296, 126, 12],
  [318, 129, 9],
  [334, 127, 10],
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1.3"/>`)
  .join('')}${range(5)
    .map((i) => `<circle cx="${210 + i * 26}" cy="${124 + (i % 2) * 4}" r="2" fill="#e3eef2"/>`)
    .join('')}
<g class="hai-duck" transform="translate(300 108)">${sh('M-12 6 C-14 -2 -8 -6 0 -4 C2 -12 12 -12 13 -4 C14 0 11 2 8 2 C12 6 8 12 0 12 C-8 12 -12 10 -12 6 Z', P.ochre, 1.4)}${sh('M13 -6 L19 -4 L13 -1 Z', '#e0675a', 1.1)}<circle cx="8" cy="-6" r="1.4" fill="${INK}"/>${ln('M-6 4 C-2 6 2 6 5 3', '#c9a52c', 1.2)}</g>
<rect class="hai-hit" data-tap="putzen" x="186" y="110" width="174" height="90" fill="transparent"/>${baseboard()}${tiles('#eef4f6', '#c3d9e3')}<g transform="translate(150 214)">${sh('M-34 0 C-34 -6 34 -6 34 0 C34 8 -34 8 -34 0 Z', '#7fa9c4', 1.4)}${ln('M-28 0 H28', '#a9cde3', 1.4)}</g>`;
}

function schlaf(place) {
  return `${windowView(place, 214, 28, 88, 66)}
${sh('M204 22 C210 40 210 70 206 96 L218 96 C214 70 214 40 216 22 Z', P.red, 1.4)}${sh('M312 22 C306 40 306 70 310 96 L298 96 C302 70 302 40 300 22 Z', P.red, 1.4)}${ln('M198 22 H318', INK, 2.6)}${ln('M207 30 C209 50 209 74 207 90 M309 30 C307 50 307 74 309 90', '#e0675a', 1.2)}
<g transform="translate(82 40) rotate(-3)">${rect(-26, -20, 52, 40, P.wood, 1.6)}${rect(-21, -15, 42, 30, '#e3eef2', 1.2)}${sh('M-12 6 C-8 -2 4 -4 10 2 C4 8 -6 10 -12 6 Z M10 2 L16 -2 L15 7 Z', '#9ba4a9', 1.1)}<circle cx="-6" cy="2" r="1" fill="${INK}"/>${ln('M-16 12 q4 -3 8 0 t8 0 t8 0 t8 0', '#7fa9c4', 1.2)}</g>
${sh('M180 196 V132 C180 126 184 122 190 122 H300 C306 122 310 126 310 132 V196 Z', P.wood, 1.6)}
${sh('M296 196 V96 C296 88 302 84 310 84 C318 84 324 88 324 96 V196 Z', P.wood, 1.8)}${ln('M302 100 V188 M318 100 V188', P.woodDark, 1.3)}
${sh('M182 150 H316 V176 H182 Z', '#fbf9f4', 1.5)}
${sh('M262 130 C262 120 268 116 280 116 C292 116 298 120 296 130 C296 138 292 142 280 142 C266 142 262 138 262 130 Z', '#fbf9f4', 1.5)}${ln('M268 126 C272 122 280 121 288 122', '#e4ddd0', 1.4)}
${sh('M176 142 C200 136 236 138 262 140 C262 160 264 176 268 186 C240 190 200 190 176 186 C174 172 174 156 176 142 Z', '#3a6b98', 1.6)}${range(5)
    .map((i) => heart(190 + i * 16, 156 + (i % 2) * 14, 1, '#f3ede1'))
    .join('')}${ln('M178 150 C204 145 236 146 260 148', '#5a8fc8', 1.4)}
${sh('M178 186 V198 M266 186 V198', 'none', 1)}${rect(184, 190, 6, 8, P.woodDark, 1.2)}${rect(290, 190, 6, 8, P.woodDark, 1.2)}
${rect(328, 150, 30, 46, P.woodLight, 1.6)}${ln('M328 170 H358', INK, 1.2)}<circle cx="343" cy="160" r="1.6" fill="${INK}"/><circle cx="343" cy="180" r="1.6" fill="${INK}"/>
<g class="hai-lamp">${ln('M343 150 V122', INK, 2)}${sh('M337 150 H349 L347 146 H339 Z', '#b8c2c6', 1.2)}<g class="hai-lamp-off">${sh('M330 122 L334 100 H352 L356 122 Z', '#cfc6b3')}</g><g class="hai-lamp-on">${sh('M330 122 L334 100 H352 L356 122 Z', '#f6dc7a')}${ln('M335 118 L338 104', '#fbf0c0', 1.6)}</g></g>
<rect class="hai-hit" data-tap="licht" x="176" y="84" width="184" height="116" fill="transparent"/>${baseboard()}${planks('#c9a27a', '#a8825a')}<g transform="translate(96 220)">${sh('M-70 0 C-70 -10 70 -10 70 0 C70 12 -70 12 -70 0 Z', P.red, 1.5)}<path d="M-62 0 C-62 -6 62 -6 62 0 C62 7 -62 7 -62 0 Z" fill="none" stroke="#f3ede1" stroke-width="1.6" stroke-dasharray="4 3"/></g>`;
}

function spiel(place) {
  const flags = range(9)
    .map((i) => {
      const x = 8 + i * 22;
      const y = 10 + Math.sin((i / 8) * Math.PI) * 14;
      return sh(`M${x} ${y} L${x + 18} ${y + 1} L${x + 9} ${y + 16} Z`, [P.red, P.ochre, P.blue, '#86b36f'][i % 4], 1.2);
    })
    .join('');
  return `${windowView(place, 160, 40, 84, 64)}
${ln('M0 8 C60 26 140 26 206 6', INK, 1.3)}${flags}
${rect(262, 46, 92, 150, P.woodLight, 1.8)}${rect(268, 52, 80, 138, '#e7d3b4', 1.2)}${ln('M266 94 H350 M266 140 H350', INK, 1.6)}${ln('M266 96 H350 M266 142 H350', '#a8825a', 1.4)}
${rect(272, 66, 8, 28, P.red, 1.2)}${rect(281, 62, 8, 32, P.blue, 1.2)}${rect(290, 70, 7, 24, '#86b36f', 1.2)}${sh('M299 93 L304 64 L312 65 L307 94 Z', P.ochre, 1.2)}
<g transform="translate(330 80)">${sh('M-14 4 H14 L10 12 H-10 Z', P.red, 1.3)}${ln('M0 4 V-14', INK, 1.4)}${sh('M1 -13 L12 0 H1 Z', '#fbf9f4', 1.2)}${sh('M-1 -10 L-9 0 H-1 Z', '#fbf9f4', 1.1)}</g>
${[
  [276, 124, P.red, 'A'],
  [296, 124, P.blue, 'B'],
  [316, 124, '#86b36f', 'C'],
  [286, 106, P.ochre, 'D'],
]
  .map(([x, y, c, l]) => `${rect(x, y, 16, 16, c, 1.3)}<text x="${x + 8}" y="${y + 12.4}" text-anchor="middle" style="font:800 12px var(--font-display, sans-serif)" fill="#fbf9f4">${l}</text>`)
  .join('')}
<g transform="translate(300 166)">${sh('M-16 20 C-18 6 -14 -6 0 -8 C14 -6 18 6 16 20 Z', '#9ba4a9', 1.4)}<circle cx="-6" cy="2" r="1.6" fill="${INK}"/><circle cx="6" cy="2" r="1.6" fill="${INK}"/>${ln('M-4 9 C-2 11 2 11 4 9', P.red, 1.6)}${sh('M-12 -4 L-16 -14 L-6 -8 Z M12 -4 L16 -14 L6 -8 Z', '#9ba4a9', 1.2)}</g>
${sh('M188 196 V156 H254 V196 Z', P.red, 1.6)}${sh('M184 146 H258 V158 H184 Z', '#a92a1f', 1.6)}${ln('M196 170 H246', '#e0675a', 1.4)}${rect(214, 164, 14, 10, P.ochre, 1.2, 2)}
${sh('M196 146 L206 126 L214 146 Z', P.ochre, 1.2)}${ln('M228 146 V128', INK, 1.6)}<circle cx="228" cy="124" r="6" fill="${P.blue}" stroke="${INK}" stroke-width="1.3"/>${sh('M238 146 C236 136 246 132 250 140 L248 146 Z', '#86b36f', 1.2)}
<rect class="hai-hit" data-tap="spiele" x="184" y="46" width="176" height="154" fill="transparent"/>${baseboard()}${planks('#d9b98f', '#b8946a')}
<g transform="translate(220 222)"><circle r="17" fill="#fbf9f4" stroke="${INK}" stroke-width="1.6"/><path d="M0 -17 C-10 -8 -10 8 0 17 C-4 8 -4 -8 0 -17 Z" fill="${P.red}"/><path d="M-17 0 C-8 -6 8 -6 17 0 C8 -2 -8 -2 -17 0 Z" fill="${P.blue}"/><path d="M0 -17 C10 -8 10 8 0 17 C4 8 4 -8 0 -17 Z" fill="${P.ochre}"/><circle r="17" fill="none" stroke="${INK}" stroke-width="1.6"/>${ln('M-11 -8 C-9 -11 -6 -13 -3 -14', '#fff', 1.4)}</g>`;
}

const ROOM_ART = { kueche, bad, schlaf, spiel };

/**
 * Ein Raum als SVG-Gruppe (360 × 260). tapete = id aus dem Laden oder leer (die eigene des Raums),
 * place = Ort, den man durchs Fenster sieht.
 */
export function room(id, { tapete, place = 'zuhause' } = {}) {
  const paper = WALLPAPERS[tapete] ?? WALLPAPERS[id];
  return `<g class="hai-room" data-room="${id}"><g class="hai-wall">${paper()}</g>${ROOM_ART[id](place)}</g>`;
}
