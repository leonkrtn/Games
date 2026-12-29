// Alle Spiele auf einen Blick (Skill „spiel-testen“): spielt jedes Spiel in Node mit Zufallszügen durch, nimmt aus jeder
// Phase einen Stand heraus und zeichnet ihn im Prüfstand. So sieht man nach einer Änderung an gemeinsamen Dingen
// (Farben, Schriften, Bausteine) in ein paar Minuten, was sie in jedem Spiel angerichtet hat, ohne Server und Konten.
//
//   node .claude/skills/spiel-testen/alle-spiele.mjs <ordner> [spiel …]
//
// Umgebung: SPIELER=2,6 (Spielerzahlen), ANSICHT=handy,tv,pc, GROESSEN=390x844,1280x720 (eigene Größen statt aller),
//   FOLGE=12 (statt einem Stand pro Phase so viele aufeinanderfolgende Züge aus der Mitte: findet Verschiebungen),
//   ICH=p1 (wessen Sicht), WARTEN=1200, BEWEGT=1 (mit Animationen; ohne: reduzierte Bewegung, schneller),
//   NAMEN=lang (lange Namen), SAMEN=7 (Zufall).
// Ergebnis: <ordner>/<spiel>-<spieler>-<ansicht>/uebersicht-….png und die Befunde auf der Konsole.
// Mehrere Spiele gleichzeitig: `ls games | … | xargs -P 4 -I{} node alle-spiele.mjs out {}`.
import fs from 'node:fs';
import path from 'node:path';
import { series, report, close, SIZES } from './pruefstand.mjs';
import { createRequire } from 'node:module';
import { encodePoints, shapePoints } from '../../../lib/malen.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('Aufruf: node alle-spiele.mjs <ordner> [spiel …]');
const env = process.env;
const { routeInstagram } = createRequire(import.meta.url)('./instagram-ersatz.cjs');

let seed = Number(env.SAMEN ?? 7);
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const chance = (p) => Math.random() < p;
let nr = 0;
const file = () => `00000000-0000-4000-8000-${String(++nr).padStart(12, '0')}`;
const NAMES = env.NAMEN === 'lang'
  ? ['Maximilian Alexander', 'Anna-Katharina', 'Konstantin', 'Friederike Luise', 'Emil', 'Fiona Charlotte']
  : ['Anna', 'Ben', 'Cem', 'Dora', 'Emil', 'Fiona'];
const WORDS = ['Leuchtturm', 'Regenschirm', 'Erdbeere', 'Fahrrad', 'Mondlandung', 'Kaktus', 'Seeräuber', 'Schneemann', 'Telefon', 'Ameisenbär'];

// Eine kleine Zeichnung aus Formen und Strichen
function doodle() {
  const x = 120 + rnd(120);
  const y = 160 + rnd(120);
  const cmds = [
    { t: 'l', c: 14 + rnd(3), w: 3, p: encodePoints(shapePoints('kreis', [x, y], [x + 520, y + 460])) },
    { t: 'f', c: 10 + rnd(4), x: x + 260, y: y + 230 },
    { t: 'l', c: 17, w: 2, p: encodePoints(shapePoints('rechteck', [x + 180, y + 300], [x + 360, y + 620])) },
    { t: 's', c: 17, w: 3, p: encodePoints(Array.from({ length: 40 }, (_, i) => [80 + i * 20, 800 + Math.round(Math.sin(i / 3) * 40)])) },
    { t: 'l', c: 22, w: 4, p: encodePoints(shapePoints('linie', [60, 900], [940, 900])) },
  ];
  return cmds.map((c, i) => ({ s: i + 1, ...c }));
}

// Pro Spiel: ein zufälliger Zug [spieler, typ, daten] für den Stand s. Unerlaubte Züge werden übersprungen.
const ids = (s) => s.players.map((p) => p.id);
const PLAY = {
  angesagt: (s) => {
    const at = s.seq;
    if (s.phase === 'abrechnung') return [ids(s)[0], 'weiter', { at }];
    if (s.phase === 'ansage') return [s.turn, 'ansagen', { at, n: Math.min(s.round, rnd(3)) }];
    return [s.turn, 'spielen', { at, c: pick(s.hands[s.turn]), neu: s.bids[s.turn] ? pick([-1, 0, 1]) : 1 }];
  },
  'auf-die-nuesse': (s) => {
    if (s.phase === 'sonder') return [s.special.by, 'sonder', { id: s.special.id, n: 3 }, () => { s.special.startsAt = 0; if (s.special.rolls > 3) s.special.dogs.forEach((id) => (s.special.pack[id].nextAuto = 0)); }];
    return [s.turn, s.phase === 'entscheiden' && chance(0.4) ? 'sichern' : 'wuerfeln', { roll: s.rolls }];
  },
  cabo: (s) => {
    const all = ids(s);
    if (s.phase === 'merken') {
      const id = all.find((x) => !s.ready[x]);
      return s.seen[id].length < 2 ? [id, 'merken', { slot: s.seen[id].length + 1 }] : [id, 'bereit'];
    }
    if (s.phase === 'pause') return [all[0], 'weiter', { round: s.round }];
    const at = s.seq;
    const own = () => pick(s.hands[s.turn].flatMap((c, i) => (c == null ? [] : [i])));
    const owner = pick(all.filter((x) => x !== s.turn));
    const oslot = pick(s.hands[owner].flatMap((c, i) => (c == null ? [] : [i])));
    if (s.phase === 'zug') return [s.turn, chance(0.07) ? 'cabo' : chance(0.75) ? 'ziehen' : 'nehmen', { at }];
    if (s.phase === 'entscheiden') return [s.turn, chance(0.5) ? 'ablegen' : 'tauschen', { at, slots: [own()] }];
    if (s.phase === 'aktion') return [s.turn, chance(0.1) ? 'auslassen' : 'aktion', { at, slot: own(), owner, oslot }];
    return [s.turn, 'fertig', { at }];
  },
  'flip-7': (s) => {
    if (s.phase === 'pause') return [ids(s)[0], 'weiter', { at: s.seq }];
    if (s.phase === 'ziel') return [s.choice.by, 'ziel', { at: s.seq, target: pick(ids(s)) }];
    return [s.turn, chance(0.2) ? 'aufhoeren' : 'ziehen', { at: s.seq }];
  },
  gleichklang: (s) => {
    const id = ids(s).find((x) => !s.words[x]);
    return [id, 'wort', { wort: s.rounds.length >= 5 ? 'Strandkorb' : `${pick(WORDS)}${pick(['', 'n', 'chen'])}` }];
  },
  'guck-mal': (s) => {
    if (s.phase === 'idee') return [s.from, 'idee', { text: 'Du hast im Lotto gewonnen.' }];
    if (s.phase === 'knipsen') {
      const id = ids(s).find((x) => !s.shots[x].done);
      return s.shots[id].at ? [id, 'selfie', { id: file() }] : [id, 'los'];
    }
    if (s.phase === 'noten') return [pick(ids(s)), 'note', { k: pick(ids(s)), n: 1 + rnd(10) }];
    return [pick(ids(s)), 'weiter', { r: s.round }];
  },
  'kennst-du-mich': (s) => {
    if (s.phase === 'fragen') return [s.subject, 'fragen', { question: 'Was würde ich auf eine einsame Insel mitnehmen?', answer: 'Ein gutes Buch und Sonnencreme' }];
    if (s.phase === 'raten') return [pick(ids(s)), 'raten', { guess: pick(['Eine Hängematte', 'Dein Handy', 'Ein Buch', 'Einen Freund, der kochen kann']) }];
    if (s.phase === 'pruefen') return [s.subject, 'pruefen', { id: pick(ids(s)), ok: chance(0.5) }];
    return [ids(s)[0], 'weiter'];
  },
  krimidoku: (s) => {
    const p = rnd(s.n);
    const by = pick(ids(s));
    if (chance(0.25)) return [by, 'kreuz', { c: rnd(s.n * s.n), v: true }];
    if (chance(0.3)) return [by, 'stift', { p, c: rnd(s.n * s.n), v: true }];
    return [by, 'setzen', { p, c: s.sol[p] }];
  },
  kunstkritik: (s) => {
    if (s.phase === 'wort') return [ids(s).find((x) => !s.words[x]), 'wort', { wort: pick(WORDS) + pick(['', ' am See', ' bei Nacht']) }];
    if (s.phase === 'malen') {
      const id = ids(s).find((x) => !s.draw[x].done);
      if (!s.draw[id].at) return [id, 'los'];
      return [id, 'malen', { cmds: doodle(), fertig: s.draw[id].d.n > 0 }, () => { s.draw[id].at -= 5000; }];
    }
    if (s.shown) return [pick(ids(s)), 'weiter', { i: s.index }];
    return [pick(ids(s)), 'bewerten', { i: s.index, n: 1 + rnd(10) }];
  },
  'mensch-aergere-dich-nicht': (s) => [s.turn, s.phase, { at: s.seq, piece: rnd(s.figures) }],
  montagsmaler: (s) => {
    const others = ids(s).filter((x) => x !== s.drawer);
    if (s.phase === 'wort') return [s.drawer, 'wort', { wort: pick(WORDS) }];
    if (s.phase === 'bereit') return [others[0], 'bereit'];
    if (!s.startedAt) return [s.drawer, 'malen', { cmds: doodle() }];
    return [pick(others), 'raten', { text: chance(0.25) ? s.word : pick(['Haus', 'Regenwurm', 'Mond', 'Ballon', 'Segelboot', 'Apfelbaum']) }];
  },
  qwixx: (s) => {
    const roll = s.rolls;
    if (s.phase === 'wuerfeln') return [s.active, 'wuerfeln', { roll }];
    const field = chance(0.85) ? [rnd(4), rnd(11)] : null;
    if (s.phase === 'weiss') return [pick(ids(s)), 'weiss', { roll, field }];
    return [s.active, 'farbe', { roll, field }];
  },
  'racker-jagd': (s) => {
    if (s.phase === 'zeit') return [ids(s)[0], 'zeit', 10];
    if (s.phase === 'suchen') return [pick(ids(s)), 'einsenden', { link: `https://www.instagram.com/${chance(0.6) ? 'reel' : 'p'}/DA${String(++nr).padStart(9, 'x')}/` }];
    return [pick(ids(s)), 'bewerten', { i: s.index, n: 1 + rnd(10) }];
  },
  rueckwaerts: (s) => {
    if (s.phase === 'sprechen') return [s.by, 'ton', { id: file() }];
    if (s.phase === 'raten') return [pick(ids(s)), 'raten', { text: chance(0.4) ? s.satz : s.satz.split(' ').slice(0, 2).join(' ') + ' Banane' }];
    return [pick(ids(s)), 'weiter', { r: s.round }];
  },
  'schere-stein-papier': (s) => [pick(ids(s)), 'waehlen', pick(['schere', 'stein', 'papier'])],
  'schiffe-versenken': (s) => {
    if (s.phase === 'aufstellen') {
      const id = ids(s).find((x) => !s.ready[x]);
      return s.fleets[id] ? [id, 'bereit', { layout: s.fleets[id] }] : [id, 'zufall'];
    }
    if (s.modus === 'meer') return [pick(ids(s)), 'schuss', { r: s.runde, i: rnd(169) }]; // ab drei Spielern
    return [s.turn, 'schuss', { at: s.seq, i: rnd(100) }];
  },
  'sprueche-klopfer': (s) => {
    if (s.phase === 'foto') return [s.by, 'foto', { id: file(), w: 800, h: 1000 }];
    if (s.phase === 'spruch') return [pick(ids(s).filter((x) => !s.texts[x])), 'spruch', { text: pick(['Wenn Montag ein Gesicht hätte.', 'Ich hatte nur kurz die Augen zu.', 'So sieht also Urlaub aus.', 'Niemand hat gesagt, dass es Kuchen gibt.']) }];
    if (s.phase === 'noten') return [pick(ids(s)), 'note', { k: rnd(s.slips.length), n: 1 + rnd(10) }];
    return [pick(ids(s)), 'weiter', { r: s.round }];
  },
  'tic-tac-toe': (s) => [s.turn ?? pick(ids(s)), 'setzen', rnd(9)],
  tabu: (s) => {
    const zug = () => { s.start = Date.now() - 20000; s.ende = Date.now() + 40000; }; // „drei, zwei, eins“ überspringen
    if (s.phase === 'teams') return [ids(s)[0], chance(0.6) ? 'mischen' : 'anfangen'];
    if (s.phase === 'bereit') return [pick(ids(s)), 'los', s.zug];
    if (s.phase === 'schluss') return [ids(s)[0], 'endstand'];
    if (chance(0.12)) return [ids(s)[0], 'nichts', null, () => { s.ende = 0; }];
    return [pick(ids(s)), pick(['richtig', 'richtig', 'weiter', 'tabu']), s.nr, zug];
  },
  tutto: (s) => {
    const at = s.seq;
    if (s.phase === 'karte') return [s.turn, 'karte', { at }];
    if (s.phase === 'tutto') return [s.turn, chance(0.6) ? 'stopp' : 'karte', { at }];
    if (s.phase === 'wurf') return [s.turn, 'wuerfeln', { at }];
    if (chance(0.25)) return [s.turn, 'stopp', { at }];
    const free = s.dice.flatMap((d, i) => (d.k === null ? [i] : []));
    return [s.turn, 'legen', { at, keep: free.filter(() => chance(0.5)) }];
  },
};
const OPTIONS = { 'flip-7': { ziel: 100 }, cabo: { ziel: 50, zeit: 60 }, tutto: { ziel: 3000 }, kunstkritik: { runden: 2 }, 'guck-mal': { runden: 3 }, montagsmaler: { jeder: 1 }, 'mensch-aergere-dich-nicht': { figuren: 2, felder: 'sonder' } };

function playthrough(G, game, n) {
  const players = NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name }));
  let s = G.setup(players, OPTIONS[game] ?? {});
  const states = [structuredClone(s)];
  for (let i = 0; i < 40000 && !s.result; i++) {
    const [player, type, data, before] = PLAY[game](s);
    const next = structuredClone(s);
    try {
      if (before) { before(); Object.assign(next, structuredClone(s)); }
      let r = G.action(next, { player, type, data }) ?? next;
      if (G.tick) r = G.tick(r, Date.now()) ?? r;
      if (JSON.stringify(r) === JSON.stringify(s)) continue;
      s = r;
      states.push(structuredClone(s));
    } catch { /* unerlaubter Zug */ }
  }
  return states;
}

// Ein Stand pro Phase (aus dem zweiten Drittel ihres Vorkommens), dazu Anfang und Ende
function byPhase(states) {
  const groups = new Map();
  states.forEach((s, i) => {
    const key = s.result ? 'ende' : (s.phase ?? 'spiel') + (s.shown ? '-aufgeloest' : '');
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const at = new Map([[0, 'anfang']]);
  for (const [key, list] of groups) {
    const i = list[Math.floor(list.length * 0.6)];
    if (!at.has(i)) at.set(i, key);
  }
  return [...at].sort((a, b) => a[0] - b[0]).map(([i, label]) => ({ state: states[i], label: `${String(i).padStart(3, '0')}-${label}` }));
}

const games = only.length ? only : Object.keys(PLAY);
const own = env.GROESSEN?.split(',').map((x) => x.split('x').map(Number));
for (const game of games) {
  const G = await import(path.join(ROOT, 'games', `${game}.js`));
  const erlaubt = (n) => n >= G.meta.players[0] && n <= G.meta.players[1] && (!G.meta.zahlen || G.meta.zahlen.includes(n));
  const passend = (n) => [2, 3, 4, 5, 6].filter(erlaubt).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0]; // die nächste erlaubte Zahl
  for (const n of new Set((env.SPIELER ?? '2,6').split(',').map((x) => passend(Number(x))))) {
    const states = playthrough(G, game, n);
    const from = Math.floor(states.length / 3);
    const steps = env.FOLGE
      ? states.slice(from, from + Number(env.FOLGE)).map((state, i) => ({ state, label: `zug${String(i).padStart(2, '0')}` }))
      : byPhase(states);
    for (const kind of (env.ANSICHT ?? 'handy,tv').split(',')) {
      const present = kind === 'tv';
      if (present && !G.present) continue;
      const sizes = own?.filter(([w]) => (kind === 'handy' ? w < 600 : w >= 600)) ?? SIZES[kind];
      if (!sizes.length) continue; // unter GROESSEN ist keine für diese Ansicht
      const dir = path.join(out, `${game}-${n}-${kind}`);
      fs.mkdirSync(dir, { recursive: true });
      const r = await series(game, G, steps, {
        present, sizes, out: dir, me: env.ICH ?? 'p0',
        before: game === 'racker-jagd' ? (page) => routeInstagram(page, 'S') : undefined, // nie das echte Instagram laden
        reduced: !env.BEWEGT, wait: Number(env.WARTEN ?? (env.BEWEGT ? 1800 : 380)),
      });
      const found = r.findings.filter((f) => env.FOLGE || !f.msg.startsWith('verschoben'));
      console.log(`== ${game} zu ${n}, ${kind}: ${steps.length} Schritte von ${states.length}\n${report(found) || 'keine Befunde'}${r.errors.length ? `\nFehler: ${[...new Set(r.errors)].slice(0, 5).join(' | ')}` : ''}`);
    }
  }
}
await close();
