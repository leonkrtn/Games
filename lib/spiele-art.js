// Zeichnungen für „Guck mal“, „Sprücheklopfer“ und „Sträwkcür“ im Plakatstil: flache Formen in Rot, Schwarz, Weiß,
// ohne Kontur, gedacht für eine rote Bühne (Rot in der Zeichnung wirkt dort wie ausgeschnitten).
// Reines Modul. Teile, die sich bewegen, sind eigene Gruppen mit Klasse (Lid, Blende, Foto, Spulen).

import { word } from './anton.js';

const K = '#0c0c0c';
const R = '#dc1f0f';
const W = '#ffffff';
const svg = (cls, w, h, body) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
const ring = (n, cx, cy, fn) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return fn((r, off = 0) => `${(cx + Math.cos(a + off) * r).toFixed(1)} ${(cy + Math.sin(a + off) * r).toFixed(1)}`, i);
  }).join('');
const star = (n, cx, cy, out, inn) => `M${Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 ? inn : out;
  return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
}).join(' L')} Z`;

// Kamera, deren Objektiv ein Auge ist. Bewegt sich: .ka-iris (schaut umher), .ka-lid (blinzelt), .ka-knob (Auslöser)
export const EYE_CAMERA = svg('ka', 140, 112, `
  <g class="ka-knob"><rect x="16" y="9" width="24" height="12" fill="${W}"/></g>
  <path d="M46 20 L54 3 H86 L94 20 Z" fill="${K}"/>
  <rect x="2" y="18" width="136" height="92" fill="${K}"/>
  <rect x="104" y="26" width="26" height="13" fill="${W}"/><path d="M109 26 h5 v13 h-5 Z M119 26 h5 v13 h-5 Z" fill="${K}"/>
  <rect x="10" y="26" width="13" height="13" fill="${R}"/>
  <circle cx="70" cy="64" r="41" fill="${W}"/>
  ${ring(40, 70, 64, (q) => `<path d="M${q(37.5)} L${q(41)}" stroke="${K}" stroke-width="2"/>`)}
  <circle cx="70" cy="64" r="34" fill="${K}"/>
  <path d="M39 64 Q54 41 70 41 Q86 41 101 64 Q86 87 70 87 Q54 87 39 64 Z" fill="${W}"/>
  <g class="ka-iris">
    <circle cx="70" cy="64" r="19" fill="${R}"/>
    ${ring(18, 70, 64, (q) => `<path d="M${q(12)} L${q(16.5)}" stroke="${K}" stroke-width="1.6"/>`)}
    <circle cx="70" cy="64" r="9.5" fill="${K}"/><path d="M59 56 h8 v8 h-8 Z" fill="${W}"/>
  </g>
  <path class="ka-lid" d="M39 52 A34 34 0 0 1 101 52 Q86 40 70 40 Q54 40 39 52 Z" fill="${K}"/>`);

// Sofortbildkamera; das Foto (.so-foto) schiebt sich unten heraus
export const INSTANT_CAMERA = svg('so', 140, 140, `
  <g class="so-foto">
    <rect x="37" y="80" width="66" height="58" fill="${W}"/>
    <rect x="43" y="82" width="54" height="42" fill="${K}"/>
    <circle cx="82" cy="99" r="8" fill="${R}"/>
    <path d="M43 124 V116 L59 101 L71 113 L78 107 L97 121 V124 Z" fill="${W}"/>
  </g>
  <path d="M22 36 L32 6 H108 L118 36 Z" fill="${K}"/>
  <rect x="42" y="13" width="28" height="15" fill="${W}"/><path d="M47 13 h4 v15 h-4 Z M56 13 h4 v15 h-4 Z M65 13 h2 v15 h-2 Z" fill="${K}"/>
  <rect x="82" y="13" width="18" height="15" fill="${W}"/><rect x="86" y="17" width="10" height="7" fill="${K}"/>
  <path d="M14 34 H126 L132 92 H8 Z" fill="${K}"/>
  <path d="M59 34 h22 V92 h-22 Z" fill="${R}"/>
  <circle cx="70" cy="60" r="24" fill="${W}"/><circle cx="70" cy="60" r="17.5" fill="${K}"/><circle cx="70" cy="60" r="9" fill="${R}"/>
  <path d="M61 51 h7 v7 h-7 Z" fill="${W}"/>
  <g class="so-knob"><rect x="22" y="48" width="18" height="18" fill="${W}"/></g>
  <rect x="103" y="50" width="14" height="14" fill="${W}"/><rect x="107" y="54" width="6" height="6" fill="${K}"/>
  <rect x="28" y="81" width="84" height="5" fill="${W}"/>`);

// Kassette: die Spulen (.kt-reel) drehen sich beim Abspielen. Die Aufschrift steht in Spiegelschrift.
const reel = (x, cls) => `<g class="kt-reel ${cls}">
    <circle cx="${x}" cy="52" r="13" fill="${W}"/>
    ${ring(6, x, 52, (q) => `<path d="M${q(13)} L${q(7)}" stroke="${K}" stroke-width="4.4"/>`)}
  </g>`;
export const CASSETTE = svg('kt', 160, 104, `
  <rect x="2" y="2" width="156" height="100" fill="${K}"/>
  <rect x="12" y="10" width="136" height="68" fill="${W}"/>
  <path transform="translate(160 0) scale(-1 1)" d="${word('RÜCKWÄRTS', 18, 16, 124, 15).d}" fill="${K}"/>
  <path d="M12 71 H148 V78 H12 Z" fill="${R}"/>
  <rect x="24" y="35" width="112" height="33" fill="${K}"/>
  <path d="M66 39 H80 Q87 52 80 64 H66 Z" fill="${R}"/><path d="M94 39 H91 Q87 52 91 64 H94 Z" fill="${R}"/>
  <path d="M65 38 H95 V65 H65 Z" fill="none" stroke="${W}" stroke-width="2"/>
  ${reel(44, 'is-left')}${reel(116, 'is-right')}
  <path d="M34 102 L41 84 H119 L126 102 Z" fill="${W}"/>
  <path d="M51 90 h8 v7 h-8 Z M101 90 h8 v7 h-8 Z M72 91 h16 v6 h-16 Z" fill="${K}"/>
  <path d="M8 88 h9 v3 h-9 Z M143 88 h9 v3 h-9 Z" fill="${W}"/>`);

// Zackenstern für das beste Bild oder den besten Spruch
export const ROSETTE = svg('sp-rosette', 48, 48, `
  <path d="${star(14, 24, 24, 23.5, 17.5)}" fill="${R}" stroke="${W}" stroke-width="2.4" paint-order="stroke"/>
  <path d="${star(5, 24, 25, 12.5, 5.2)}" fill="${W}"/>`);

// Sucher mit Kopf: So steht eine Person da, solange ihr Bild noch fehlt. Drei Frisuren und Mienen.
// Volle Fläche in der Farbe der Person, Kopf weiß; Haare in Schwarz (bei der schwarzen Person ein Ausschnitt).
const HAIR = [
  'M23 38 C19 20 29 12 42 13 C55 13 61 22 57 38 C55 31 51 27 45 27 C37 29 28 28 23 38 Z',
  'M21 44 C16 22 27 12 40 12 C53 12 64 22 59 44 C62 53 58 59 53 61 C56 47 55 35 49 29 C41 34 33 33 29 30 C25 38 25 48 27 61 C21 59 18 53 21 44 Z',
  'M23 37 L19 23 L28 26 L29 14 L38 20 L45 10 L49 20 L60 17 L57 37 C53 30 47 27 40 27 C33 27 27 30 23 37 Z',
];
const FACE = [
  // skeptisch: eine Braue hoch, schiefer Mund
  '<path d="M27 36 L37 38 M43 33 L53 34" stroke-width="3.4"/><path d="M30 41 h5 v4 h-5 Z M46 40 h5 v4 h-5 Z" fill="#0c0c0c" stroke="none"/><path d="M33 56 L48 52.5" stroke-width="3.4"/>',
  // erschrocken: runde Augen, offener Mund
  '<circle cx="33" cy="42" r="5" fill="#0c0c0c" stroke="none"/><circle cx="47.5" cy="42" r="5" fill="#0c0c0c" stroke="none"/><circle cx="33" cy="42" r="1.8" fill="#fff" stroke="none"/><circle cx="47.5" cy="42" r="1.8" fill="#fff" stroke="none"/><ellipse cx="40" cy="56.5" rx="4.6" ry="6" fill="#0c0c0c" stroke="none"/>',
  // grinst: zugekniffene Augen, breiter Mund
  '<path d="M28 43 L33 39 L37 43 M43.5 43 L48 39 L52.5 43" stroke-width="3"/><path d="M29 49 H51 Q49 61 40 61 Q31 61 29 49 Z" fill="#0c0c0c" stroke="none"/><path d="M32 51 H48 V54 H32 Z" fill="#fff" stroke="none"/>',
];
export const viewfinder = (k = 0) => svg('su', 80, 100, `
  <rect width="80" height="100" style="fill:var(--c)"/>
  <g class="su-kopf">
    <path d="M8 100 C9 82 20 76 33 74 V62 H47 V74 C60 76 71 82 72 100 Z" fill="${W}"/>
    <path d="M23.5 38 C23.5 24 31 19 40 19 C49 19 56.5 24 56.5 38 C57 55 49 67 40 67 C31 67 23 55 23.5 38 Z" fill="${W}"/>
    <path d="M24 42 C18 39 17 51 24.5 52 M56 42 C62 39 63 51 55.5 52" fill="${W}"/>
    <path d="M34 68 Q40 71 46 68 V73 Q40 77 34 73 Z" fill="${K}"/>
    <g fill="none" stroke="${K}">${FACE[k % FACE.length]}</g>
    <path d="${HAIR[k % HAIR.length]}" fill="${K}"/>
  </g>
  <path d="M5 21 V6 H20 M60 6 H75 V21 M75 79 V94 H60 M20 94 H5 V79" fill="none" stroke="${W}" stroke-width="4"/>`);
