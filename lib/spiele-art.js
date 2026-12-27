// Zeichnungen für „Guck mal“, „Sprücheklopfer“ und „Sträwkcür“ (Skill „zeichnen“): Tusche, flache Druckfarben.
// Reines Modul ohne Importe. Teile, die sich bewegen, sind eigene Gruppen mit Klasse (Lid, Blende, Foto, Spulen).

const INK = '#141414';
const CREAM = '#f3ead7';
const RUST = '#c0622b';
const OCHRE = '#dba63f';
const BLUE = '#3a6b98';
const GREEN = '#2e7d4f';
const STEEL = '#c9ccc9';
const svg = (cls, w, h, body) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;

// Kamera, deren Objektiv ein Auge ist. Bewegt sich: .ka-iris (schaut umher), .ka-lid (blinzelt), .ka-knob (Auslöser)
export const EYE_CAMERA = svg('ka', 140, 112, `
  <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 44 C2 40 1 54 6 66 M128 44 C138 40 139 54 134 66" fill="none" stroke-width="3.4"/>
    <g class="ka-knob"><rect x="24" y="14" width="17" height="10" rx="2" fill="${RUST}"/><path d="M28 14 v4 M32.5 14 v4 M37 14 v4" stroke-width="1.2"/></g>
    <rect x="98" y="16" width="20" height="8" rx="1.5" fill="${STEEL}"/>
    <path d="M52 24 L57 8 H83 L88 24 Z" fill="${STEEL}"/>
    <rect x="61" y="12" width="18" height="9" rx="1.5" fill="#fff"/>
    <path d="M64 18.5 L68 14.5" stroke-width="1.3"/>
    <rect x="12" y="23" width="116" height="80" rx="7" fill="${CREAM}"/>
    <path d="M12 45 H128 V88 H12 Z" fill="${BLUE}"/>
    <path d="M18 51 H122 M18 82 H122" stroke="#fff" stroke-width="1.1" opacity=".45"/>
    <rect x="97" y="29" width="22" height="11" rx="1.5" fill="#fff"/>
    <path d="M101 29 v11 M105 29 v11 M109 29 v11 M113 29 v11" stroke-width="1"/>
    <circle cx="24" cy="34.5" r="4" fill="${OCHRE}"/>
    <circle cx="70" cy="63" r="35" fill="${INK}"/>
    <circle cx="70" cy="63" r="31" fill="${STEEL}" stroke-width="1.6"/>
    ${Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const p = (r) => `${(70 + Math.cos(a) * r).toFixed(1)} ${(63 + Math.sin(a) * r).toFixed(1)}`;
      return `<path d="M${p(28.4)} L${p(31)}" stroke-width="1.3"/>`;
    }).join('')}
    <circle cx="70" cy="63" r="26" fill="#fff"/>
    <g class="ka-iris">
      <circle cx="70" cy="63" r="14.5" fill="${OCHRE}"/>
      ${Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        return `<path d="M${(70 + Math.cos(a) * 9.5).toFixed(1)} ${(63 + Math.sin(a) * 9.5).toFixed(1)} L${(70 + Math.cos(a) * 12.6).toFixed(1)} ${(63 + Math.sin(a) * 12.6).toFixed(1)}" stroke-width="1"/>`;
      }).join('')}
      <circle cx="70" cy="63" r="7.6" fill="${INK}" stroke="none"/>
      <circle cx="66" cy="58.6" r="3.2" fill="#fff" stroke="none"/><circle cx="74.6" cy="67.6" r="1.4" fill="#fff" stroke="none"/>
    </g>
    <path class="ka-lid" d="M44.2 60 A26 26 0 0 1 95.8 60 Q70 47 44.2 60 Z" fill="${RUST}" stroke-width="2"/>
    <path d="M49 45 L44 40 M58 38.5 L55 32.5 M82 38.5 L85 32.5 M91 45 L96 40" stroke="#fff" stroke-width="2.2"/>
  </g>`);

// Sofortbildkamera; das Foto (.so-foto) schiebt sich unten heraus
export const INSTANT_CAMERA = svg('so', 140, 140, `
  <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <g class="so-foto">
      <rect x="39" y="80" width="62" height="56" rx="1.5" fill="#fff"/>
      <rect x="44.5" y="82" width="51" height="38" fill="#bcd3e0" stroke-width="1.6"/>
      <circle cx="83" cy="101" r="4.4" fill="${OCHRE}" stroke-width="1.4"/>
      <path d="M44.5 115 L56 103 L66 112 L75 107 L95.5 117 V120 H44.5 Z" fill="${GREEN}" stroke-width="1.6"/>
      <path d="M51 128 q3 -4 6 0 t6 0 t6 0 t6 0 t6 0 t6 0" fill="none" stroke-width="1.6"/>
    </g>
    <path d="M26 34 L33 10 H107 L114 34 Z" fill="${CREAM}"/>
    <rect x="41" y="15" width="26" height="13" rx="1.5" fill="#fff"/>
    <path d="M46 15 v13 M51.5 15 v13 M57 15 v13 M62.5 15 v13" stroke-width="1"/>
    <rect x="82" y="15" width="16" height="13" rx="1.5" fill="${INK}"/><path d="M86 24 L91 19" stroke="#fff" stroke-width="1.5"/>
    <path d="M17 38 Q17 33 22 33 H118 Q123 33 123 38 L128 84 Q128 90 122 90 H18 Q12 90 12 84 Z" fill="${CREAM}"/>
    <path d="M64.5 33 h11 V90 h-11 Z" fill="${RUST}" stroke="none"/><path d="M64.5 33 h3.7 V90 h-3.7 Z" fill="${OCHRE}" stroke="none"/><path d="M71.8 33 h3.7 V90 h-3.7 Z" fill="${BLUE}" stroke="none"/>
    <path d="M17 38 Q17 33 22 33 H118 Q123 33 123 38 L128 84 Q128 90 122 90 H18 Q12 90 12 84 Z" fill="none"/>
    <circle cx="70" cy="58" r="20" fill="${INK}"/>
    <circle cx="70" cy="58" r="15.5" fill="${STEEL}" stroke-width="1.2"/>
    <circle cx="70" cy="58" r="11" fill="#26333d" stroke-width="1.4"/>
    <path d="M63.5 57 A7 7 0 0 1 69 51.3" fill="none" stroke="#fff" stroke-width="2.2"/>
    <circle class="so-knob" cx="30" cy="54" r="6.5" fill="${RUST}"/>
    <rect x="103" y="46" width="13" height="13" rx="2" fill="${INK}"/><circle cx="109.5" cy="52.5" r="3" fill="#fff" stroke="none"/>
    <path d="M27 81 H113" stroke-width="5"/>
  </g>`);

// Kassette: die Spulen (.kt-reel) drehen sich beim Abspielen
const reel = (x, cls) => `<g class="kt-reel ${cls}">
    <circle cx="${x}" cy="47" r="10.5" fill="#fff" stroke-width="2"/>
    ${Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return `<path d="M${(x + Math.cos(a) * 10).toFixed(1)} ${(47 + Math.sin(a) * 10).toFixed(1)} L${(x + Math.cos(a) * 6.4).toFixed(1)} ${(47 + Math.sin(a) * 6.4).toFixed(1)}" stroke-width="3" stroke-linecap="butt"/>`;
    }).join('')}
  </g>`;
const screw = (x, y, r) => `<circle cx="${x}" cy="${y}" r="3" fill="${STEEL}" stroke-width="1.2"/><path d="M-1.8 0 H1.8" transform="translate(${x} ${y}) rotate(${r})" stroke-width="1.1"/>`;
export const CASSETTE = svg('kt', 160, 104, `
  <g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <rect x="4" y="4" width="152" height="96" rx="7" fill="#4a4f52"/>
    <path d="M9 13 V9 H14" fill="none" stroke="#fff" stroke-width="1.4" opacity=".6"/>
    <rect x="15" y="12" width="130" height="62" rx="3" fill="${CREAM}" stroke-width="1.8"/>
    <path d="M15 27 H145" stroke-width="1.1"/>
    <path d="M15 56 H145 V62 H15 Z" fill="${OCHRE}" stroke="none"/><path d="M15 62 H145 V68 H15 Z" fill="${RUST}" stroke="none"/><path d="M15 68 H145 V71 Q145 74 142 74 H18 Q15 74 15 71 Z" fill="${BLUE}" stroke="none"/>
    <rect x="15" y="12" width="130" height="62" rx="3" fill="none" stroke-width="1.8"/>
    <g transform="translate(80 0) scale(-1 1)"><text x="0" y="24" text-anchor="middle" fill="${INK}" stroke="none" style="font:800 11.5px var(--font-display);letter-spacing:.04em">RÜCKWÄRTS</text></g>
    <rect x="31" y="33" width="98" height="28" rx="14" fill="${INK}"/>
    <rect x="65" y="36" width="30" height="22" fill="#8d9a9c" stroke="none"/>
    <path d="M65 36 H77 Q83 47 77 58 H65 Z" fill="#7a4a2a" stroke-width="1.6"/><path d="M95 36 H92 Q88.5 47 92 58 H95 Z" fill="#7a4a2a" stroke-width="1.6"/>
    <path d="M68 40 Q72 47 68 54" fill="none" stroke="#b07a4c" stroke-width="1.1"/>
    <rect x="65" y="36" width="30" height="22" fill="none" stroke="#fff" stroke-width="1.4" opacity=".55"/>
    ${reel(47, 'is-left')}${reel(113, 'is-right')}
    <path d="M35 100 L41 82 H119 L125 100 Z" fill="#33383a"/>
    <circle cx="56" cy="92" r="3" fill="#fff" stroke-width="1.4"/><circle cx="104" cy="92" r="3" fill="#fff" stroke-width="1.4"/><rect x="74" y="88" width="12" height="6" rx="1" fill="#fff" stroke-width="1.4"/>
    ${screw(11, 92, 30)}${screw(149, 92, -40)}${screw(149, 11, 70)}
  </g>`);

// Rosette für das beste Bild oder den besten Spruch
export const ROSETTE = svg('sp-rosette', 40, 48, `
  <g stroke="${INK}" stroke-width="1.7" stroke-linejoin="round">
    <path d="M13 26 L8 46 L15 42 L19.5 47 L21 28 Z" fill="${BLUE}"/><path d="M27 26 L32 46 L25 42 L20.5 47 L19 28 Z" fill="${BLUE}"/>
    <path d="${Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 13.6 : 17.4;
      return `${i ? 'L' : 'M'}${(20 + Math.sin(a) * r).toFixed(1)} ${(19 - Math.cos(a) * r).toFixed(1)}`;
    }).join(' ')} Z" fill="${OCHRE}"/>
    <circle cx="20" cy="19" r="10" fill="#fff"/>
    <path d="M20 12.2 L22 16.8 L27 17.2 L23.2 20.4 L24.4 25.2 L20 22.6 L15.6 25.2 L16.8 20.4 L13 17.2 L18 16.8 Z" fill="${RUST}" stroke-width="1.2"/>
  </g>`);

// Sucher mit Kopf: So steht eine Person da, solange ihr Bild noch fehlt. Drei Frisuren und Mienen.
const HAIR = [
  'M23 38 C19 20 29 12 42 13 C55 13 61 22 57 38 C55 31 51 27 45 27 C37 29 28 28 23 38 Z',
  'M21 44 C16 22 27 12 40 12 C53 12 64 22 59 44 C62 53 58 59 53 61 C56 47 55 35 49 29 C41 34 33 33 29 30 C25 38 25 48 27 61 C21 59 18 53 21 44 Z',
  'M23 37 L19 23 L28 26 L29 14 L38 20 L45 10 L49 20 L60 17 L57 37 C53 30 47 27 40 27 C33 27 27 30 23 37 Z',
];
const FACE = [
  // skeptisch: eine Braue hoch, schiefer Mund
  '<path d="M29 35.5 L36 37 M44 33 Q48 30.5 52 33.5" stroke-width="2.2"/><circle cx="33" cy="42" r="1.7" fill="#141414" stroke="none"/><circle cx="48" cy="40.5" r="1.7" fill="#141414" stroke="none"/><path d="M34 54 Q41 54 47 50"/>',
  // erschrocken: runde Augen, offener Mund
  '<circle cx="33.5" cy="42" r="4" fill="#fff" stroke-width="1.6"/><circle cx="47" cy="42" r="4" fill="#fff" stroke-width="1.6"/><circle cx="33.5" cy="42" r="1.4" fill="#141414" stroke="none"/><circle cx="47" cy="42" r="1.4" fill="#141414" stroke="none"/><ellipse cx="40" cy="55" rx="3.6" ry="4.4" fill="#141414" stroke="none"/>',
  // grinst: zugekniffene Augen, breiter Mund
  '<path d="M29 42 Q33 37.5 36.5 42 M43.5 42 Q47 37.5 51 42"/><path d="M30.5 49 H49.5 Q48 59.5 40 59.5 Q32 59.5 30.5 49 Z" fill="#fff"/><path d="M33 53.5 H47" stroke-width="1.2"/>',
];
export const viewfinder = (k = 0) => svg('su', 80, 100, `
  <g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <g class="su-kopf">
      <path d="M13 87 C14 77 24 73 33 71.5 V62 H47 V71.5 C56 73 66 77 67 87 Z" style="fill:color-mix(in srgb, var(--c) 30%, white)"/>
      <path d="M24 42 C19 39 17.5 50 24 51 M56 42 C61 39 62.5 50 56 51" fill="#fff"/>
      <path d="M23.5 38 C23.5 24 31 19 40 19 C49 19 56.5 24 56.5 38 C57 55 49 66 40 66 C31 66 23 55 23.5 38 Z" fill="#fff"/>
      ${FACE[k % FACE.length]}
      <path d="${HAIR[k % HAIR.length]}" style="fill:var(--c)"/>
    </g>
    <path d="M5 20 V6 H19 M61 6 H75 V20 M75 80 V94 H61 M19 94 H5 V80" stroke-width="2.6"/>
  </g>`);
