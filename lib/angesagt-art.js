// Karten von „Angesagt“: vier Nummern eines Varietés (Trapez, Messer, Trommel, Hantel) und vier Sonderkarten.
// Flach, jede Nummer in ihrer eigenen Farbe (vom Nutzer gewünscht): Trapez Rot, Messer Blau, Trommel Gelb, Hantel
// Schwarz. Die vier unterscheiden sich auch in der Helligkeit und bei Rot-Grün-Schwäche.
// Sonderkarten: Vorhangstreifen, davor im Lichtkreis die Figur. Reine Zeichenketten, keine ids (steht oft auf der Seite).

import { wordH } from './anton.js';

const R = '#dc1f0f';
const K = '#0c0c0c';
const W = '#ffffff';
const B = '#1457b8';
const G = '#ffc814';

const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, c, w, cap = 'butt') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const turn = (a, s) => `<g transform="rotate(${a} 50 50)">${s}</g>`;

// Große Zeichnung im Feld 100 × 100: a = Figur, b = Grund (für Aussparungen), z = zweite Farbe
const FIGUR = {
  // Artist im Schwung am Trapez: Seile laufen oben zusammen, der Körper fliegt nach rechts oben aus
  a: (a, b, z) =>
    l('M8 -2 L20 38 M46 -6 L52 29', a, 2.4) +
    l('M13 41 L60 27', a, 5) +
    l('M24 38 L38 58 M48 31 L42 58', a, 6.4, 'round') +
    c(35, 49, 7.6, a) +
    p('M33 58 L47 54 C57 63 64 68 74 68 L73 81 C57 82 43 74 33 58 Z', a) +
    p('M52 62 C58 67 65 69 74 68 L73 81 C64 82 55 79 47 74 Z', z) +
    l('M72 72 L94 60 M72 77 L97 73', a, 7, 'round') +
    l('M94 60 L100 55 M97 73 L104 70', a, 4, 'round'),
  // Zwei Wurfmesser über Kreuz, die Griffe unten
  b: (a, b, z) => {
    const messer = p('M43 60 V16 C43 8 48 2 57 -3 V60 Z', a) + l('M50 14 V52', b, 2.4) + p('M37 60 H63 V67 H37 Z', z) + p('M43 67 H57 V97 C57 101 43 101 43 97 Z', a) + c(50, 76, 2.4, b) + c(50, 88, 2.4, b);
    return turn(-36, messer) + turn(36, l('M43 60 V16 C43 8 48 2 57 -3 V67 H57 V97 C57 101 43 101 43 97 V60 Z', b, 7) + messer);
  },
  // Marschtrommel mit Schnüren, darauf zwei Schlägel mitten im Wirbel
  c: (a, b, z) =>
    l('M4 14 L44 36', a, 5, 'round') + l('M96 4 L60 34', a, 5, 'round') + c(46, 37, 5.6, a) + c(58, 35, 5.6, a) +
    p('M10 47 H90 V92 H10 Z', z) + l('M14 57 L26 84 L38 57 L50 84 L62 57 L74 84 L86 57', W, 3.4) +
    p('M6 43 H94 V54 H6 Z M6 86 H94 V97 H6 Z', a),
  // Kraftmensch stemmt die Kugelhantel
  d: (a, b, z) =>
    l('M8 14 H92', z, 4.6) + c(10, 14, 14, z) + c(90, 14, 14, z) +
    l('M36 50 L27 34 L35 16 M64 50 L73 34 L65 16', a, 9.5, 'round') + c(50, 31, 9.4, a) +
    p('M43 38 H57 L68 43 L62 66 V74 H38 V66 L32 43 Z', a) + p('M38 69 H62 V75 H38 Z', b) + p('M38 75 H62 L70 100 H56 L50 84 L44 100 H30 Z', a) +
    l('M42 34.5 H58', b, 2.6, 'round'),
  // Hauptnummer: Sängerin im langen Kleid, Arme hochgerissen
  H: () =>
    l('M44 40 L28 24 L20 6 M56 40 L72 24 L80 6', K, 6, 'round') + c(50, 21, 8.6, K) + p('M44 13 C46 4 58 4 60 12 C55 10 49 10 44 13 Z', R) +
    p('M42 34 H58 L56 52 C60 66 70 82 80 97 H20 C30 82 40 66 44 52 Z', R) + p('M50 60 L60 97 H40 Z', K),
  // Lampenfieber: Scheinwerfer, dem der Schweiß läuft
  L: () =>
    turn(20, l('M50 -8 V12', K, 7) + l('M22 44 V11 H78 V44', K, 6) + p('M32 21 H68 L78 64 H22 Z', K) + p('M14 67 H86 V79 H14 Z', R) + l('M38 34 H62 M36 46 H64', W, 4)) +
    p('M90 48 c9 12 9 19 0 19 s-9 -7 0 -19 Z M74 88 c8 10 8 17 0 17 s-8 -7 0 -17 Z M99 72 c7 9 7 15 0 15 s-7 -6 0 -15 Z', R) +
    l('M2 14 L12 20 M-6 32 H6 M0 50 L9 46', K, 5),
  // Zugabe: eine Rose, die auf die Bühne fliegt
  Z: () =>
    turn(28, l('M50 44 V104', K, 5.4) + p('M50 80 C34 80 28 70 27 60 C40 60 50 68 50 80 Z M50 92 C64 92 71 83 73 72 C60 72 50 80 50 92 Z', K) +
      p('M50 50 C30 50 24 34 28 12 C34 18 38 18 42 8 L50 16 L58 8 C62 18 66 18 72 12 C76 34 70 50 50 50 Z', R) + l('M36 27 C40 38 60 38 64 27 M44 22 C47 28 53 28 56 22', W, 3.4, 'round')),
  // Souffleur: Lippen, die etwas zuflüstern
  S: () =>
    p('M4 52 C16 38 24 30 33 32 C37 33 39 36 42 36 C46 36 48 32 52 33 C60 35 66 44 74 54 C62 74 50 80 38 79 C24 78 14 66 4 52 Z', R) +
    p('M14 53 C28 48 50 48 65 54 C52 62 28 62 14 53 Z', K) + p('M28 50.6 H50 V55 C44 57 34 57 28 55 Z', W) +
    l('M74 36 L86 26 M80 50 L97 46 M80 63 L94 70', K, 5, 'round'),
};

// Kleines Zeichen der Farbe im Feld 20 × 20, erkennbar ab 12 px
const ZEICHEN = {
  a: (a) => l('M10 1 L3 16 M10 1 L17 16', a, 2.4) + l('M0 17 H20', a, 4),
  b: (a, b) => `<g transform="rotate(45 10 10)">${p('M7.4 12 V3 L10 -2 L12.6 3 V12 Z M4.6 12 H15.4 V14.6 H4.6 Z M8 14.6 H12 V22 H8 Z', a)}</g>`,
  c: (a) => l('M1 0 L9 6 M19 0 L11 6', a, 2.6) + p('M1 7.4 H19 V10.6 H1 Z M2.4 12 H17.6 V20 H2.4 Z', a),
  d: (a) => c(3.6, 10, 5, a) + c(16.4, 10, 5, a) + l('M3 10 H17', a, 3.4),
};
const GRUND = { a: [R, W, K], b: [B, W, K], c: [G, K, R], d: [K, W, G] }; // Grund, Figur, zweite Farbe

export const FARBEN = { a: 'Trapez', b: 'Messer', c: 'Trommel', d: 'Hantel' };
export const SONDER = { H: 'Hauptnummer', L: 'Lampenfieber', Z: 'Zugabe', S: 'Souffleur' };

const stern = (x, y, r, f) =>
  p(`M${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.44 : r;
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
  }).join('L')}Z`, f);
const text = (t, x, y, h, f) => p(wordH(t, x, y, h).d, f); // als Umriss, y = Oberkante

/** Karte als SVG im Feld 60 × 90. id: „a7“ (Farbe und Wert) oder „H1“ (Sonderkarte) */
export function karte(id) {
  const k = id[0];
  let s;
  if (SONDER[k]) {
    s = p('M0 0H60V90H0Z', R) + p('M10 0H20V90H10Z M30 0H40V90H30Z M50 0H60V90H50Z', K) + c(32, 60, 25, W) +
      `<g transform="translate(14.5 42.5) scale(.35)">${FIGUR[k]()}</g>` +
      p('M0 0H34V30H0Z', W) +
      (k === 'H' ? stern(17, 16, 12, R) : k === 'L' ? text('0', 11, 5, 20, R)
        : k === 'Z' ? l('M5 12 L12 19 M12 12 L5 19', R, 3) + text('2', 16, 5, 20, R)
          : l('M9 8 V16 M5 12 H13 M5 21 H13', R, 3) + text('1', 18, 5, 20, R));
  } else {
    const [g, a, z] = GRUND[k];
    const v = id.slice(1);
    s = p('M0 0H60V90H0Z', g) + text(v, 5, 6, 23, a) + `<g transform="translate(6 35) scale(.7)">${ZEICHEN[k](a, g)}</g>` +
      `<g transform="translate(${k === 'a' ? 16 : 18} ${k === 'a' ? 45 : 47}) scale(${k === 'a' ? 0.4 : 0.38})">${FIGUR[k](a, g, z)}</g>`;
  }
  return `<svg viewBox="0 0 60 90" aria-hidden="true" focusable="false">${s}</svg>`;
}

/** Nur das Zeichen, auf seiner Farbe */
export const zeichen = (k) => `<svg viewBox="-4 -4 28 28" aria-hidden="true" focusable="false">${p('M-4 -4H24V24H-4Z', GRUND[k][0])}${ZEICHEN[k](GRUND[k][1], GRUND[k][0])}</svg>`;

/** Name einer Karte: „Trapez sieben“ braucht Zahlwörter und steht im Spiel, hier nur Farbe oder Sonderkarte */
export const kartenArt = (id) => FARBEN[id[0]] ?? SONDER[id[0]];
