// Zeichnungen für die Minispiele des Hais (Skill „zeichnen“): Meerestiere für Muschelpaare und Korallenkonzert,
// Krempel und Goldfisch für den Futterregen, Quallen und Blasen für den Blubberturm, Schatztruhe und Sand fürs
// Schatztauchen. Reine SVG-Zeichenketten (viewBox 0 0 40 40, Licht oben links), wie components/hai-art.js.

const INK = '#141414';
const sh = (d, fill, w = 1.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const ln = (d, color, w = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/>`;
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Farben der Tiere (gedämpft wie auf Karton gedruckt); dieselben färben die Felder im Korallenkonzert
export const SEA_COLORS = {
  krabbe: '#d0553f',
  seestern: '#e0a13a',
  qualle: '#e9a7a0',
  fisch: '#3a6b98',
  schildkroete: '#4f8a4a',
  muschel: '#f2c9a8',
  seepferdchen: '#d88a3c',
  krake: '#a2493b',
};

export const SEA = {
  krabbe: `${ln('M10 20 L4 15 M10 24 L3 24 M11 28 L5 33 M30 20 L36 15 M30 24 L37 24 M29 28 L35 33', INK, 2.2)}${ln('M10 20 L4 15 M10 24 L3 24 M11 28 L5 33 M30 20 L36 15 M30 24 L37 24 M29 28 L35 33', '#d0553f', 1.1)}
${sh('M12 15 C8 12 7 6 11 4 C11 8 14 9 16 8 C16 11 15 14 12 15 Z', '#d0553f', 1.4)}${sh('M28 15 C32 12 33 6 29 4 C29 8 26 9 24 8 C24 11 25 14 28 15 Z', '#d0553f', 1.4)}
${sh('M8 25 C8 17 13 14 20 14 C27 14 32 17 32 25 C32 31 27 34 20 34 C13 34 8 31 8 25 Z', '#d0553f')}<path d="M31.6 22.6 C32.6 30 27 34 20 34 C15 34 11.6 32.4 10 29.6 C14 31.4 24 32 31.6 22.6 Z" fill="#a8402f"/>
${ln('M12 20 C14 17 17 16 20 16', '#e88a74', 1.4)}${ln('M16 18 V12 M24 18 V12', INK, 1.4)}${eye(16, 11, 2)}${eye(24, 11, 2)}${ln('M16 26 C18 28 22 28 24 26', INK, 1.4)}`,
  seestern: (() => {
    const pts = range(10)
      .map((i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 7.4 : 17;
        return `${(20 + Math.cos(a) * r).toFixed(1)} ${(21 + Math.sin(a) * r).toFixed(1)}`;
      })
      .join(' L');
    return `<path d="M${pts} Z" fill="#e0a13a" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>${range(5)
      .map((i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return range(3)
          .map((k) => `<circle cx="${(20 + Math.cos(a) * (6 + k * 3.4)).toFixed(1)}" cy="${(21 + Math.sin(a) * (6 + k * 3.4)).toFixed(1)}" r="${(1.1 - k * 0.2).toFixed(1)}" fill="#f6d48a"/>`)
          .join('');
      })
      .join('')}${eye(17, 19, 1.6)}${eye(23, 19, 1.6)}${ln('M17.6 23.6 C19 25 21 25 22.4 23.6', INK, 1.3)}`;
  })(),
  qualle: `${range(5)
    .map((i) => ln(`M${11 + i * 4.5} 23 C${9 + i * 4.5} 28 ${13 + i * 4.5} 31 ${11 + i * 4.5} 37`, '#c97a74', 1.8))
    .join('')}${sh('M6 23 C6 12 12 5 20 5 C28 5 34 12 34 23 C30 25 28 22 26 24 C24 26 22 23 20 25 C18 23 16 26 14 24 C12 22 10 25 6 23 Z', '#e9a7a0')}${ln('M11 15 C12 11 15 8.6 18 8', '#f6d4cf', 1.8)}${eye(16, 17, 1.6)}${eye(24, 17, 1.6)}<ellipse cx="13" cy="20" rx="1.8" ry="1" fill="#d27b72"/><ellipse cx="27" cy="20" rx="1.8" ry="1" fill="#d27b72"/>`,
  fisch: `${sh('M30 20 L38 12 C39 17 39 23 38 28 Z', '#3a6b98', 1.5)}${sh('M4 20 C7 11 15 7 23 9 C28 11 31 15 32 20 C31 25 28 29 23 31 C15 33 7 29 4 20 Z', '#3a6b98')}${sh('M16 9 C18 4 24 4 26 10 Z', '#2c5478', 1.3)}<path d="M8 23 C12 29 20 31 26 28 C22 27 14 27 8 23 Z" fill="#5a8fc8"/>${ln('M18 12 C17 16 17 24 18 28 M23 11 C22 16 22 24 23 29', '#5a8fc8', 1.3)}${eye(10, 18, 2)}${ln('M5 22 C6.4 23 8 23 9 22', INK, 1.2)}`,
  schildkroete: `${sh('M30 24 C34 22 38 23 38 27 C38 30 34 31 31 29 Z', '#86b36f', 1.4)}${eye(34.6, 25.6, 1.3)}${sh('M9 30 L6 35 L12 34 Z M27 30 L30 35 L24 34 Z', '#86b36f', 1.3)}${sh('M3 27 L8 26 L7 30 Z', '#86b36f', 1.2)}
${sh('M5 28 C5 17 12 10 19 10 C26 10 32 17 32 28 C25 31 12 31 5 28 Z', '#4f8a4a')}${sh('M14 16 L19 13 L24 16 L23 22 L15 22 Z', '#6f9e5c', 1.2)}${ln('M14 16 L10 20 L10 26 M24 16 L28 20 L28 26 M15 22 L14 28 M23 22 L24 28 M19 13 V10.5', INK, 1.1)}${ln('M8 21 C9 17 12 14 15 13', '#86b36f', 1.4)}<path d="M5 28 C12 31 25 31 32 28 L31 30 C24 33 13 33 6 30 Z" fill="#e3c27a" stroke="${INK}" stroke-width="1.2"/>`,
  muschel: `${sh('M20 34 C10 34 4 26 4 18 C4 10 11 5 20 5 C29 5 36 10 36 18 C36 26 30 34 20 34 Z', '#f2c9a8')}${range(7)
    .map((i) => ln(`M20 33 L${(7 + i * 4.4).toFixed(1)} ${i === 0 || i === 6 ? 18 : i === 1 || i === 5 ? 11 : 7.6}`, '#d59a7a', 1.3))
    .join('')}${sh('M14 33 L16 37 H24 L26 33 Z', '#e8b394', 1.3)}${ln('M9 14 C11 10 14 8 17 7.4', '#fbe3d4', 1.6)}${eye(16, 20, 1.7)}${eye(24, 20, 1.7)}${ln('M18 25 C19.4 26.4 20.6 26.4 22 25', INK, 1.3)}`,
  seepferdchen: `${sh('M17 34 C11 34 11 28 16 28 C19 28 20 31 18 32', 'none', 2)}${ln('M17 34 C11 34 11 28 16 28 C19 28 20 31 18 32', '#d88a3c', 1)}${sh('M16 28 C13 24 14 19 18 17 C14 15 13 9 18 6 C22 4 27 6 28 10 L34 11 C34 14 32 15 28 15 C28 19 26 21 24 22 C26 25 24 29 20 30 C18 30 17 29 16 28 Z', '#d88a3c')}${ln('M24 22 C22 21 20 21 18 22 M23 26 C21 25 19 25 17 26', '#b06c2a', 1.2)}${sh('M18 6 L15 3 L19 4.6 L20 2 L21.6 5.4 Z', '#b06c2a', 1)}${sh('M27 17 C30 18 31 21 29 22 C27 21 26 19 27 17 Z', '#f0b46c', 1.1)}${eye(23, 10, 1.6)}${ln('M18 9 C19 7 21 6 23 6', '#f0b46c', 1.3)}`,
  krake: `${range(6)
    .map((i) => {
      const x = 9 + i * 4.4;
      const dir = i < 3 ? -1 : 1;
      const d = `M${x} 20 C${x} 27 ${x + dir * 2} 31 ${x + dir * 5} 33 C${x + dir * 7} 34 ${x + dir * 7} 30.6 ${x + dir * 5} 30.6`;
      return `${ln(d, INK, 4.6)}${ln(d, '#a2493b', 2.2)}`;
    })
    .join('')}${sh('M7 22 C5 12 11 4 20 4 C29 4 35 12 33 22 C28 25 12 25 7 22 Z', '#a2493b')}${ln('M11 13 C12 9 15 7 18 6.4', '#c96a5a', 1.8)}<circle cx="27" cy="11" r="1.4" fill="#c96a5a"/><circle cx="30" cy="15" r="1" fill="#c96a5a"/>${eye(15, 16, 2)}${eye(25, 16, 2)}${ln('M18 20 C19.4 21.4 20.6 21.4 22 20', INK, 1.3)}`,
};

/** Rückseite einer Memory-Karte (Wellen). */
export const CARD_BACK = `<rect x="1" y="1" width="38" height="38" rx="3" fill="#3a6b98"/>${range(5)
  .map((r) => `<path d="M1 ${6 + r * 7.5} q4.75 ${r % 2 ? 3 : -3} 9.5 0 t9.5 0 t9.5 0 t9.5 0" fill="none" stroke="#5a8fc8" stroke-width="1.6"/>`)
  .join('')}<circle cx="20" cy="20" r="7.4" fill="#fbf9f4" stroke="${INK}" stroke-width="1.4"/>${sh('M15.6 23.4 C16.8 19.6 19.4 16.4 23.6 15.4 C22.8 18 23 21 24.4 23.4 Z', '#9ba4a9', 1.1)}<rect x="1" y="1" width="38" height="38" rx="3" fill="none" stroke="${INK}" stroke-width="1.6"/>`;

// --- Futterregen ---

export const JUNK = {
  stiefel: `${sh('M12 5 H24 V22 C30 22 36 25 36 30 V34 H8 V22 C8 14 10 9 12 5 Z', '#6b4a2b')}${ln('M14 8 H22 M14 12 H22 M14 16 H22', '#a8825a', 1.4)}${sh('M8 34 H36 V37 H8 Z', '#3d2a18', 1.3)}${ln('M26 25 C29 25 32 26 33 28', '#8a6340', 1.4)}<circle cx="31" cy="12" r="1.8" fill="#7fa9c4" stroke="${INK}" stroke-width=".8"/><circle cx="34" cy="7" r="1.2" fill="#7fa9c4" stroke="${INK}" stroke-width=".7"/>`,
  dose: `<g transform="rotate(-18 20 20)">${sh('M10 9 C10 6 30 6 30 9 V31 C30 34 10 34 10 31 Z', '#b8c2c6')}<ellipse cx="20" cy="9" rx="10" ry="3" fill="#dfe5e7" stroke="${INK}" stroke-width="1.4"/>${sh('M10 15 C14 17 26 17 30 15 V25 C26 27 14 27 10 25 Z', '#c0392b', 1.3)}${ln('M14 20 H26', '#f3ede1', 1.6)}${ln('M12.4 12 V29', '#fff', 1.6)}${sh('M28 27 L33 30 L30 33', 'none', 1.2)}</g>`,
  graete: `<g transform="rotate(-10 20 20)">${ln('M6 20 H30', INK, 2.4)}${range(5)
    .map((i) => ln(`M${10 + i * 4} 20 L${12 + i * 4} 12 M${10 + i * 4} 20 L${12 + i * 4} 28`, INK, 1.6))
    .join('')}${sh('M30 20 L37 13 C38 17 38 23 37 27 Z', '#e4ddd0', 1.4)}${sh('M3 20 C3 15 8 13 11 16 V24 C8 27 3 25 3 20 Z', '#e4ddd0', 1.4)}${ln('M5 18 L8 21 M8 18 L5 21', INK, 1.1)}</g>`,
};
export const GOLDFISH = `${sh('M30 20 L38 12 C39 17 39 23 38 28 Z', '#e8c547', 1.5)}${sh('M4 20 C7 11 15 7 23 9 C28 11 31 15 32 20 C31 25 28 29 23 31 C15 33 7 29 4 20 Z', '#e8c547')}<path d="M8 23 C12 29 20 31 26 28 C22 27 14 27 8 23 Z" fill="#c9a52c"/>${ln('M18 12 C17 16 17 24 18 28 M23 11 C22 16 22 24 23 29', '#c9a52c', 1.3)}${ln('M9 14 C11 11 14 9.6 17 9.4', '#fbf0c0', 1.6)}${eye(10, 18, 2)}${range(4)
  .map((i) => {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const x = 20 + Math.cos(a) * 19;
    const y = 20 + Math.sin(a) * 17;
    return `<path d="M${x.toFixed(1)} ${(y - 2.6).toFixed(1)} L${(x + 0.8).toFixed(1)} ${(y - 0.8).toFixed(1)} L${(x + 2.6).toFixed(1)} ${y.toFixed(1)} L${(x + 0.8).toFixed(1)} ${(y + 0.8).toFixed(1)} L${x.toFixed(1)} ${(y + 2.6).toFixed(1)} L${(x - 0.8).toFixed(1)} ${(y + 0.8).toFixed(1)} L${(x - 2.6).toFixed(1)} ${y.toFixed(1)} L${(x - 0.8).toFixed(1)} ${(y - 0.8).toFixed(1)} Z" fill="#f6dc7a" stroke="${INK}" stroke-width=".6"/>`;
  })
  .join('')}`;
export const LIFE = `<path transform="translate(20 21) scale(2.6)" d="M0 3.2 C-1.6 0.4 -5.6 0.6 -5.6 -2.6 C-5.6 -5 -2.6 -6.2 0 -3.4 C2.6 -6.2 5.6 -5 5.6 -2.6 C5.6 0.6 1.6 0.4 0 3.2 Z" fill="#d33a2c" stroke="${INK}" stroke-width=".6" stroke-linejoin="round"/>`;

// --- Blubberturm (viewBox 0 0 80 30 für Plattformen) ---

export const JELLY = `${range(6)
  .map((i) => ln(`M${16 + i * 9.6} 18 C${14 + i * 9.6} 22 ${18 + i * 9.6} 25 ${16 + i * 9.6} 29`, '#c97a74', 1.6))
  .join('')}${sh('M6 18 C6 8 22 3 40 3 C58 3 74 8 74 18 C66 21 60 17 54 20 C48 22 44 18 40 20 C36 18 32 22 26 20 C20 17 14 21 6 18 Z', '#e9a7a0')}${ln('M14 11 C20 7 28 5.6 34 5.4', '#f6d4cf', 1.8)}${eye(33, 12, 1.5)}${eye(47, 12, 1.5)}${ln('M37.6 15 C39 16.2 41 16.2 42.4 15', INK, 1.2)}`;
export const JELLY_BLUE = JELLY.replaceAll('#e9a7a0', '#a9cde3').replaceAll('#c97a74', '#6f9cb8').replaceAll('#f6d4cf', '#dceef7');
export const BUBBLE_PAD = `<ellipse cx="40" cy="15" rx="34" ry="11" fill="#e3eef2" fill-opacity=".85" stroke="${INK}" stroke-width="1.6"/>${ln('M14 10 C20 7 28 6 34 6', '#fff', 2)}<circle cx="60" cy="18" r="2.4" fill="#fff"/>`;
export const SEAWEED = (h, fill = '#4f8a4a') =>
  `<path d="M0 0 C-6 ${-h * 0.25} 6 ${-h * 0.5} 0 ${-h * 0.75} C-4 ${-h * 0.85} 2 ${-h} 2 ${-h} C8 ${-h * 0.8} 4 ${-h * 0.5} 8 ${-h * 0.3} C10 ${-h * 0.15} 6 0 6 0 Z" fill="${fill}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;

// --- Schatztauchen ---

export const CHEST = `${sh('M5 18 H35 V34 H5 Z', '#9c7a55')}${ln('M5 24 H35', INK, 1.2)}${ln('M9 18 V34 M31 18 V34', '#7a5a3c', 1.6)}${sh('M5 18 C5 10 11 6 20 6 C29 6 35 10 35 18 Z', '#b88a5e')}${ln('M9 18 C9 12 13 9 20 9 M31 18 C31 13 28 10 24 9.4', '#7a5a3c', 1.4)}${sh('M17 20 H23 V27 H17 Z', '#e8c547', 1.3)}<circle cx="20" cy="23" r="1.2" fill="${INK}"/>${ln('M8 21 V31', '#b88a5e', 1.2)}`;
export const CHEST_OPEN = `${sh('M5 20 H35 V34 H5 Z', '#9c7a55')}${ln('M9 20 V34 M31 20 V34', '#7a5a3c', 1.6)}${sh('M7 20 C6 14 9 3 20 2 C31 3 34 14 33 20 Z', '#6b4a2b', 1.4)}${range(7)
  .map((i) => `<circle cx="${8 + i * 4}" cy="${19 - Math.sin((i / 6) * Math.PI) * 5}" r="2.6" fill="#e8c547" stroke="${INK}" stroke-width=".9"/>`)
  .join('')}<path d="M24 12 L25.2 14.8 L28 16 L25.2 17.2 L24 20 L22.8 17.2 L20 16 L22.8 14.8 Z" fill="#fbf0c0" stroke="${INK}" stroke-width=".7"/>${sh('M17 23 H23 V29 H17 Z', '#e8c547', 1.3)}`;
export const SHELL_SMALL = `${sh('M20 30 C13 30 9 25 9 20 C9 14 14 11 20 11 C26 11 31 14 31 20 C31 25 27 30 20 30 Z', '#f2c9a8', 1.4)}${range(5)
  .map((i) => ln(`M20 29 L${12 + i * 4} ${i === 0 || i === 4 ? 19 : 13.6}`, '#d59a7a', 1.1))
  .join('')}`;

/** Ein Bild in eigenem svg. */
export const art = (body, className = '', box = '0 0 40 40') => `<svg class="${className}" viewBox="${box}" aria-hidden="true">${body}</svg>`;
