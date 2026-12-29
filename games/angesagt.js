// Angesagt: ein eigenes Stichspiel im Varieté. Erst sagt jeder an, wie viele Stiche er macht, dann muss es genau stimmen.
//
// Karten: Trapez, Messer, Trommel und Hantel von eins bis zwölf, dazu (Einstellung) zehn Sonderkarten:
// - Hauptnummer (drei): schlägt alles. Liegen mehrere im Stich, gewinnt die letzte.
// - Lampenfieber (drei): verliert immer.
// - Zugabe (zwei): verliert, aber der Stich zählt doppelt (zwei Zugaben: vierfach).
// - Souffleur (zwei): verliert, dafür darf man beim Ausspielen die eigene Ansage um eins ändern.
// Runde eins hat eine Karte pro Person, jede weitere eine mehr. Die nächste Karte vom Stapel bestimmt den Trumpf (eine
// Sonderkarte: kein Trumpf). Angesagt wird offen reihum, dann wird gespielt. Die erste Farbe im Stich muss bedient
// werden, Sonderkarten gehen immer. Liegen nur schwache Sonderkarten, gewinnt die erste.
// Punkte: Ansage genau getroffen zehn und fünf pro Stich, sonst minus fünf für jeden Stich daneben.
//
// Geheim: die Handkarten (view zeigt nur die eigenen, der Bildschirm keine). Der Rest des Stapels wird nicht gespeichert.
//
// Motion: Der Vorhang geht beim Start auf und fällt am Ende vor dem Endstand. Karten kommen vom Stapel in die Hand,
// fliegen auf ihren Platz, der Stich hebt die beste Karte, die Marke „Stich“ wandert, Punkte springen in die Tafel.

import { karte, zeichen, FARBEN, SONDER } from '../lib/angesagt-art.js';
import { zahl, cap, list, shuffle, ids, nameOf, put, later } from '../lib/bausteine.js';

export const meta = {
  name: 'Angesagt',
  description: 'Sag an, wie viele Stiche du machst. Punkte gibt es nur, wenn es genau stimmt.',
  players: [3, 6],
  options: [
    {
      id: 'laenge',
      label: 'Spiellänge',
      choices: [
        { value: 8, label: 'Acht Runden' },
        { value: 5, label: 'Fünf Runden' },
        { value: 0, label: 'Alle Karten' },
      ],
    },
    {
      id: 'sonder',
      label: 'Sonderkarten',
      choices: [
        { value: 1, label: 'Mit Sonderkarten' },
        { value: 0, label: 'Nur die vier Farben' },
      ],
    },
  ],
};

const HOECHSTE = 12;
const TREFFER = 10;
const PRO_STICH = 5;
const DANEBEN = 5;

const farbe = (c) => (FARBEN[c[0]] ? c[0] : null);
const wert = (c) => Number(c.slice(1));
const nextAfter = (s, id) => ids(s)[(ids(s).indexOf(id) + 1) % s.players.length];
const deck = (sonder) => [
  ...Object.keys(FARBEN).flatMap((f) => Array.from({ length: HOECHSTE }, (_, i) => f + (i + 1))),
  ...(sonder ? ['H1', 'H2', 'H3', 'L1', 'L2', 'L3', 'Z1', 'Z2', 'S1', 'S2'] : []),
];
const punkte = (ansage, stiche) => (ansage === stiche ? TREFFER + PRO_STICH * stiche : -DANEBEN * Math.abs(ansage - stiche));

/** Farbe, die bedient werden muss: die erste Farbkarte im Stich */
const verlangt = (trick) => trick.map((t) => farbe(t.c)).find(Boolean) ?? null;
/** Darf diese Karte jetzt gespielt werden? */
function erlaubt(c, hand, trick) {
  const f = verlangt(trick);
  return !f || !farbe(c) || farbe(c) === f || !hand.some((h) => farbe(h) === f);
}
/** Welcher Zug des Stichs gewinnt (Index) */
function bester(trick, trumpf) {
  const f = verlangt(trick);
  const rang = (t, i) => {
    if (t.c[0] === 'H') return 1000 + i;
    if (!farbe(t.c)) return -i;
    if (farbe(t.c) === trumpf) return 200 + wert(t.c);
    return farbe(t.c) === f ? 100 + wert(t.c) : 1;
  };
  return trick.reduce((b, t, i) => (rang(t, i) > rang(trick[b], b) ? i : b), 0);
}

// ---------- Server ----------

export function setup(players, options = {}) {
  const sonder = options.sonder !== 0;
  const alle = Math.floor((deck(sonder).length - 1) / players.length);
  const s = {
    players,
    sonder,
    rounds: Math.min(alle, [5, 8].includes(options.laenge) ? options.laenge : options.laenge === 0 ? alle : 8),
    round: 0,
    start: players[Math.floor(Math.random() * players.length)].id, // sagt zuerst an und spielt aus
    phase: 'ansage', // ansage | spiel | abrechnung | ende
    turn: null,
    trump: null, // offene Karte vom Stapel
    hands: {},
    bids: {},
    won: {},
    trick: [], // [{ p, c, neu }]: neu = geänderte Ansage beim Souffleur (-1, 0, 1)
    last: null, // letzter Stich { cards, winner, wert }, bleibt liegen, bis wieder ausgespielt wird
    totals: Object.fromEntries(players.map((p) => [p.id, 0])),
    gain: null, // Punkte der eben beendeten Runde
    seq: 0, // zählt Züge, gegen doppeltes Tippen
  };
  neueRunde(s);
  return s;
}

function neueRunde(s) {
  if (s.round) s.start = nextAfter(s, s.start);
  s.round++;
  const d = shuffle(deck(s.sonder));
  s.hands = Object.fromEntries(ids(s).map((id) => [id, d.splice(0, s.round)]));
  s.trump = d[0];
  s.bids = Object.fromEntries(ids(s).map((id) => [id, null]));
  s.won = Object.fromEntries(ids(s).map((id) => [id, 0]));
  Object.assign(s, { phase: 'ansage', turn: s.start, trick: [], last: null, gain: null });
}

export function action(s, { player, type, data }) {
  if (!ids(s).includes(player)) throw new Error('Du spielst nicht mit.');
  if (s.result || data?.at !== s.seq) return; // veraltet oder doppelt
  if (type === 'weiter') {
    if (s.phase !== 'abrechnung') return;
    s.seq++;
    neueRunde(s);
    return;
  }
  if (type !== 'ansagen' && type !== 'spielen') return;
  if ((type === 'ansagen') !== (s.phase === 'ansage')) return;
  if (player !== s.turn) throw new Error(`${nameOf(s, s.turn)} ist dran.`);

  if (type === 'ansagen') {
    if (!Number.isInteger(data.n) || data.n < 0 || data.n > s.round) throw new Error('So viele Stiche gibt es nicht.');
    s.bids[player] = data.n;
    s.seq++;
    s.turn = nextAfter(s, player);
    if (s.turn === s.start) s.phase = 'spiel';
    return;
  }

  const hand = s.hands[player];
  if (!hand.includes(data.c)) throw new Error('Diese Karte hast du nicht.');
  if (!erlaubt(data.c, hand, s.trick)) throw new Error(`Du musst ${FARBEN[verlangt(s.trick)]} bedienen.`);
  const zug = { p: player, c: data.c };
  if (data.c[0] === 'S') {
    zug.neu = [-1, 0, 1].includes(data.neu) ? data.neu : 0;
    if (s.bids[player] + zug.neu < 0) throw new Error('Weniger als null Stiche gehen nicht.');
    s.bids[player] += zug.neu;
  }
  s.hands[player] = hand.filter((c) => c !== data.c);
  s.trick.push(zug);
  s.last = null;
  s.seq++;
  if (s.trick.length < s.players.length) {
    s.turn = nextAfter(s, player);
    return;
  }
  const winner = s.trick[bester(s.trick, farbe(s.trump))].p;
  const n = 2 ** s.trick.filter((t) => t.c[0] === 'Z').length;
  s.won[winner] += n;
  s.last = { cards: s.trick, winner, wert: n };
  s.trick = [];
  s.turn = winner;
  if (!s.hands[winner].length) abrechnen(s);
}

function abrechnen(s) {
  s.gain = Object.fromEntries(ids(s).map((id) => [id, punkte(s.bids[id], s.won[id])]));
  for (const id of ids(s)) s.totals[id] += s.gain[id];
  s.phase = 'abrechnung';
  s.turn = null;
  if (s.round < s.rounds) return;
  s.phase = 'ende';
  const top = Math.max(...Object.values(s.totals));
  const best = s.players.filter((p) => s.totals[p.id] === top);
  const text =
    best.length === s.players.length ? `Unentschieden, alle haben ${punkteWort(top)}.`
      : best.length > 1 ? `${list(best.map((p) => p.name))} teilen sich den Sieg mit je ${punkteWort(top)}.`
        : `${best[0].name} gewinnt mit ${punkteWort(top)}.`;
  s.result = { winners: best.length === s.players.length ? [] : best.map((p) => p.id), text };
}

const minus = (n) => (n < 0 ? `minus ${zahl(-n)}` : zahl(n));
const punkteWort = (n) => `${minus(n)} Punkten`;
const stiche = (n) => (n === 1 ? 'ein Stich' : `${n ? zahl(n) : 'kein'} Stich${n ? 'e' : ''}`);

export function view(s, me) {
  const { hands, ...rest } = s;
  return { ...rest, hand: (me && hands[me]) || [] };
}
export const screen = (s) => view(s, null);
export const points = (s) => s.totals;

export function waitingFor(s) {
  if (s.result) return [];
  return s.phase === 'abrechnung' ? [nextAfter(s, s.start)] : [s.turn];
}

export function notices(s, before, player) {
  if (s.result) return [];
  if (s.phase === 'abrechnung') {
    return ids(s).map((id) => ({ to: id, text: `Runde ${zahl(s.round)} ist vorbei: ${s.gain[id] > 0 ? 'plus' : 'minus'} ${zahl(Math.abs(s.gain[id]))} Punkte.` }));
  }
  if (s.turn === player || (s.turn === before.turn && s.round === before.round && s.phase === before.phase)) return [];
  return [{ to: s.turn, text: s.phase === 'ansage' ? `Runde ${zahl(s.round)}: Sag deine Stiche an.` : 'Du bist dran.' }];
}

// ---------- Browser ----------

const REIHE = ['a', 'b', 'c', 'd', 'H', 'S', 'Z', 'L'];
const sortiert = (hand) => [...hand].sort((x, y) => REIHE.indexOf(x[0]) - REIHE.indexOf(y[0]) || wert(x) - wert(y));
const kartenName = (c) => (farbe(c) ? `${FARBEN[c[0]]} ${zahl(wert(c))}` : SONDER[c[0]]);
const WIRKUNG = {
  H: 'Schlägt alles. Liegen mehrere im Stich, gewinnt die letzte.',
  L: 'Verliert immer.',
  Z: 'Verliert, aber der Stich zählt doppelt.',
  S: 'Verliert, dafür darfst du deine Ansage um eins ändern.',
};

const lokal = new WeakMap();
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export const present = (el, s, game) => render(el, s, { ...game, tv: true });

export function render(el, s, game) {
  let root = el.querySelector(':scope > .an');
  if (!root || lokal.get(root)?.signal !== game.signal) {
    el.innerHTML = `<div class="an ${game.tv ? 'an-tv' : ''}" style="--n:${s.players.length}" data-n="${s.players.length}">
      <p class="status an-status" aria-live="polite"></p>
      <div class="buehne an-buehne">
        <div class="an-kopf"><div class="an-trumpf"></div><div class="an-lage"></div></div>
        <ol class="an-plaetze">${s.players.map((p) => `<li class="an-platz" data-id="${game.esc(p.id)}" style="--c:${game.color(p.id)}">
          <p class="an-name"><span>${game.esc(p.name)}</span></p>
          <div class="an-karte"></div>
          <dl class="an-zahlen"><div><dt>Soll</dt><dd class="an-will"></dd></div><div><dt>Hat</dt><dd class="an-hat"></dd></div></dl>
          <p class="an-punkte"><b class="num"></b><span class="an-plus num"></span></p>
        </li>`).join('')}</ol>
        <div class="an-vorhang" aria-hidden="true"><i></i><i></i></div>
        <div class="an-finale"></div>
      </div>
      ${game.tv ? '' : `<div class="an-hand" role="group" aria-label="Deine Karten"></div>
      <p class="an-hinweis"></p><div class="an-leiste"></div>
      ${s.sonder ? `<details class="an-regeln"><summary>Sonderkarten</summary><ul>${['H', 'L', 'Z', 'S'].map((k) => `<li><span class="an-k">${karte(`${k}1`)}</span><p><b>${SONDER[k]}</b> ${WIRKUNG[k]}</p></li>`).join('')}</ul></details>` : ''}`}
    </div>`;
    root = el.firstElementChild;
    const u = { signal: game.signal, wahl: null, ansage: null, sent: -1, seq: -1 };
    lokal.set(root, u);
    root.addEventListener('click', (e) => tippen(e, root), { signal: game.signal });
    let breit = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === breit) return;
      breit = innerWidth;
      handLegen(root, u);
    }, { signal: game.signal });
  }
  const u = lokal.get(root);
  if (u.seq !== s.seq) Object.assign(u, { seq: s.seq, sent: -1 });
  if (!s.hand.includes(u.wahl)) u.wahl = null;
  if (s.phase !== 'ansage') u.ansage = null;
  Object.assign(u, { s, game });
  zeichnen(root, u);
}

const dran = (s, game) => !game.tv && !game.result && s.turn === game.me;

function zeichnen(root, u) {
  const { s, game } = u;
  root.dataset.phase = s.phase;
  put(root.querySelector('.an-status'), statusHtml(s, game));
  kopf(root, s, game);
  const neu = plaetze(root, u);
  if (!game.tv) {
    hand(root, u);
    leiste(root, u);
  }
  vorhang(root, u, neu);
}

function statusHtml(s, game) {
  const n = (id) => game.esc(game.name(id));
  if (s.phase === 'ende') return 'Der Vorhang fällt.';
  if (s.phase === 'abrechnung') {
    const gut = ids(s).filter((id) => s.gain[id] > 0);
    return !gut.length ? 'Niemand hat es getroffen.' : gut.length === s.players.length ? 'Alle haben es getroffen.' : `Runde ${zahl(s.round)} ist vorbei.`;
  }
  const ich = dran(s, game);
  const text = s.phase === 'ansage' ? (ich ? 'Wie viele Stiche machst du?' : `${n(s.turn)} sagt an.`)
    : s.last ? (ich ? 'Dein Stich. Spiel aus.' : `${n(s.turn)} holt den Stich.`)
      : s.trick.length ? (ich ? 'Du bist dran.' : `${n(s.turn)} ist dran.`)
        : ich ? 'Du spielst aus.' : `${n(s.turn)} spielt aus.`;
  return `<span class="marker" style="color:${game.color(s.turn)}"></span>${text}`;
}

function kopf(root, s, game) {
  const f = farbe(s.trump);
  if (put(root.querySelector('.an-trumpf'), `<span class="an-k" role="img" aria-label="Aufgedeckt: ${kartenName(s.trump)}">${karte(s.trump)}</span>
    <p><small>Runde <span class="num">${s.round}</span> von <span class="num">${s.rounds}</span></small><b>${f ? `${zeichen(f)}${FARBEN[f]}` : 'Kein Trumpf'}</b><small>${f ? 'ist Trumpf' : 'in dieser Runde'}</small></p>`)) {
    bewege(root.querySelector('.an-trumpf .an-k'), [{ transform: 'perspective(500px) rotateY(90deg)' }, { transform: 'none' }], { duration: 380, delay: game.first ? 700 : 200 }, game);
  }
  const da = ids(s).filter((id) => s.bids[id] !== null);
  const summe = da.reduce((a, id) => a + s.bids[id], 0);
  const lage = da.length < s.players.length ? 'bisher' : summe > s.round ? 'Zu viel' : summe < s.round ? 'Zu wenig' : 'Geht auf';
  put(root.querySelector('.an-lage'), `<small>Angesagt</small><b><span class="num">${summe}</span> von <span class="num">${s.round}</span></b><small>${lage}</small>`);
}

/** Plätze: Karte im Stich, Ansage, Stiche, Punkte. Gibt zurück, wie viele Karten gerade ankamen. */
function plaetze(root, u) {
  const { s, game } = u;
  const cards = s.trick.length ? s.trick : (s.last?.cards ?? []);
  let k = 0;
  // Karten in der Reihenfolge des Ausspielens einfliegen lassen
  const reihe = [...cards.map((t) => t.p), ...ids(s).filter((id) => !cards.some((t) => t.p === id))];
  for (const id of reihe) {
    const li = root.querySelector(`.an-platz[data-id="${CSS.escape(id)}"]`);
    const t = cards.find((x) => x.p === id);
    const box = li.querySelector('.an-karte');
    const von = id === game.me && t ? root.querySelector(`.an-hand [data-c="${t.c}"]`)?.getBoundingClientRect() : null;
    if (put(box, t ? `<span class="an-k" role="img" aria-label="${kartenName(t.c)}">${karte(t.c)}</span>${t.neu ? `<span class="an-neu num">${t.neu > 0 ? '+1' : '−1'}</span>` : ''}` : '') && t) {
      fliegen(box.firstElementChild, von, k++ * 140, game);
    }
    li.classList.toggle('dran', !game.result && s.turn === id);
    li.classList.toggle('stich', s.last?.winner === id);
    li.classList.toggle('sieger', Boolean(game.result?.winners.includes(id)));
    wechsel(li.querySelector('.an-will'), s.bids[id] === null ? '–' : String(s.bids[id]), 0, game);
    wechsel(li.querySelector('.an-hat'), String(s.won[id]), k ? 420 : 0, game);
    li.classList.toggle('genau', Boolean(s.gain) && s.gain[id] > 0);
    put(li.querySelector('.an-punkte .num'), String(s.totals[id]).replace('-', '−'));
    const plus = li.querySelector('.an-plus');
    if (put(plus, s.gain ? (s.gain[id] > 0 ? `+${s.gain[id]}` : `−${-s.gain[id]}`) : '') && s.gain) {
      bewege(plus, [{ opacity: 0, transform: 'translateY(60%)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 700 + ids(s).indexOf(id) * 90 }, game);
    }
  }
  root.classList.toggle('fertig', !s.trick.length && Boolean(s.last));
  root.style.setProperty('--spaet', k ? '420ms' : '0ms');
  return k;
}

function wechsel(el, text, delay, game) {
  const alt = el.__html;
  if (put(el, text) && alt !== undefined) bewege(el, [{ transform: 'translateY(-45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay }, game);
}

function bewege(el, frames, opts, game) {
  if (!el || game.reducedMotion) return;
  const a = el.animate(frames, { easing: EASE, fill: 'backwards', ...opts });
  game.signal.addEventListener('abort', () => a.cancel(), { once: true });
}

function fliegen(el, von, delay, game) {
  if (game.reducedMotion) return;
  const r = el.getBoundingClientRect();
  const start = von?.width
    ? `translate(${von.left - r.left + (von.width - r.width) / 2}px, ${von.top - r.top + (von.height - r.height) / 2}px) scale(${von.width / r.width})`
    : 'translateY(-70%) rotate(-8deg) scale(1.15)';
  bewege(el, [{ transform: start, opacity: von ? 1 : 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 400, delay }, game);
}

// ---------- Hand ----------

function hand(root, u) {
  const { s, game } = u;
  const box = root.querySelector('.an-hand');
  const karten = sortiert(s.hand);
  const frisch = u.runde !== s.round;
  u.runde = s.round;
  for (const b of [...box.children]) if (!karten.includes(b.dataset.c)) b.remove();
  karten.forEach((c, i) => {
    let b = box.querySelector(`[data-c="${c}"]`);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'an-k an-meine';
      b.dataset.c = c;
      b.setAttribute('aria-label', kartenName(c));
      b.innerHTML = `<span>${karte(c)}</span>`;
      if (frisch) {
        const delay = (game.first ? 700 : 150) + i * Math.min(70, 700 / karten.length);
        bewege(b, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay }, game); // sonst liegt vorher ein leerer Rahmen da
        bewege(b.firstElementChild, [{ transform: 'translateY(-160%) rotate(6deg)' }, { transform: 'none' }], { duration: 380, delay }, game);
      }
    }
    if (box.children[i] !== b) box.insertBefore(b, box.children[i] ?? null);
    const ich = dran(s, game) && s.phase === 'spiel';
    const geht = ich && erlaubt(c, s.hand, s.trick);
    b.disabled = !geht;
    b.classList.toggle('nicht', ich && !geht);
    b.classList.toggle('wahl', u.wahl === c);
    b.setAttribute('aria-pressed', String(u.wahl === c));
  });
  handLegen(root, u);
}

/** Karten in Reihen legen. Der Platz richtet sich nach der Kartenzahl zu Beginn der Runde, damit darunter nichts rückt. */
function handLegen(root, u) {
  const box = root.querySelector('.an-hand');
  if (!box) return;
  const w = box.clientWidth;
  const breite = w < 600 ? 64 : 92;
  const pro = Math.max(1, Math.floor((w - breite) / (breite * 0.58)) + 1);
  const n = u.s.phase === 'ansage' || u.s.phase === 'spiel' ? u.s.round : 0;
  const reihen = Math.ceil(n / pro);
  const je = Math.max(1, Math.ceil(n / Math.max(1, reihen)));
  const schritt = Math.min(breite + 6, je > 1 ? (w - breite) / (je - 1) : 0);
  const hoch = breite * 1.5;
  box.style.setProperty('--w', `${breite}px`);
  box.style.height = n ? `${hoch + (reihen - 1) * hoch * 0.62 + 14}px` : '0px';
  [...box.children].forEach((b, i) => {
    b.style.setProperty('--x', `${(i % je) * schritt}px`);
    b.style.setProperty('--y', `${Math.floor(i / je) * hoch * 0.62 + 14}px`);
  });
}

function leiste(root, u) {
  const { s, game } = u;
  const box = root.querySelector('.an-leiste');
  const ich = dran(s, game);
  const warte = u.sent === s.seq;
  const art = s.phase === 'ansage' ? 'ansage' : s.phase === 'spiel' ? 'spiel' : s.phase;
  if (u.leiste !== `${art}${s.round}`) {
    u.leiste = `${art}${s.round}`;
    box.dataset.art = art;
    box.innerHTML =
      art === 'ansage'
        ? `<div class="an-wahl" role="group" aria-label="Stiche ansagen">${Array.from({ length: s.round + 1 }, (_, i) => `<button type="button" data-n="${i}">${i}</button>`).join('')}</div><button type="button" class="btn primary" data-los="ansagen">Ansagen</button>`
        : art === 'spiel'
          ? '<div class="an-souffleur" role="group" aria-label="Ansage ändern"><button type="button" data-neu="-1">−1</button><button type="button" data-neu="0">So lassen</button><button type="button" data-neu="1">+1</button></div><button type="button" class="btn primary" data-los="spielen">Ausspielen</button>'
          : art === 'abrechnung' ? '<button type="button" class="btn primary" data-los="weiter">Nächste Runde</button>' : '';
  }
  const los = box.querySelector('[data-los]');
  let hinweis = '';
  if (art === 'ansage') {
    const wahl = s.bids[game.me] ?? u.ansage;
    for (const b of box.querySelectorAll('[data-n]')) {
      b.disabled = !ich || warte;
      b.classList.toggle('an', Number(b.dataset.n) === wahl);
      b.setAttribute('aria-pressed', String(Number(b.dataset.n) === wahl));
    }
    los.disabled = !ich || warte || u.ansage === null;
    hinweis = s.bids[game.me] !== null ? `Du hast ${stiche(s.bids[game.me])} angesagt.` : ich ? 'Es muss am Ende genau stimmen.' : 'Schau dir deine Karten schon an.';
  } else if (art === 'spiel') {
    const souffleur = u.wahl?.[0] === 'S';
    box.classList.toggle('souffleur', souffleur);
    for (const b of box.querySelectorAll('[data-neu]')) b.disabled = !ich || warte || !souffleur || s.bids[game.me] + Number(b.dataset.neu) < 0;
    los.disabled = !ich || warte || !u.wahl || souffleur;
    const f = verlangt(s.trick);
    hinweis = u.wahl ? (farbe(u.wahl) ? `${cap(kartenName(u.wahl))}.` : `${SONDER[u.wahl[0]]}: ${WIRKUNG[u.wahl[0]]}`)
      : ich ? (f && s.hand.some((c) => farbe(c) === f) ? `${FARBEN[f]} ist verlangt.` : f ? `${FARBEN[f]} hast du nicht, alles geht.` : 'Tipp eine Karte an.') : '';
  } else if (los) los.disabled = warte;
  put(root.querySelector('.an-hinweis'), hinweis);
}

function tippen(e, root) {
  const b = e.target.closest('button');
  const u = lokal.get(root);
  if (!b || b.disabled || !u) return;
  const { s, game } = u;
  const schicken = async (type, data) => {
    if (u.sent === s.seq) return;
    u.sent = s.seq;
    leiste(root, u);
    if ((await game.send(type, { at: s.seq, ...data })) === false && u.sent === s.seq) {
      u.sent = -1;
      leiste(root, u);
    }
  };
  if (b.dataset.c) {
    if (u.wahl === b.dataset.c && b.dataset.c[0] !== 'S') return void schicken('spielen', { c: u.wahl }); // zweites Tippen spielt aus
    u.wahl = u.wahl === b.dataset.c ? null : b.dataset.c;
    hand(root, u);
    leiste(root, u);
  } else if (b.dataset.n) {
    u.ansage = Number(b.dataset.n);
    leiste(root, u);
  } else if (b.dataset.neu) schicken('spielen', { c: u.wahl, neu: Number(b.dataset.neu) });
  else if (b.dataset.los === 'ansagen') schicken('ansagen', { n: u.ansage });
  else if (b.dataset.los === 'spielen') schicken('spielen', { c: u.wahl });
  else if (b.dataset.los === 'weiter') schicken('weiter', {});
}

// ---------- Vorhang ----------

function vorhang(root, u, neu) {
  const { s, game } = u;
  const v = root.querySelector('.an-vorhang');
  if (!game.result) {
    if (!game.first || game.reducedMotion || u.auf) return;
    u.auf = true;
    [...v.children].forEach((i, k) => bewege(i, [{ transform: 'none' }, { transform: `translateX(${k ? 101 : -101}%)` }], { duration: 900, delay: 180, easing: 'cubic-bezier(.6,0,.2,1)' }, game));
    return;
  }
  if (u.zu) return;
  u.zu = true;
  const schluss = () => {
    const order = [...s.players].sort((a, b) => s.totals[b.id] - s.totals[a.id]);
    root.querySelector('.an-finale').innerHTML = `<h3>Endstand</h3><ol>${order.map((p, i) => `<li class="${game.result.winners.includes(p.id) ? 'won' : ''}" style="--c:${game.color(p.id)};--i:${order.length - 1 - i}">
      <span class="num">${1 + order.findIndex((q) => s.totals[q.id] === s.totals[p.id])}</span><span class="an-wer">${game.esc(p.name)}</span><b class="num">${String(s.totals[p.id]).replace('-', '−')}</b></li>`).join('')}</ol>`;
    root.classList.add('zu');
  };
  if (game.first || game.reducedMotion) schluss();
  else later(game, schluss, neu ? 2400 : 600); // erst den letzten Stich und die Punkte sehen
}

export const style = `
  .an { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; min-width: 0; }
  #game .an .an-status { min-height: calc(2.3em + 20px); padding-block: 10px; }
  .an-buehne { position: relative; overflow: clip; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding-block: 14px; }
  .an-k { position: relative; display: block; flex: none; aspect-ratio: 2 / 3; border: max(2px, calc(var(--w) * .035)) solid #fff; background: #fff; box-shadow: 0 0 0 1.5px #0c0c0c; width: var(--w); }
  .an-k svg { display: block; width: 100%; height: 100%; }

  .an-kopf { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .an-trumpf { --w: 44px; display: flex; align-items: center; gap: 12px; min-width: 0; }
  .an-kopf :is(p, .an-lage) { display: grid; min-width: 0; line-height: 1.3; }
  .an-lage { flex: none; text-align: right; min-width: 6em; }
  .an-kopf small { font-size: var(--t-sm); font-weight: 600; }
  .an-kopf b { display: flex; align-items: center; gap: .3em; font: var(--fett) var(--t-lg) / 1.25 var(--font-display); text-transform: uppercase; white-space: nowrap; }
  .an-lage b { justify-content: flex-end; }
  .an-kopf b svg { flex: none; width: 1.1em; height: 1.1em; outline: 2px solid #fff; }

  /* Plätze: jeder in seiner Farbe, fest in der Sitzreihenfolge */
  .an-plaetze { --w: clamp(44px, 14vw, 68px); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; margin-inline: -10px; }
  .an[data-n="4"] .an-plaetze { --w: clamp(34px, 10.5vw, 68px); grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .an[data-n="4"] .an-platz { gap: 5px 3px; padding-inline: 5px; }
  .an-platz { position: relative; display: grid; grid-template: "name name" auto "karte zahlen" auto "punkte punkte" auto / var(--w) minmax(0, 1fr); justify-content: center; align-content: start; gap: 5px 6px; min-width: 0; padding: 6px 7px; background: var(--c); color: #fff; outline: 2px solid #fff; outline-offset: -2px; }
  .an-platz.dran { background: #fff; color: #0c0c0c; outline: 5px solid var(--c); outline-offset: -5px; box-shadow: 0 0 0 3px #fff; z-index: 1; }
  .an-name { grid-area: name; min-width: 0; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; padding-inline: 2px; }
  .an-name span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .an-karte { grid-area: karte; position: relative; width: var(--w); aspect-ratio: 2 / 3; box-shadow: inset 0 0 0 2px; }
  .an-karte .an-k svg { transition: opacity 260ms ease-out var(--spaet, 0ms); }
  .an.fertig .an-platz:not(.stich) .an-k svg { opacity: .4; }
  .an-platz.stich .an-k { box-shadow: 0 0 0 4px #fff; z-index: 1; }
  .an-platz.stich.dran .an-k { box-shadow: 0 0 0 4px #0c0c0c; }
  .an-neu { position: absolute; z-index: 2; right: -5px; bottom: -5px; padding: 0 .3em; background: #0c0c0c; color: #fff; outline: 2px solid #fff; line-height: 1.4; }
  .an-zahlen { grid-area: zahlen; display: grid; align-content: space-evenly; gap: 2px; min-width: 0; text-align: center; }
  .an-zahlen dt { font-size: var(--t-sm); font-weight: 700; line-height: 1.2; }
  .an-zahlen dd { font: var(--fett) var(--t-lg) / 1.15 var(--font-display); }
  .an-punkte { grid-area: punkte; display: flex; justify-content: space-between; align-items: center; min-height: 1.6rem; padding-inline: 2px; }
  .an-punkte .num { font-size: var(--t-md); font-weight: var(--fett); line-height: 1.2; }
  .an-punkte .an-plus { padding: 0 .3em; font-size: var(--t-base); line-height: 1.4; box-shadow: inset 0 0 0 2px; }
  .an-plus:empty { visibility: hidden; }
  .an-platz.genau .an-plus { background: #fff; color: #0c0c0c; box-shadow: none; }

  /* Hand: Karten überlappen, die gewählte hebt sich */
  .an-hand { position: relative; min-width: 0; }
  .an-meine { appearance: none; position: absolute; left: 0; top: 0; padding: 0; cursor: pointer; transform: translate(var(--x), var(--y)); transition: transform 280ms ${EASE}; }
  .an-meine span { display: block; height: 100%; }
  .an-meine:disabled { cursor: default; }
  .an-meine.nicht span { opacity: .3; }
  .an-meine.wahl { transform: translate(var(--x), calc(var(--y) - 12px)); box-shadow: 0 0 0 4px #0c0c0c; }
  .an-meine:active:not(:disabled) span { transform: scale(.96); }
  @media (hover: hover) { .an-meine:hover:not(:disabled, .wahl) { transform: translate(var(--x), calc(var(--y) - 6px)); } }
  .an-hinweis { min-height: 2.6em; line-height: 1.3; font-weight: 700; }
  .an-leiste { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .an-leiste .btn { min-height: 56px; font: var(--fett) var(--t-lg) / 1.15 var(--font-display); text-transform: uppercase; }
  .an-leiste .btn:active:not(:disabled) { transform: scale(.98); }
  .an-wahl { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 3px; }
  .an-souffleur { display: grid; grid-template-columns: 1fr 1.4fr 1fr; gap: 3px; visibility: hidden; }
  .an-leiste[data-art="spiel"] > * { grid-area: 1 / 1; }
  .souffleur > .an-souffleur { visibility: visible; }
  .souffleur > .btn { visibility: hidden; }
  :is(.an-wahl, .an-souffleur) button { appearance: none; min-height: 48px; padding: 0; border: 3px solid var(--ink); border-radius: 0; background: #fff; color: var(--ink); font: var(--fett) var(--t-md) / 1.2 var(--font-display); cursor: pointer; }
  .an-souffleur button { min-height: 56px; }
  :is(.an-wahl, .an-souffleur) button:active:not(:disabled) { transform: scale(.96); }
  :is(.an-wahl, .an-souffleur) button:disabled { border-color: var(--hairline); color: var(--muted); cursor: default; }
  .an-wahl button.an { background: var(--p1); border-color: var(--p1); color: #fff; }

  .an-regeln ul { --w: 44px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 12px; padding-top: 12px; }
  .an-regeln li { display: flex; align-items: center; gap: 12px; }
  .an-regeln p { min-width: 0; line-height: 1.35; }
  .an-regeln b { display: block; font: var(--fett) var(--t-base) / 1.4 var(--font-display); text-transform: uppercase; }

  /* Vorhang: zwei Hälften mit Falten, davor der Endstand */
  .an-vorhang { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  .an-vorhang i { position: absolute; top: 0; bottom: 0; width: 50.2%; transform: translateX(-101%); background: repeating-linear-gradient(90deg, #dc1f0f 0 26px, #0c0c0c 26px 32px); }
  .an-vorhang i:first-child { left: 0; }
  .an-vorhang i:last-child { right: 0; transform: translateX(101%); }
  .an.zu .an-vorhang i { transform: none; transition: transform 700ms cubic-bezier(.6,0,.2,1); }
  .an-finale { position: absolute; inset: 0; z-index: 4; display: none; align-content: center; gap: 8px; padding: 16px; }
  .an.zu .an-finale { display: grid; grid-template-columns: minmax(0, 1fr); }
  .an.zu :is(.an-kopf, .an-plaetze) { visibility: hidden; transition: visibility 0s 700ms; }
  .an-finale h3 { justify-self: start; padding: 0 .4em; background: #fff; color: #0c0c0c; font: var(--fett) var(--t-lg) / 1.5 var(--font-display); text-transform: uppercase; }
  .an-finale ol { display: grid; gap: 3px; }
  .an-finale li { display: grid; grid-template-columns: 1.2em minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 1px 12px; background: var(--c); color: #fff; outline: 2px solid #fff; outline-offset: -2px; font: var(--fett) var(--t-md) / 1.5 var(--font-display); text-transform: uppercase; }
  .an-finale :is(.num, b) { font-weight: var(--fett); }
  .an-finale li.won { background: #fff; color: #0c0c0c; outline: 5px solid var(--c); outline-offset: -5px; font-size: var(--t-xl); }
  .an-wer { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .an.zu .an-finale :is(li, h3) { animation: an-auf 420ms ${EASE} both; animation-delay: calc(650ms + var(--i, 0) * 110ms); }
  @keyframes an-auf { from { opacity: 0; transform: translateY(24px); } }

  @media (min-width: 880px) {
    .an-plaetze, .an[data-n="4"] .an-plaetze { --w: clamp(52px, 6vw, 84px); grid-template-columns: repeat(var(--n), minmax(0, 1fr)); margin-inline: 0; }
    .an-trumpf { --w: 60px; }
    .an-leiste { max-width: 560px; }
  }

  /* Bildschirm: alle nebeneinander, große Karten */
  .an-tv { gap: 1.2rem; }
  .an-tv .an-buehne { gap: 1.5rem; }
  .an-tv .an-trumpf { --w: 5rem; gap: 1.2rem; }
  .an-tv .an-kopf b { font-size: var(--t-2xl); }
  .an-tv .an-kopf small { font-size: var(--t-md); }
  .an-tv .an-plaetze, .an-tv[data-n] .an-plaetze { --w: 7.2rem; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); margin-inline: 0; }
  .an-tv .an-platz { gap: .5rem .6rem; padding: .6rem .7rem; grid-template-columns: var(--w) minmax(0, 4.6rem); }
  .an-tv .an-name { font-size: var(--t-lg); }
  .an-tv .an-zahlen dt { font-size: var(--t-base); }
  .an-tv .an-zahlen dd { font-size: var(--t-3xl); }
  .an-tv .an-punkte { min-height: 2.6rem; }
  .an-tv .an-punkte .num { font-size: var(--t-xl); }
  .an-tv .an-punkte .an-plus { font-size: var(--t-lg); }
  .an-tv .an-finale li { font-size: var(--t-lg); }
  .an-tv .an-finale li.won { font-size: var(--t-2xl); }

  @media (prefers-reduced-motion: reduce) {
    .an *, .an *::before { animation: none !important; transition: none !important; }
  }
`;
