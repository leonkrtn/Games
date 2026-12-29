// Die Plakate der Spiele: jedes Spiel hat ein eigenes, nur aus Schrift, Rot, Schwarz und Weiß. Das Wort spielt
// das Spiel vor („Abgetaucht“ taucht ab, unter „Reihenweise“ wird die Reihe angekreuzt).
//
// Reine Zeichenketten ohne React. Zwei Fassungen pro Spiel:
//   wand   für die Plakatwand in der Lobby, auf 390 px (volle Breite am Handy) oder 195 px (halbe Kachel)
//          gezeichnet. T setzt den kurzen Satz; ohne Satz (geöffnet, quer) liefert T nichts.
//   offen  das geöffnete Plakat, hochkant. Fehlt es, ist es die doppelt so große halbe Kachel (hoch = ihre Höhe
//          ohne den Satz). Klassen pk-… mit --d (Verzögerung) sind der Auftakt beim Öffnen (plakat.css).
// Hintergründe reichen weit über den Rand (bg), denn geöffnet wird das Plakat nicht beschnitten.
// Spiele ohne eigenes Plakat bekommen eins aus ihrem Namen (ersatz), „ein Spiel = eine Datei“ gilt also weiter.
// Neue Plakate: Wörter mit word()/wordH() aus lib/anton.js setzen, nicht stärker als etwa ein Drittel verzerren.

import { word, wordH, ratio } from '../lib/anton.js';

export const R = '#dc1f0f';
export const K = '#0c0c0c';
export const W = '#ffffff';

const FAR = 3000; // so weit laufen Flächen über den Rand
const p = (d, f, ex = '') => `<path d="${d}" fill="${f}" ${ex}/>`;
const r = (x, y, w, h, f, ex = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${ex}/>`;
const bg = (f, y = -FAR, h = 2 * FAR) => r(-FAR, y, 2 * FAR, h, f);
const rot = (a, x, y, s) => `<g transform="rotate(${a} ${x} ${y})">${s}</g>`;
const wort = (t, x, y, w, h, f) => p(word(t, x, y, w, h).d, f);
// Auftakt: cls = pk-Klasse, d = Verzögerung in ms, o = Drehpunkt „x y“
const pk = (cls, d, s, o) => `<g class="pk-${cls}" style="--d:${d}ms${o ? `;transform-origin:${o.replace(' ', 'px ')}px` : ''}">${s}</g>`;
const doppelt = (s) => `<g transform="scale(2)">${s}</g>`;

const lines = (x, y, list, f) =>
  list
    .map((l, i) => `<text x="${x}" y="${y + i * 16}" fill="${f}" font-size="13.5" font-weight="600" letter-spacing="-.1">${l}</text>`)
    .join('');
const stumm = () => '';

// Kartenrücken: Rautengitter, jede Zeichnung mit eigener id
const gitter = (id, s = 9) =>
  `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${s}" height="${s}" fill="${K}"/><path d="M0 0H${s}M0 0V${s}" stroke="${W}" stroke-width="${s * 0.22}"/></pattern>`;
// Spielkarte mit einem Buchstaben; peel = id des Gitters: Die Ecke ist umgeknickt und zeigt den Rücken
const karte = (c, x, y, w, h, peel) => {
  const m = w * 0.12;
  const top = /[ÄÖÜ]/.test(c) ? 0.26 : 0.1; // Platz für die Punkte
  const b = c === 'I' ? w * 0.34 : w - 2 * m;
  let s = r(x, y, w, h, W, `rx="${w * 0.07}"`) + wort(c, x + (w - b) / 2, y + h * top, b, h * (0.9 - top), K);
  if (peel) {
    const a = w * 0.42;
    const X = x + w;
    s +=
      p(`M${X - a} ${y - 1} H${X + 2} V${y + a * 1.15} Z`, R) +
      `<path d="M${X - a} ${y} L${X} ${y + a * 1.15} L${X - a * 0.98} ${y + a * 0.98} Z" fill="url(#${peel})" stroke="${W}" stroke-width="${w * 0.03}" stroke-linejoin="round"/>`;
  }
  return s;
};
// Zeichen über seine sichtbare Oberkante setzen (Anführungszeichen hängen sonst zu tief)
const oben = (c, x, y, w, f) => {
  const g = word(c, x, 0, w, w * ratio(c));
  return `<g transform="translate(0 ${(y - g.letters[0].top).toFixed(1)})">${p(g.d, f)}</g>`;
};
const welle = (y, amp, half, from = -FAR) => {
  const n = Math.ceil((FAR + 900 - from) / (2 * half) / 2);
  return `M${from} ${y}${`q${half} ${-amp} ${2 * half} 0t${2 * half} 0`.repeat(n)}V${FAR}H${from}Z`;
};
const streifen = (id, h, t) => `<pattern id="${id}" width="8" height="${h}" patternUnits="userSpaceOnUse"><rect width="8" height="${t}" fill="${K}"/></pattern>`;
// Buchstabe mittig um x, unverzerrt in der Höhe h
const mitte = (c, x, y, h) => word(c, x - h / ratio(c) / 2, y, h / ratio(c), h).d;

const PLAKATE = {
  // Das Wort steht im Scheinwerfer: Was im Licht ist, wird schwarz, der Rest bleibt rot im Dunkeln
  angesagt: {
    size: [390, 214],
    grund: K,
    start: [R, W],
    wand: (u, T) => {
      const s = (f) => wort('ANGESAGT', 16, 34, 358, 112, f);
      const licht = 'M236 -40 L300 -40 L372 90 A106 96 0 1 1 164 90 Z';
      return `<defs><clipPath id="${u}l"><path d="${licht}"/></clipPath></defs>` + bg(K) + s(R) + p(licht, W) + `<g clip-path="url(#${u}l)">${s(K)}</g>` +
        T(16, 178, ['Stiche ansagen', 'und genau treffen.'], W);
    },
    offen: [470, (u) => {
      const s = (f) => wort('ANGE', 16, 22, 358, 206, f) + wort('SAGT', 16, 246, 358, 206, f);
      const licht = 'M330 -400 L430 -400 L340 320 A152 152 0 1 1 60 205 Z';
      return `<defs><clipPath id="${u}l"><path d="${licht}"/></clipPath></defs>` + bg(K) + pk('up', 0, s(R)) + pk('flash', 420, p(licht, W) + `<g clip-path="url(#${u}l)">${s(K)}</g>`);
    }],
  },

  cabo: {
    size: [390, 226],
    grund: R,
    wand: (u, T) =>
      `<defs>${gitter(u + 'b')}</defs>` +
      bg(R) +
      [...'MERKWÜRDIG'].map((c, i) => {
        const [x, y] = [14 + (i % 5) * 74, i < 5 ? 12 : 107];
        return rot([-2, 1.5, -1, 2, -2, 1.5, -2, 1, -1.5, 4][i], x + 33, y + 44, karte(c, x, y, 66, 88, (i === 3 || i === 7) && u + 'b'));
      }).join('') +
      T(16, 214, ['Verdeckte Karten merken und tauschen.'], W),
    offen: [478, (u) =>
      `<defs>${gitter(u + 'b', 12)}</defs>` +
      bg(R) +
      [['MERK', 0, 86, 124, 14], ['WÜR', 4, 116, 152, 148], ['DIG', 7, 116, 152, 312]]
        .map(([t, n, w, h, y]) => [...t].map((c, i) => {
          const x = 14 + i * (w + (362 - t.length * w) / (t.length - 1));
          return rot([-2, 2, -1, 2, -2, 1, -1.5, 2, -1, 4][n + i], x + w / 2, y + h / 2, pk('drop', (n + i) * 55, karte(c, x, y, w, h, (n + i === 3 || n + i === 7) && u + 'b')));
        }).join('')).join('')],
  },

  'tic-tac-toe': {
    size: [195, 195],
    grund: W,
    hoch: 195,
    wand: (u) =>
      bg(W) +
      [...'DREIERZUG']
        .map((c, i) => {
          const w = c === 'I' ? 13 : 31;
          return pk('pop', 60 + i * 45, wort(c, (i % 3) * 65 + 32.5 - w / 2, Math.floor(i / 3) * 65 + 11, w, 43, i % 3 === 0 ? R : K), `${(i % 3) * 65 + 32} ${Math.floor(i / 3) * 65 + 32}`);
        })
        .join('') +
      `<path d="M65 0V195M130 0V195M0 65H195M0 130H195" stroke="${K}" stroke-width="5"/>` +
      `<path class="pk-draw" style="--d:520ms" pathLength="1" d="M32.5 4V191" stroke="${R}" stroke-width="5"/>`,
  },

  'flip-7': {
    size: [195, 195],
    grund: K,
    start: [R, W],
    wand: () => bg(K) + wort('7', 66, 12, 117, 232, R) + rot(-76, 16, 186, wort('GLATTE', 16, 186, 166, 46, W)),
    offen: [420, () =>
      bg(K) +
      pk('drop', 0, wort('7', 92, 14, 282, 560, R)) +
      rot(-76, 20, 398, pk('left', 380, wort('GLATTE', 20, 398, 350, 92, W)))],
  },

  tabu: {
    size: [390, 214],
    grund: R,
    wand: (u, T) => {
      const a = wordH('SAG ES', 16, 124, 30);
      return bg(R) + wort('SPERRWORT', 16, 14, 358, 96, W) + p(a.d, W) + p(wordH('NICHT', a.x + a.w + 14, 124, 30).d, W) + zensur(6, 131, 172, 17, -1.2) + zensur(150, 131, 112, 17, 1.4) + T(16, 178, ['Erklären, ohne die gesperrten', 'Wörter zu sagen.'], W);
    },
    offen: [452, () =>
      bg(R) + pk('drop', 0, wort('SPERR', 16, 14, 358, 196, W)) + pk('up2', 160, wort('WORT', 16, 230, 358, 206, W)) +
      pk('left', 520, zensur(-30, 304, 450, 58, -5))],
  },

  'schiffe-versenken': {
    size: [390, 248],
    grund: W,
    fuss: R,
    wand: (u, T) => {
      // Das Wort taucht ab: über Wasser schwarz, darunter weiß
      const s = (f) => rot(13, 195, 112, p(word('ABGETAUCHT', 14, 60, 362, 92).d, f));
      const w = welle(116, 7, 7.5);
      return (
        `<defs><clipPath id="${u}w"><path d="${w}"/></clipPath></defs>` +
        bg(W) + s(K) + p(w, R) + `<g clip-path="url(#${u}w)">${s(W)}</g>` +
        T(16, 216, ['Flotte verstecken,', 'Flotte finden.'], W)
      );
    },
    offen: [460, (u) => {
      const s = word('ABGE', 40, 96, 310, 148).d;
      const schiff = (f) => rot(-16, 196, 204, pk('sink', 0, p(s, f), '196 204'));
      const w = welle(214, 12, 13);
      return (
        `<defs><clipPath id="${u}w"><path d="${w}"/></clipPath>${streifen(u + 's', 11, 6)}</defs>` +
        bg(W) + schiff(K) + p(w, R) + `<g clip-path="url(#${u}w)">${schiff(`url(#${u}s)`)}</g>` +
        word('TAUCHT', 16, 318, 358, 104).letters.map((l, i) => `<g transform="translate(0 ${(i * i * 0.9).toFixed(1)})">${pk('bob', 480 + i * 40, p(l.d, W))}</g>`).join('')
      );
    }],
  },

  qwixx: {
    size: [390, 176],
    grund: K,
    start: [R, W],
    // Unter jedem Buchstaben ein Feld der Reihe
    wand: (u, T) =>
      bg(K) + word('REIHENWEISE', 16, 16, 358, 72).letters.map((l) => p(l.d, W)).join('') +
      Array.from({ length: 11 }, (_, i) => feld(16 + i * 32.9, 100, 29, 36, 0.34, i !== 4 && i < 9)).join('') +
      T(16, 162, ['Würfeln, ankreuzen, Reihen schließen.'], W),
    offen: [440, () =>
      bg(K) + pk('drop', 0, wort('REIHEN', 16, 14, 358, 128, W)) + pk('drop', 90, wort('WEISE', 16, 230, 358, 128, W)) +
      Array.from({ length: 6 }, (_, i) => feld(16 + i * 60.8, 156, 54, 56, 0.6, i !== 3, 320 + i * 70)).join('') +
      Array.from({ length: 5 }, (_, i) => feld(16 + i * 73.5, 372, 64, 54, 0.6, i < 3, 740 + i * 70)).join('')],
  },

  kunstkritik: {
    size: [195, 216],
    grund: W,
    hoch: 186,
    wand: (u, T) =>
      bg(W) + pk('swing', 0, `<path d="M97 0 L40 22 M97 0 L155 22" stroke="${K}" stroke-width="2"/>` + r(16, 20, 163, 118, K) + r(27, 31, 141, 96, W) + wort('KUNST', 38, 46, 119, 46, K), '97 0') +
      rot(-8, 97, 142, pk('stamp', 380, wort('KRITIK', 14, 106, 167, 66, R), '97 140')) +
      T(16, 204, ['Malen und verreißen.'], K),
  },

  'guck-mal': {
    size: [195, 216],
    grund: R,
    hoch: 214,
    wand: (u) => {
      const s = word('GUCK', 7, 10, 181, 86).d + word('MAL', 7, 108, 181, 98).d;
      return (
        `<defs><clipPath id="${u}f"><rect x="36" y="38" width="124" height="132" transform="rotate(-7 97 104)"/></clipPath></defs>` +
        bg(R) + p(s, K) +
        pk('flash', 260, `<g clip-path="url(#${u}f)">${bg(W)}${p(s, R)}</g>`) +
        rot(-7, 97, 104, pk('zoom', 0, `<path d="M29 62V31H60M136 31H167V62M167 146V177H136M60 177H29V146" fill="none" stroke="${W}" stroke-width="5"/>`, '97 104'))
      );
    },
  },

  'schere-stein-papier': {
    size: [390, 216],
    grund: K,
    fuss: R,
    // Stein, Papier und mitten durch der Schnitt der Schere
    wand: (u, T) =>
      bg(K) + p(fels(40, 10, 262, 98), W) + wort('FAUST', 40, 20, 262, 80, K) +
      bg(R, 108, FAR) + zerschnitten(u, blatt(136, 118, 240, 92, 20) + wort('RECHT', 152, 130, 200, 68, K), [120, 184], [390, 148], 7) +
      T(16, 150, ['Alle wählen', 'gleichzeitig.'], W),
    offen: [432, (u) =>
      bg(K) + pk('drop', 0, p(fels(44, 16, 300, 194, 1.2), W) + wort('FAUST', 44, 34, 300, 160, K)) +
      bg(R, 210, FAR) + pk('right', 240, zerschnitten(u, blatt(24, 232, 340, 178, 38) + wort('RECHT', 46, 256, 288, 130, K), [0, 350], [390, 284], 13, 620))],
  },

  tutto: {
    size: [390, 196],
    grund: R,
    wand: (u, T) => {
      const H = [46, 60, 78, 98, 120, 146, 172];
      const nat = H.map((h, i) => h / ratio('RESTLOS'[i]));
      const k = (358 - 6 * 5) / nat.reduce((a, b) => a + b, 0);
      let x = 16;
      const s = H.map((h, i) => {
        const l = wort('RESTLOS'[i], x, 180 - h, nat[i] * k, h, i === 6 ? K : W);
        x += nat[i] * k + 5;
        return l;
      }).join('');
      return bg(R) + s + T(16, 28, ['Riskieren oder', 'rechtzeitig aufhören.'], W);
    },
    offen: [440, () =>
      bg(R) +
      word('REST', 16, 10, 358, 200).letters.map((l, i) => pk('up', i * 90, p(l.d, W))).join('') +
      word('LOS', 16, 226, 358, 200).letters.map((l, i) => (i === 1 ? pk('stamp', 560, p(l.d, K), '180 326') : pk('up', 360 + i * 60, p(l.d, W)))).join('')],
  },

  'kennst-du-mich': {
    size: [195, 240],
    grund: W,
    hoch: 196,
    // Das Ich steckt schon in „typisch“
    wand: (u, T) =>
      bg(W) + word('TYPISCH', 16, 16, 163, 60).letters.map((l, i) => pk('left', i * 50, p(l.d, i === 3 || i > 4 ? R : K))).join('') +
      pk('drop', 420, wort('ICH', 16, 86, 163, 98, R)) +
      T(16, 208, ['Fragen über euch,', 'die anderen raten.'], K),
  },

  'auf-die-nuesse': {
    size: [195, 240],
    grund: K,
    start: [R, W],
    hoch: 236,
    wand: () =>
      bg(K) +
      rot(-9, 16, 92, pk('left', 0, wort('NUSS', 14, 32, 128, 68, W))) +
      rot(9, 16, 150, pk('right', 90, wort('RAUSCH', 21, 147, 167, 60, R) + wort('RAUSCH', 14, 140, 167, 60, W))) +
      `<g transform="translate(150 98) rotate(14) scale(.9)">${pk('drop', 330, p('M-27 -4 C-28 20 -12 33 0 40 C12 33 28 20 27 -4Z', W) + p('M-33 -4 C-33 -27 -14 -32 0 -32 C14 -32 33 -27 33 -4 Z', R) + `<path d="M0 -30 C0 -36 3 -40 8 -42" stroke="${R}" stroke-width="6" fill="none"/><path d="M4 -5 L-5 6 L5 14 L-3 24 L1 34" stroke="${K}" stroke-width="4.5" fill="none"/>`)}</g>`,
  },

  krimidoku: {
    size: [390, 164],
    grund: R,
    wand: (u, T) => {
      const c = 390 / 9;
      const cx = c * 5.5;
      return (
        bg(R) + r(c, 14, c, 102, K) + r(c * 7, 14, c, 102, K) +
        `<g stroke="${W}" stroke-width="2">${Array.from({ length: 8 }, (_, i) => `<path d="M${(c * (i + 1)).toFixed(1)} 14V116"/>`).join('')}<path d="M0 14H390M0 116H390"/></g>` +
        [...'KRIMIPLAN'].map((l, i) => (i === 5 ? '' : p(mitte(l, c * i + c / 2, 34, 62), W))).join('') +
        `<path d="M${cx + 22} 90 L${cx + 66} 144" stroke="${K}" stroke-width="16"/><circle cx="${cx}" cy="65" r="30" fill="${W}" stroke="${K}" stroke-width="7"/>${p(mitte('P', cx, 42, 46), R)}` +
        T(16, 146, ['Zusammen einen Fall lösen.'], W)
      );
    },
    offen: [420, () => {
      const c = 112;
      const X = 22;
      const Y = 14;
      const cell = (i) => [X + (i % 3) * c, Y + Math.floor(i / 3) * c];
      const [lx, ly] = [X + 2.5 * c, Y + 2.5 * c + 10];
      return (
        bg(R) + [1, 3, 5].map((i) => r(...cell(i), c, c, K)).join('') +
        `<path d="M${X} ${Y}h336v336h-336zM${X + c} ${Y}v336M${X + 2 * c} ${Y}v336M${X} ${Y + c}h336M${X} ${Y + 2 * c}h336" fill="none" stroke="${W}" stroke-width="4"/>` +
        [...'KRIMIPLA'].map((l, i) => { const [x, y] = cell(i); return pk('pop', i * 50, p(mitte(l, x + c / 2, y + 16, 80), W), `${x + c / 2} ${y + c / 2}`); }).join('') +
        pk('lens', 420, `<path d="M${lx + 44} ${ly + 44} L${lx + 190} ${ly + 190}" stroke="${K}" stroke-width="34"/><circle cx="${lx}" cy="${ly}" r="62" fill="${W}" stroke="${K}" stroke-width="15"/>${p(mitte('N', lx, ly - 42, 84), R)}`)
      );
    }],
  },

  'mensch-aergere-dich-nicht': {
    size: [390, 222],
    grund: K,
    start: [R, W],
    wand: (u, T) =>
      bg(K) + wort('RAUS', 16, 16, 214, 98, W) + rot(8, 150, 190, wort('WURF', 150, 106, 212, 78, W)) +
      rot(38, 300, 96, figur(296, 110, 1.25)) + T(16, 176, ['Würfeln, ziehen,', 'rauswerfen.'], W),
    offen: [506, () =>
      bg(K) + pk('left', 0, wort('RAUS', 16, 14, 358, 190, W)) +
      rot(9, 30, 460, pk('kick', 420, wort('WURF', 30, 300, 316, 158, W), '30 460')) +
      rot(38, 300, 290, pk('right', 330, figur(296, 312, 1.45)))],
  },

  gleichklang: {
    size: [195, 232],
    grund: W,
    hoch: 208,
    wand: (u, T) => {
      let y = 10;
      const H = [4, 9, 18, 44, 50, 18, 9, 4];
      return (
        bg(W) + H.map((h, i) => {
          const s = pk(i < 4 ? 'up2' : 'down2', Math.abs(3.5 - i) * 90, wort(i < 4 ? 'GLEICH' : 'KLANG', 14, y, 167, h, i === 3 || i === 4 ? K : R));
          y += h + (i === 3 ? 6 : 4.5);
          return s;
        }).join('') + T(14, 220, ['Bis alle dasselbe sagen.'], K)
      );
    },
  },

  'sprueche-klopfer': {
    size: [195, 232],
    grund: R,
    hoch: 230,
    wand: () =>
      bg(R) + pk('drop', 200, oben('„', 14, 10, 62, K)) + p(`M${-FAR} 54H${FAR}V186H70L30 222V186H${-FAR}Z`, W) +
      pk('left', 0, wort('SPRUCH', 14, 66, 167, 50, K)) + pk('right', 80, wort('REIF', 14, 124, 167, 52, K)) + pk('up', 280, oben('“', 119, 194, 62, K)),
  },

  'racker-jagd': {
    size: [390, 196],
    grund: K,
    start: [R, W],
    wand: (u, T) => {
      const w = 42 / ratio('JAGD');
      return bg(K) + wort('RACKER', 16, 16, 358, 112, W) + maske(0, 1) + wort('JAGD', 374 - w, 140, w, 42, W) + T(16, 160, ['Den besten Racker', 'auf Instagram finden.'], W);
    },
    offen: [390, () =>
      bg(K) + pk('drop', 0, wort('RACKER', 16, 14, 358, 172, W)) + pk('right', 240, `<g transform="translate(0 -22)">${maske(1, 1.7)}</g>`) + pk('up', 120, wort('JAGD', 16, 206, 358, 168, W))],
  },

  montagsmaler: {
    size: [390, 262],
    grund: W,
    wand: (u, T) => kritzeln(u, 14, 88, 114, 112) + T(16, 248, ['Einer zeichnet, die anderen raten.'], K),
    offen: [330, (u) => kritzeln(u, 8, 116, 136, 178)],
  },

  rueckwaerts: {
    size: [390, 230],
    grund: R,
    wand: (u, T) => {
      const s = word('STRÄWKCÜR', 16, 28, 358, 74).d;
      return bg(R) + p(s, W) + `<g transform="translate(390 96) scale(-1 1)">${p(s, K)}</g>` + T(16, 219, ['Einen Satz rückwärts sprechen.'], W);
    },
    offen: [450, () =>
      bg(R) + pk('left', 0, wort('STRÄW', 16, 30, 358, 126, W)) + pk('left', 80, wort('KCÜR', 16, 192, 358, 134, W)) +
      `<g transform="translate(390 0) scale(-1 1)">${pk('left', 300, wort('STRÄWKCÜR', 16, 362, 358, 76, K))}</g>`],
  },
};

// --- Teile, die in beiden Fassungen vorkommen ---

// Schwarzer Balken über einem Wort, das keiner sagen darf
const zensur = (x, y, w, h, a) => rot(a, x + w / 2, y + h / 2, r(x, y, w, h, K));

// Kästchen mit einem dicken Kreuz, etwas über den Rand gestrichen
function kreuz(x, y, w, h, k, d) {
  const strich = (path, dd) => (d ? pk('cross', dd, p(path, R), `${x + w / 2} ${y + h / 2}`) : p(path, R));
  return (
    r(x, y, w, h, W) +
    strich(`M${x - 3 * k} ${y + 4 * k} L${x + 13 * k} ${y - 8 * k} L${x + w + 6 * k} ${y + h - 4 * k} L${x + w - 13 * k} ${y + h + 9 * k} Z`, d) +
    strich(`M${x + w + 4 * k} ${y} L${x + w - 13 * k} ${y - 11 * k} L${x - 5 * k} ${y + h - 5 * k} L${x + 12 * k} ${y + h + 11 * k} Z`, d + 120)
  );
}
// Feld einer Reihe, mit oder ohne Kreuz; d = Verzögerung des Kreuzes beim Öffnen
const feld = (x, y, w, h, k, an, d = 0) => (an ? kreuz(x, y, w, h, k, d) : r(x, y, w, h, W));
// Zeichnung an der Linie von a nach b zerschnitten, die untere Hälfte ist um v verrutscht
function zerschnitten(u, inhalt, [ax, ay], [bx, by], v, d) {
  const at = (x) => ay + ((by - ay) * (x - ax)) / (bx - ax);
  const [L, Rr] = [-FAR, FAR];
  const unten = `<g transform="translate(${v} ${v * 0.8})"><g clip-path="url(#${u}c)">${inhalt}</g></g>`;
  return (
    `<defs><clipPath id="${u}a"><path d="M${L} ${-FAR}H${Rr}V${at(Rr)}L${L} ${at(L)}Z"/></clipPath><clipPath id="${u}c"><path d="M${L} ${at(L)}L${Rr} ${at(Rr)}V${FAR * 4}H${L}Z"/></clipPath></defs>` +
    `<g clip-path="url(#${u}a)">${inhalt}</g>${d ? pk('slip', d, unten) : unten}`
  );
}
const fels = (x, y, w, h, k = 1) =>
  `M${x - 26 * k} ${y + h} L${x - 18 * k} ${y + h * 0.28} L${x + 8 * k} ${y} H${x + w + 6 * k} L${x + w + 30 * k} ${y + h * 0.39} L${x + w + 22 * k} ${y + h}Z`;
const blatt = (x, y, w, h, e) => p(`M${x} ${y} H${x + w - e} L${x + w} ${y + e} V${y + h} H${x}Z`, W) + p(`M${x + w - e} ${y} V${y + e} H${x + w}Z`, K);
// Spielfigur, x = Mitte, y = Boden
const figur = (x, y, k) => `<circle cx="${x}" cy="${y - 60 * k}" r="${16 * k}" fill="${R}"/>` + p(`M${x} ${y - 54 * k} L${x + 21 * k} ${y} H${x - 21 * k}Z`, R);
// Maske mit zwei Augenlöchern, läuft links und rechts als Band aus dem Bild
const maske = (band, k) => {
  const y = (v) => (73 + (v - 73) * k).toFixed(1);
  const m =
    `M${-FAR} ${y(67)} H-110 C-60 ${y(67)} -40 ${y(56)} 0 ${y(50)} C70 ${y(38)} 140 ${y(44)} 195 ${y(62)} C250 ${y(44)} 320 ${y(38)} 390 ${y(50)} C430 ${y(56)} 450 ${y(67)} 500 ${y(67)} H${FAR} V${y(77)} H500 C450 ${y(77)} 430 ${y(86)} 390 ${y(92)} C330 ${y(108)} 250 ${y(108)} 195 ${y(84)} C140 ${y(108)} 60 ${y(108)} 0 ${y(92)} C-40 ${y(86)} -60 ${y(77)} -110 ${y(77)} H${-FAR}Z` +
    ` M84 ${y(76)} C98 ${y(58)} 128 ${y(56)} 150 ${y(74)} C130 ${y(88)} 102 ${y(90)} 84 ${y(76)}Z M306 ${y(76)} C292 ${y(58)} 262 ${y(56)} 240 ${y(74)} C260 ${y(88)} 288 ${y(90)} 306 ${y(76)}Z`;
  const auge = `<circle cx="121" cy="73" r="${band ? 11 : 8}" fill="${K}"/><circle cx="273" cy="73" r="${band ? 11 : 8}" fill="${K}"/>`;
  return `<g transform="${band ? 'translate(0 49)' : ''}">${p(m, R, 'fill-rule="evenodd"')}${auge}</g>`;
};
// STRICH steht, PROBE ist nur Umriss und wird rot ausgekritzelt
function kritzeln(u, y1, h1, y2, h2) {
  const m = word('PROBE', 16, y2, 358, h2).d;
  const n = 29;
  let z = `M8 ${y2 + h2 + 12}`;
  for (let i = 0; i < n; i++) z += ` L${(24 + i * 12.6).toFixed(1)} ${y2 - 8 - ((i * 7) % 5)} L${(22 + i * 12.6).toFixed(1)} ${y2 + h2 + 8 + ((i * 5) % 7)}`;
  return (
    `<defs><clipPath id="${u}m"><path d="${m}"/></clipPath></defs>` +
    bg(W) + pk('left', 0, wort('STRICH', 16, y1, 358, h1, K)) +
    `<g clip-path="url(#${u}m)"><path class="pk-scribble" pathLength="1" d="${z}" fill="none" stroke="${R}" stroke-width="8" stroke-linejoin="round"/></g>` +
    p(m, 'none', `stroke="${R}" stroke-width="2.5" stroke-linejoin="round"`)
  );
}


// Gewinnbaum: wachsende Zahlen, weil jedes Spiel einen Punkt mehr gibt. Mit wortmarke (Farbe) das ganze Plakat.
export function baumSvg(farbe = W, letzte = R, wortmarke = false) {
  // „1 2 3 4 5“: Jede Zahl ist so groß wie das, was sie bringt
  const hoehen = [44, 66, 92, 122, 158];
  const breit = hoehen.map((h, i) => wordH(String(i + 1), 0, 0, h).w);
  const summe = breit.reduce((n, w) => n + w, 0) + 4 * 9;
  const y = wortmarke ? 296 : 158;
  let x = wortmarke ? (390 - summe) / 2 + 2 : 0;
  const zahlen = hoehen.map((h, i) => {
    const d = wordH(String(i + 1), x, y - h, h).d;
    x += breit[i] + 9;
    return pk('up', (wortmarke ? 240 : 0) + i * 80, p(d, i === 4 ? letzte : farbe));
  });
  if (!wortmarke) return `<svg viewBox="0 0 ${summe.toFixed(1)} 158" aria-hidden="true" focusable="false">${zahlen.join('')}</svg>`;
  return `<svg viewBox="0 0 390 304" aria-hidden="true" focusable="false">${pk('drop', 0, wort('GEWINNBAUM', 16, 4, 358, 112, wortmarke))}${zahlen.join('')}</svg>`;
}

// --- Ersatzplakat aus dem Namen ---

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function ersatz(id, name) {
  const [grund, farbe, akzent] = [[R, W, K], [K, W, R], [W, K, R]][hash(id) % 3];
  // Zeilen: ein Wort pro Zeile, sehr kurze Wörter zusammen mit dem nächsten
  const zeilen = [];
  for (const w of name.toLocaleUpperCase('de').split(/\s+/).filter(Boolean)) {
    const last = zeilen.at(-1);
    if (last && (last.length <= 3 || zeilen.length >= 4)) zeilen[zeilen.length - 1] = `${last} ${w}`;
    else zeilen.push(w);
  }
  const bau = (max) => {
    let y = 0;
    const s = zeilen
      .map((z, i) => {
        const dots = /[ÄÖÜ]/.test(z);
        const h = Math.min(max, 358 * ratio(z));
        y += dots ? h * 0.28 + 6 : 14;
        const g = wordH(z, 16, y, h);
        y += h;
        return pk('left', i * 90, p(g.d, i === zeilen.length - 1 && zeilen.length > 1 ? akzent : farbe));
      })
      .join('');
    return [y + 16, bg(grund) + s];
  };
  const [h, wand] = bau(120);
  return { size: [390, h], grund, start: grund === K ? [R, W] : undefined, wand: () => wand, offen: [bau(210)[0], () => bau(210)[1]] };
}

/** Platz an der Wand: Plakate in der Reihenfolge oben (Farben wechseln sich ab), Neues ohne eigenes Plakat zuerst. */
export const platz = (id) => Object.keys(PLAKATE).indexOf(id);

const cache = new Map();
/** Plakat eines Spiels: { size, grund, fuss, start, wand, offen } */
function plakat(id, name) {
  const key = PLAKATE[id] ? id : `${id}:${name}`;
  if (!cache.has(key)) {
    const q = PLAKATE[id] ?? ersatz(id, name);
    cache.set(key, {
      ...q,
      half: q.size[0] === 195,
      ratio: q.size[0] / q.size[1],
      // Hintergrund und Schrift unter dem Bild, Startleiste (Grund, Schrift)
      grund: q.grund,
      fuss: q.fuss ?? q.grund,
      start: q.start ?? [K, W],
    });
  }
  return cache.get(key);
}
export { plakat };

let nr = 0;
/**
 * Das Plakat als SVG-Text. art: 'wand' (mit dem kurzen Satz), 'quer' (dasselbe ohne Satz) oder 'hoch' (geöffnet).
 * Jeder Aufruf bekommt eigene ids: Dasselbe Plakat kann zweimal auf der Seite stehen. Ergebnis deshalb merken.
 */
export function plakatSvg(id, name, art = 'wand') {
  const q = plakat(id, name);
  const u = `pk${++nr}`;
  let [w, h] = q.size;
  let inner;
  if (art === 'hoch') {
    w = 390;
    if (q.offen) [h, inner] = [q.offen[0], q.offen[1](u)];
    else [h, inner] = [2 * (q.hoch ?? h), doppelt(q.wand(u, stumm))];
  } else inner = q.wand(u, art === 'wand' ? lines : stumm);
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${inner}</svg>`;
}

/** Fläche ohne Satz im Verhältnis zur Breite: welche Fassung füllt einen Kasten besser? */
export function besteFassung(id, name, w, h) {
  const q = plakat(id, name);
  const cover = (a, b) => Math.min(w / a, h / b) ** 2 * a * b;
  const H = q.offen ? q.offen[0] : 2 * (q.hoch ?? q.size[1]);
  return cover(...q.size) > cover(390, H) * 1.05 ? 'quer' : 'hoch';
}

/**
 * Reihenfolge und Reihen der Wand. Halbe Kacheln stehen immer zu zweit. Schmale Wände: volle Kacheln allein,
 * halbe paarweise. Breite: Blocksatz, die Umbrüche so gewählt, dass die Reihen möglichst gleich hoch sind.
 * immer: auch auf schmalen Wänden Blocksatz (kleine Plakate zum Auswählen).
 * → [[{ id, name, ratio, … }]]
 */
export function reihen(spiele, breite, ziel = 240, immer = false) {
  const units = [];
  const halbe = spiele.filter((s) => plakat(s.id, s.name).half);
  const done = new Set();
  for (const s of spiele) {
    if (done.has(s.id)) continue;
    const pair = plakat(s.id, s.name).half ? [s, halbe.find((o) => o.id !== s.id && !done.has(o.id))].filter(Boolean) : [s];
    pair.forEach((q) => done.add(q.id));
    units.push(pair);
  }
  if (breite < 600 && !immer) return units;
  const list = units.flat();
  const ar = list.map((s) => plakat(s.id, s.name).ratio);
  const best = [0];
  const from = [];
  for (let j = 1; j <= list.length; j++) {
    best[j] = Infinity;
    for (let i = j - 1, sum = 0; i >= 0; i--) {
      sum += ar[i];
      const c = best[i] + (Math.log(breite / sum / ziel) * 10) ** 2;
      if (c < best[j]) [best[j], from[j]] = [c, i];
    }
  }
  const rows = [];
  for (let j = list.length; j > 0; j = from[j]) rows.unshift(list.slice(from[j], j));
  return rows;
}
