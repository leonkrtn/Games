// Sperrwort: zwei gegen zwei (oder drei Zweierteams). Eine Person erklärt laut, die andere rät. Die anderen Teams sehen
// die Karte auch und drücken auf „Gesperrt“, wenn ein verbotenes Wort fällt. Auf dem Bildschirm steht das Wort nie.
import { KARTEN, karte } from '../lib/tabu-woerter.js';
import { cap, later, list, nameOf, put, shuffle, zahl } from '../lib/bausteine.js';
import { textWidth } from '../lib/anton.js';

export const meta = {
  name: 'Sperrwort',
  description: 'Erklärt Begriffe, ohne die verbotenen Wörter zu sagen. Das Team, das mehr errät, gewinnt.',
  players: [4, 6],
  zahlen: [4, 6], // immer Zweierteams
  options: [
    { id: 'woerter', label: 'Verbotene Wörter pro Karte', choices: [{ value: 5, label: 'Fünf' }, { value: 4, label: 'Vier' }, { value: 3, label: 'Drei' }] },
    { id: 'zeit', label: 'Zeit pro Runde', choices: [{ value: 60, label: '60 Sekunden' }, { value: 45, label: '45 Sekunden' }, { value: 90, label: '90 Sekunden' }] },
    { id: 'runden', label: 'Jede Person erklärt', choices: [{ value: 2, label: 'Zweimal' }, { value: 1, label: 'Einmal' }, { value: 3, label: 'Dreimal' }] },
    {
      id: 'stapel',
      label: 'Begriffe',
      choices: [
        { value: 'alle', label: 'Gemischt' },
        { value: 'alltag', label: 'Alltag und Dinge' },
        { value: 'film', label: 'Filme und Musik' },
        { value: 'promis', label: 'Promis' },
        { value: 'internet', label: 'Internet und Jugendsprache' },
      ],
    },
  ],
};

const STAPEL = { alle: ['alltag', 'filme', 'musik', 'promis', 'internet'], alltag: ['alltag'], film: ['filme', 'musik'], promis: ['promis'], internet: ['internet'] };
const VORLAUF = 3000; // „drei, zwei, eins“ nach dem Tippen auf Los
const GRACE = 900; // Züge, die beim Ablauf noch unterwegs sind, gelten
const SPAET = 5000; // so lange kann „Gesperrt“ eine gerade als richtig gezählte Karte noch zurückholen
const ARTEN = ['richtig', 'weiter', 'tabu'];

// ---------- Regeln ----------

/** Wer im Zug n erklärt und rät: Die Teams wechseln sich ab, im Team ebenso */
export function paar(s, n = s.zug) {
  const t = n % s.teams.length;
  const i = Math.floor(n / s.teams.length) % 2;
  return { t, erklaert: s.teams[t][i], raet: s.teams[t][1 - i] };
}
export const zuege = (s) => s.teams.length * 2 * s.runden;
const teamVon = (s, id) => s.teams.findIndex((t) => t.includes(id));
const punkte = (karten) => karten.filter((k) => k.art === 'richtig').length;

function teilen(players) {
  const ids = shuffle(players.map((p) => p.id));
  return Array.from({ length: ids.length / 2 }, (_, i) => ids.slice(i * 2, i * 2 + 2));
}

export function setup(players, options = {}) {
  const deck = shuffle((STAPEL[options.stapel] ?? STAPEL.alle).flatMap((k) => KARTEN[k].map((_, i) => `${k}-${i}`))).slice(0, 300);
  return {
    players,
    woerter: options.woerter ?? 5,
    zeit: options.zeit ?? 60,
    runden: options.runden ?? 2,
    phase: 'teams', // teams → bereit → erklaeren → bereit … → schluss → Ergebnis
    teams: teilen(players),
    mischen: 0, // wie oft neu gemischt wurde
    zug: 0,
    deck,
    nr: 0, // die wievielte Karte gerade liegt
    start: 0,
    ende: 0,
    karten: [], // dieser Zug: { id, art, at }
    letzter: null, // der vorige: { zug, karten }
    punkte: Array(players.length / 2).fill(0),
  };
}

function beenden(s) {
  // Die Karte, die noch lag, steht mit in der Liste: War sie doch noch rechtzeitig, können die anderen sie geben
  s.letzter = { zug: s.zug, karten: [...s.karten.map(({ id, art }) => ({ id, art })), { id: s.deck[s.nr % s.deck.length], art: 'offen' }] };
  s.nr++;
  s.karten = [];
  s.zug++;
  s.phase = s.zug >= zuege(s) ? 'schluss' : 'bereit';
}

export function tick(s, now) {
  if (s.phase === 'erklaeren' && now >= s.ende + GRACE) beenden(s);
}

const punktText = (n) => (n === 1 ? 'einem Punkt' : `${zahl(n)} Punkten`);
function ergebnis(s) {
  const top = Math.max(...s.punkte);
  const beste = s.teams.filter((_, i) => s.punkte[i] === top);
  const namen = (t) => list(t.map((id) => nameOf(s, id)));
  if (!top) return { winners: [], text: 'Niemand hat einen Begriff erraten.' };
  if (beste.length === s.teams.length) return { winners: [], text: `Unentschieden, ${s.teams.length === 2 ? 'beide' : 'alle'} Teams haben ${top === 1 ? 'einen Punkt' : `${zahl(top)} Punkte`}.` };
  if (beste.length > 1) return { winners: beste.flat(), text: `${beste.map(namen).join(' sowie ')} teilen sich den Sieg mit je ${punktText(top)}.` };
  const zwei = s.teams.length === 2 && ` zu ${zahl(Math.min(...s.punkte))}`;
  return { winners: beste[0], text: `${namen(beste[0])} gewinnen ${zwei ? zahl(top) + zwei : `mit ${punktText(top)}`}.` };
}

export function action(s, { player, type, data }) {
  if (s.result) return;
  const team = teamVon(s, player);
  if (team < 0) throw new Error('Du spielst nicht mit.');
  const p = paar(s);

  if (type === 'mischen' || type === 'tauschen' || type === 'anfangen') {
    if (s.phase !== 'teams') return;
    if (type === 'anfangen') {
      s.phase = 'bereit';
    } else if (type === 'mischen') {
      const vorher = JSON.stringify(s.teams.map((t) => [...t].sort()).sort());
      for (let i = 0; i < 20; i++) {
        s.teams = teilen(s.players);
        if (JSON.stringify(s.teams.map((t) => [...t].sort()).sort()) !== vorher) break;
      }
      s.mischen++;
    } else {
      const [a, b] = Array.isArray(data) ? data : [];
      const [x, y] = [teamVon(s, a), teamVon(s, b)];
      if (x < 0 || y < 0 || a === b) throw new Error('Diese beiden lassen sich nicht tauschen.');
      s.teams = s.teams.map((t) => t.map((id) => (id === a ? b : id === b ? a : id)));
      s.mischen++;
    }
    return;
  }

  if (type === 'los') {
    if (s.phase !== 'bereit' || data !== s.zug) return;
    if (player !== p.erklaert) throw new Error(`${nameOf(s, p.erklaert)} erklärt.`);
    s.phase = 'erklaeren';
    s.start = Date.now() + VORLAUF;
    s.ende = s.start + s.zeit * 1000;
    s.karten = [];
    return;
  }

  // Karte Nummer data ist richtig, übersprungen oder tabu. Ein Tipp auf eine Karte, die schon weg ist, zählt nicht.
  if (ARTEN.includes(type)) {
    if (s.phase !== 'erklaeren') return;
    const now = Date.now();
    if (now < s.start - 400 || now >= s.ende + GRACE) return;
    if (type === 'tabu' ? team === p.t : player !== p.erklaert) throw new Error(type === 'tabu' ? 'Das drücken die anderen.' : 'Du erklärst gerade nicht.');
    if (data === s.nr) {
      s.karten.push({ id: s.deck[s.nr % s.deck.length], art: type, at: now });
      if (type === 'richtig') s.punkte[p.t]++;
      s.nr++;
    } else if (type === 'tabu' && data === s.nr - 1) {
      const k = s.karten.at(-1);
      if (k?.art !== 'richtig' || now - k.at > SPAET) return;
      k.art = 'tabu';
      s.punkte[p.t]--;
    }
    return;
  }

  // Nach dem Zug können die anderen Teams berichtigen: vertippt oder knapp nach der Zeit
  if (type === 'berichtigen') {
    if (!s.letzter || !['bereit', 'schluss'].includes(s.phase) || data?.zug !== s.letzter.zug) return;
    const { t } = paar(s, s.letzter.zug);
    if (team === t) throw new Error('Berichtigen können nur die anderen.');
    const k = s.letzter.karten[data.i];
    if (!k || typeof data.richtig !== 'boolean' || (k.art === 'richtig') === data.richtig) return;
    k.art = data.richtig ? 'richtig' : 'weiter';
    s.punkte[t] += data.richtig ? 1 : -1;
    return;
  }

  if (type === 'endstand') {
    if (s.phase !== 'schluss') return;
    s.result = ergebnis(s);
  }
}

const lesbar = (s, id) => {
  const k = karte(id);
  return { wort: k.wort, tabu: k.tabu.slice(0, s.woerter) };
};

export function view(s, me) {
  const { deck, karten, letzter, ...rest } = s;
  const p = s.phase === 'erklaeren' ? paar(s) : null;
  const team = me ? teamVon(s, me) : -1;
  const erklaert = Boolean(p && me && me === p.erklaert);
  const passtAuf = Boolean(p && team >= 0 && team !== p.t);
  const ab = (n) => lesbar(s, deck[(s.nr + n) % deck.length]);
  return {
    ...rest,
    // Wer erklärt, hat die nächsten Karten schon im Handy: So liegt nach dem Tippen sofort die nächste da
    stapel: erklaert ? [ab(0), ab(1), ab(2)] : passtAuf ? [ab(0)] : null,
    // Während des Zuges sieht man Wörter erst, wenn sie erraten sind (sonst könnte das Team spicken)
    karten: karten.map((k) => ({ art: k.art, wort: k.art === 'richtig' || erklaert || passtAuf ? karte(k.id).wort : null })),
    letzter: letzter && { zug: letzter.zug, karten: letzter.karten.map((k) => ({ art: k.art, wort: karte(k.id).wort })) },
  };
}
export const screen = (s) => view(s, null);
export const points = (s) => Object.fromEntries(s.teams.flatMap((t, i) => t.map((id) => [id, s.punkte[i]])));

export function waitingFor(s) {
  if (s.phase === 'bereit' || s.phase === 'erklaeren') return [paar(s).erklaert];
  return s.players.map((p) => p.id);
}
export function notices(s, before, player) {
  if (s.phase === 'bereit' && (before.phase !== 'bereit' || before.zug !== s.zug)) {
    const { erklaert, raet } = paar(s);
    return [
      { to: erklaert, text: `Du erklärst gleich, ${nameOf(s, raet)} rät.` },
      { to: raet, text: `${nameOf(s, erklaert)} erklärt gleich, du rätst.` },
    ].filter((n) => n.to !== player);
  }
  return [];
}

// ---------- Anzeige ----------

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

const breite = (t) => textWidth(String(t).toUpperCase());
/** Zeile in Anton, die ihre Breite füllt: --w rechnet lib/anton.js aus, die Größe macht CSS (cqw) */
const zeile = (text, game, cls = '') => `<span class="tb-zeile ${cls}" style="--w:${(breite(text) * 1.02).toFixed(2)}">${game.esc(text)}</span>`;

/** Lange Begriffe auf bis zu drei Zeilen verteilen, möglichst gleich breit */
export function zeilen(wort) {
  const teile = wort.split(' ');
  if (teile.length === 1 || breite(wort) < 5.2) return [wort];
  let beste = null;
  const n = teile.length;
  for (let mask = 1; mask < 1 << (n - 1); mask++) {
    const z = [[teile[0]]];
    for (let i = 1; i < n; i++) (mask >> (i - 1)) & 1 ? z.push([teile[i]]) : z.at(-1).push(teile[i]);
    if (z.length > 3) continue;
    const texte = z.map((t) => t.join(' '));
    const w = Math.max(...texte.map(breite)) + z.length * 0.35;
    if (!beste || w < beste.w) beste = { w, texte };
  }
  return beste.texte;
}

const HAKEN = '<svg class="tb-zeichen" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10.500L8 15.500L17 5" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
const KREUZ = '<svg class="tb-zeichen" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4L16 16M16 4L4 16" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
const STRICH = '<svg class="tb-zeichen" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10H17" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
const ZEICHEN = { richtig: HAKEN, tabu: KREUZ, weiter: STRICH, offen: STRICH };
const ART = { richtig: 'Erraten', tabu: 'Gesperrt', weiter: 'Weiter', offen: 'Zeit um' };

const karteHtml = (k, game) => {
  const z = zeilen(k.wort);
  const w = Math.max(...z.map(breite)) * 1.02;
  return `<div class="tb-wort" style="--w:${w.toFixed(2)};--z:${z.length}">${z.map((t) => `<span>${game.esc(t)}</span>`).join('')}</div>
    <ul class="tb-verboten" aria-label="Verboten" style="--n:${k.tabu.length}">${k.tabu
      .map((t, i) => `<li style="--i:${i};--w:${(breite(t) * 1.02).toFixed(2)}"><span>${game.esc(t)}</span></li>`)
      .join('')}</ul>`;
};

let ton = null;
/** Hupe: Ohne Erlaubnis oder im Lautlos-Modus bleibt sie einfach still */
function hupe(tiefe, dauer) {
  try {
    ton ??= new AudioContext();
    ton.resume?.();
    const t = ton.currentTime;
    const laut = ton.createGain();
    laut.gain.setValueAtTime(0.16, t);
    laut.gain.setValueAtTime(0.16, t + dauer - 0.05);
    laut.gain.linearRampToValueAtTime(0, t + dauer);
    laut.connect(ton.destination);
    for (const f of [tiefe, tiefe * 1.06]) {
      const o = ton.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(laut);
      o.start(t);
      o.stop(t + dauer);
    }
  } catch {}
}

const lokal = new WeakMap(); // pro Partie (game.signal): was nur dieses Gerät weiß

export function render(el, s, game) {
  let u = lokal.get(game.signal);
  if (!u) lokal.set(game.signal, (u = { offen: 0, wahl: null, kette: Promise.resolve(), geholt: 0, zahl: null }));
  u.game = game;
  u.s = s;
  const tv = Boolean(game.tv);
  let root = el.querySelector(':scope > .tb');
  if (!root) {
    el.innerHTML = `<div class="tb ${tv ? 'tb-tv' : ''}" data-teams="${s.teams.length}"><ol class="tb-stand" aria-label="Punkte"></ol><div class="tb-feld"></div></div>`;
    root = el.firstElementChild;
    const uhr = setInterval(() => laufen(root, u), 100);
    game.signal.addEventListener('abort', () => clearInterval(uhr), { once: true });
  }
  const phase = s.result ? 'ende' : s.phase;
  root.dataset.phase = phase;

  stand(root.firstElementChild, s, game);
  const feld = root.lastElementChild;
  const key = phase === 'erklaeren' || phase === 'bereit' ? `${phase}-${s.zug}` : phase;
  const neu = feld.dataset.key !== key;
  if (neu) {
    const vorher = feld.dataset.key;
    feld.dataset.key = key;
    u.offen = 0;
    u.nr = null;
    u.zahl = null;
    feld.__html = null;
    feld.innerHTML = BAUEN[phase](s, game);
    // Der eigene Zug läuft: Die Karte gehört ganz aufs Handy, auch wenn man gerade oben oder unten auf der Seite ist
    if (!tv && phase === 'erklaeren' && innerWidth < 880) hin(root, game);
    if (vorher && !tv && (phase === 'bereit' || phase === 'schluss') && innerWidth < 880) hin(root, game);
    if (vorher?.startsWith('erklaeren')) {
      navigator.vibrate?.([120, 60, 240]);
      if (tv || paar(s, s.zug - 1).erklaert === game.me) hupe(150, 0.7);
    }
  }
  if (phase === 'teams') teams(feld, s, game, u);
  if (phase === 'erklaeren') erklaeren(feld, s, game, u);
  if (phase === 'bereit' || phase === 'schluss' || phase === 'ende') rueckblick(feld, s, game);
  laufen(root, u);
}

/** Zum Spielfeld gleiten (selbst gerechnet: weiches scrollTo bricht direkt nach einem Tipp manchmal ab) */
function hin(root, game) {
  const von = scrollY;
  const weg = Math.max(0, von + root.getBoundingClientRect().top) - von;
  if (Math.abs(weg) < 8) return;
  if (game.reducedMotion) return scrollTo(0, von + weg);
  const t0 = performance.now();
  const schritt = (t) => {
    const x = Math.min(1, (t - t0) / 320);
    scrollTo(0, von + weg * (1 - (1 - x) ** 3));
    if (x < 1 && !game.signal.aborted) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

// Stand: pro Team ein Feld aus den Farben der beiden, die Punkte daneben. Der Balken darunter wandert zum Team, das dran ist.
function stand(ol, s, game) {
  if (s.phase === 'teams') {
    if (!ol.hidden) ol.hidden = true;
    return;
  }
  ol.hidden = false;
  put(ol, `${s.teams
    .map((t, i) => `<li data-team="${i}"><span class="tb-wer">${t
      .map((id) => `<span style="--c:${game.color(id)};--w:${(breite(game.name(id)) * 1.02).toFixed(2)}"><b>${game.esc(game.name(id))}</b></span>`)
      .join('')}</span><span class="tb-punkte num"></span></li>`)
    .join('')}<li class="tb-dran" aria-hidden="true"></li>`);
  const dran = s.phase === 'schluss' || s.result ? -1 : paar(s).t;
  s.teams.forEach((_, i) => {
    const li = ol.children[i];
    li.classList.toggle('dran', i === dran);
    const z = li.lastElementChild;
    const alt = game.prev?.punkte?.[i];
    if (z.textContent === String(s.punkte[i])) return;
    z.textContent = s.punkte[i];
    if (alt !== undefined && alt !== s.punkte[i] && !game.reducedMotion) {
      z.animate([{ transform: `translateY(${alt < s.punkte[i] ? 60 : -60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });
  ol.style.setProperty('--dran', Math.max(0, dran));
  ol.classList.toggle('keiner', dran < 0);
}

const verb = (id, game, du, er) => (id === game.me ? `Du ${du}` : `${game.esc(game.name(id))} ${er}`);

const BAUEN = {
  teams: (s, game) => `
    <section class="buehne tb-teams">
      <h3 class="tb-titel">Zwei erklären und raten, die anderen passen auf.</h3>
      <ol class="tb-paare">${s.teams.map((_, i) => `<li class="tb-paar" style="--i:${i}"><span class="tb-platz"></span><span class="tb-platz"></span></li>`).join('')}</ol>
      ${game.tv ? '<p class="tb-hinweis">Mischt und startet auf euren Handys.</p>' : `
      <p class="tb-hinweis" aria-live="polite"></p>
      <div class="tb-knoepfe gleich"><button type="button" class="tb-knopf" data-action="mischen">Neu mischen</button><button type="button" class="tb-knopf voll" data-action="anfangen">Weiter</button></div>`}
    </section>`,

  bereit: (s, game) => {
    const { erklaert, raet } = paar(s);
    const ich = game.me === erklaert ? 'erklaert' : game.me === raet ? 'raet' : 'passt';
    const n = Math.floor(s.zug / s.teams.length) + 1;
    return `
      <section class="buehne rot tb-gleich">
        <p class="tb-runde">Runde <span class="num">${n}</span> von <span class="num">${2 * s.runden}</span></p>
        <p class="tb-ansage"><span class="tb-einer" style="--d:0">${zeile(game.tv || ich !== 'erklaert' ? `${game.name(erklaert)} erklärt` : 'Du erklärst', game)}</span><span class="tb-einer" style="--d:1">${zeile(game.tv || ich !== 'raet' ? `${game.name(raet)} rät` : 'Du rätst', game)}</span></p>
        ${ich === 'erklaert' && !game.tv
          ? `<button type="button" class="tb-knopf voll tb-los" data-action="los" data-value="${s.zug}">Los</button>`
          : `<p class="tb-hinweis">${ich === 'passt' && !game.tv ? 'Du siehst die Karte auch. Fällt ein verbotenes Wort, drück auf Gesperrt.' : `${game.esc(game.name(erklaert))} tippt auf Los, wenn ihr so weit seid.`}</p>`}
      </section>
      ${s.letzter ? '<section class="tb-rueck" aria-label="Voriger Zug"></section>' : ''}`;
  },

  erklaeren: (s, game) => {
    const { t, erklaert, raet } = paar(s);
    const rolle = game.tv ? 'zuschauen' : game.me === erklaert ? 'erklaert' : game.me === raet ? 'raet' : teamVon(s, game.me) === t ? 'raet' : 'passt';
    const kopf = `<div class="tb-kopf"><span class="tb-uhr num" role="timer"></span><span class="tb-balken" aria-hidden="true"><i></i></span></div>`;
    if (rolle === 'raet' || rolle === 'zuschauen') {
      return `<section class="buehne rot tb-zug ${rolle}">
        <p class="tb-ansage">${zeile(`${game.name(erklaert)} erklärt`, game)}${zeile(rolle === 'raet' ? 'Rate laut' : `${game.name(raet)} rät`, game)}</p>
        ${kopf}<ul class="tb-erraten" aria-label="Erraten" aria-live="polite"></ul><div class="tb-vorlauf" aria-hidden="true"></div>
      </section>`;
    }
    return `<section class="buehne rot tb-zug ${rolle}">
      ${kopf}
      <div class="tb-tisch"><div class="tb-karte blatt"></div></div>
      ${rolle === 'erklaert'
        ? '<div class="tb-knoepfe"><button type="button" class="tb-knopf" data-karte="weiter">Weiter</button><button type="button" class="tb-knopf voll" data-karte="richtig">Richtig</button></div>'
        : '<div class="tb-knoepfe"><button type="button" class="tb-knopf voll tb-buzzer" data-karte="tabu">Gesperrt</button></div>'}
      <p class="tb-fuss">${rolle === 'erklaert' ? `${game.esc(game.name(raet))} rät.` : `${game.esc(game.name(erklaert))} erklärt, ${game.esc(game.name(raet))} rät.`}</p>
      <div class="tb-vorlauf" aria-hidden="true"></div>
    </section>`;
  },

  schluss: (s, game) => `
    <section class="buehne rot tb-gleich">
      <p class="tb-ansage"><span class="tb-einer" style="--d:0">${zeile('Das war’s', game)}</span></p>
      ${game.tv ? '<p class="tb-hinweis">Den Endstand holt ihr auf dem Handy.</p>' : `<p class="tb-hinweis">${teamVon(s, game.me) === paar(s, s.zug - 1).t ? 'Stimmt die Liste? Die anderen können sie noch berichtigen.' : 'Stimmt die Liste? Antippen berichtigt sie.'}</p>
      <button type="button" class="tb-knopf voll" data-action="endstand">Endstand</button>`}
    </section>
    <section class="tb-rueck" aria-label="Letzter Zug"></section>`,

  ende: (s, game) => {
    const top = Math.max(1, ...s.punkte);
    const reihe = s.teams.map((t, i) => ({ t, p: s.punkte[i] })).sort((a, b) => a.p - b.p);
    return `<ol class="tb-sieger" aria-label="Endstand">${reihe
      .map(({ t, p }, i) => `<li class="${s.result.winners.includes(t[0]) ? 'won' : ''}" style="--i:${i};--v:${(p / top).toFixed(3)}">
        <span class="tb-flaeche">${t.map((id) => `<i style="background:${game.color(id)}"></i>`).join('')}</span>
        <span class="tb-namen">${t.map((id) => zeile(game.name(id), game)).join('')}</span><b class="num">${p}</b></li>`)
      .reverse()
      .join('')}</ol>
      ${game.tv ? '' : '<section class="tb-rueck" aria-label="Letzter Zug"></section>'}`;
  },
};

// Teams: Die Namen bleiben dieselben Elemente und gleiten beim Mischen an ihren neuen Platz
function teams(feld, s, game, u) {
  const plaetze = [...feld.querySelectorAll('.tb-platz')];
  const alle = new Map([...feld.querySelectorAll('.tb-name')].map((n) => [n.dataset.id, n]));
  const vorher = new Map([...alle].map(([id, n]) => [id, n.getBoundingClientRect()]));
  s.teams.flat().forEach((id, i) => {
    let n = alle.get(id);
    if (!n) {
      n = document.createElement(game.tv ? 'span' : 'button');
      if (!game.tv) n.type = 'button';
      n.className = 'tb-name';
      n.dataset.id = id;
      n.style.setProperty('--c', game.color(id));
      n.style.setProperty('--w', (breite(game.name(id)) * 1.02).toFixed(2));
      n.innerHTML = `<b>${game.esc(game.name(id))}</b>`;
      if (!game.tv) n.addEventListener('click', () => tippen(id));
    }
    if (n.parentNode !== plaetze[i]) plaetze[i].append(n);
  });
  const tippen = (id) => {
    if (!u.wahl) u.wahl = id;
    else {
      if (u.wahl !== id) game.send('tauschen', [u.wahl, id]);
      u.wahl = null;
    }
    zeigen();
  };
  const zeigen = () => {
    for (const n of feld.querySelectorAll('.tb-name')) n.classList.toggle('gewaehlt', n.dataset.id === u.wahl);
    if (!game.tv) put(feld.querySelector('.tb-hinweis'), u.wahl ? `Mit wem soll ${game.esc(game.name(u.wahl))} tauschen?` : 'Zwei Namen antippen tauscht sie.');
  };
  zeigen();
  if (game.reducedMotion || !vorher.size || game.prev?.mischen === s.mischen) return;
  feld.querySelectorAll('.tb-name').forEach((n, i) => {
    const a = vorher.get(n.dataset.id);
    const b = n.getBoundingClientRect();
    if (!a || (a.x === b.x && a.y === b.y)) return;
    n.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)`, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration: 420, delay: i * 30, fill: 'backwards', easing: 'cubic-bezier(.6,0,.2,1)' });
  });
}

// Der laufende Zug. u.offen: eigene Tipps, die der Server noch nicht bestätigt hat. So liegt die nächste Karte sofort da.
function erklaeren(feld, s, game, u) {
  const erraten = feld.querySelector('.tb-erraten');
  if (erraten) {
    s.karten.forEach((k, i) => {
      let li = erraten.children[i];
      if (!li) {
        li = document.createElement('li');
        erraten.append(li);
      }
      if (li.className !== k.art) {
        li.className = k.art;
        li.innerHTML = `${ZEICHEN[k.art]}<span>${game.esc(k.art === 'richtig' ? k.wort : ART[k.art])}</span>`;
      }
    });
    return;
  }
  const tisch = feld.querySelector('.tb-tisch');
  if (!tisch.dataset.bereit) {
    tisch.dataset.bereit = '1';
    for (const b of feld.querySelectorAll('[data-karte]')) b.addEventListener('click', () => tippe(b.dataset.karte));
  }
  const tippe = (art) => {
    const { s: jetzt, game: g } = u;
    const nr = jetzt.nr + u.offen;
    if (jetzt.phase !== 'erklaeren' || g.now() < jetzt.start || g.now() >= jetzt.ende) return;
    if (art === 'tabu') {
      if (u.getippt === nr) return;
      u.getippt = nr;
      hupe(110, 0.55);
      stempel(tisch.querySelector('.tb-karte'), g);
    } else {
      if (!jetzt.stapel?.[u.offen + 1]) return; // zu schnell für das Netz: kurz warten
      u.offen++;
      zeigen(art);
    }
    navigator.vibrate?.(art === 'tabu' ? [60, 40, 60] : 25);
    // Der Reihe nach schicken, sonst überholt ein Tipp den anderen
    u.kette = u.kette.then(() => g.send(art, nr)).then(
      (ok) => {
        if (ok !== false || art === 'tabu' || u.s.phase !== 'erklaeren') return;
        u.offen = Math.max(0, u.offen - 1);
        u.zeigen(art);
      },
      () => {},
    );
  };
  const zeigen = (art) => {
    const nr = u.s.nr + u.offen;
    if (u.nr === nr) return;
    const erste = u.nr === null || u.nr === undefined;
    const alt = tisch.querySelector('.tb-karte');
    const k = u.s.stapel?.[u.offen];
    if (!k) return;
    u.nr = nr;
    if (erste) {
      put(alt, karteHtml(k, game));
      return;
    }
    const neu = document.createElement('div');
    neu.className = 'tb-karte blatt';
    neu.innerHTML = karteHtml(k, game);
    tisch.append(neu);
    if (game.reducedMotion) return alt.remove();
    alt.classList.add('weg');
    alt.inert = true;
    const wohin = { richtig: 'translate(115%, -14%) rotate(9deg)', weiter: 'translate(-115%, 6%) rotate(-7deg)', tabu: 'translateY(118%) rotate(-3deg)' }[art];
    const flug = alt.animate([{ transform: 'none' }, { transform: wohin }], { duration: art === 'tabu' ? 380 : 260, delay: art === 'tabu' ? 420 : 0, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
    flug.finished.then(() => alt.remove(), () => alt.remove());
    neu.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 240, delay: art === 'tabu' ? 420 : 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  };
  u.zeigen = zeigen;

  // Neuer Stand vom Server: bestätigte Tipps abziehen, dann zeigen, was die anderen gemacht haben
  const alt = game.prev;
  const dazu = alt?.phase === 'erklaeren' && alt.zug === s.zug ? s.nr - alt.nr : 0;
  const letzte = s.karten.at(-1);
  if (letzte?.art === 'tabu' && dazu > 0 && u.offen === 0) {
    const jetzige = tisch.querySelector('.tb-karte:not(.weg)');
    if (u.getippt !== s.nr - 1) stempel(jetzige, game);
  }
  u.offen = Math.max(0, u.offen - dazu);
  zeigen(letzte?.art ?? 'weiter');
  // Die vorige Karte war schon weg, dann kam „Gesperrt“: kurz ansagen
  if (letzte?.art === 'tabu' && alt?.karten?.at(-1)?.art === 'richtig' && alt.karten.length === s.karten.length) ruf(feld, 'Gesperrt, der Punkt ist weg', game);
}

function stempel(k, game) {
  if (!k || k.querySelector('.tb-stempel')) return;
  const d = document.createElement('div');
  d.className = 'tb-stempel';
  d.innerHTML = '<span>Gesperrt</span>';
  k.append(d);
}
function ruf(feld, text, game) {
  const d = document.createElement('p');
  d.className = 'tb-ruf';
  d.setAttribute('role', 'status');
  d.textContent = text;
  feld.querySelector('.tb-tisch').append(d);
  later(game, () => d.remove(), 1500);
}

// Uhr und „drei, zwei, eins“: läuft zehnmal pro Sekunde und schreibt nur, was sich ändert
function laufen(root, u) {
  const { s, game } = u;
  if (s.phase !== 'erklaeren' || s.result) return;
  const uhr = root.querySelector('.tb-uhr');
  if (!uhr) return;
  const now = game.now();
  const zug = uhr.closest('.tb-zug');
  let vor = Math.max(0, Math.ceil((s.start - now) / 1000));
  // game.now() springt mit jeder Antwort ein wenig: nur abwärts zählen
  if (u.zahl !== null) vor = Math.min(u.zahl, vor);
  if (u.zahl !== vor) {
    u.zahl = vor;
    zug.classList.toggle('laeuft', vor === 0);
    const v = zug.querySelector('.tb-vorlauf');
    v.innerHTML = vor ? `<b>${Math.min(3, vor)}</b>` : '';
    for (const b of zug.querySelectorAll('[data-karte]')) b.disabled = vor > 0;
  }
  const rest = Math.min(s.zeit, Math.max(0, Math.ceil((s.ende - now) / 1000)));
  if (uhr.textContent !== String(rest)) {
    uhr.textContent = rest;
    zug.classList.toggle('knapp', rest <= 10);
    if (rest <= 5 && rest > 0 && !vor && !game.reducedMotion) uhr.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (!rest) for (const b of zug.querySelectorAll('[data-karte]')) b.disabled = true;
  }
  zug.querySelector('.tb-balken > i').style.transform = `scaleX(${Math.min(1, Math.max(0, (s.ende - now) / (s.zeit * 1000))).toFixed(4)})`;
  if (now > s.ende + GRACE + 100 && Date.now() - u.geholt > 1500) {
    u.geholt = Date.now();
    game.refresh();
  }
}

// Liste nach dem Zug: Was erraten ist, trägt die Farbe des Teams. Die anderen Teams können antippen und berichtigen.
function rueckblick(feld, s, game) {
  const box = feld.querySelector('.tb-rueck');
  if (!box || !s.letzter) return;
  const { t, erklaert } = paar(s, s.letzter.zug);
  const n = punkte(s.letzter.karten);
  const darf = !game.tv && !s.result && teamVon(s, game.me) !== t && teamVon(s, game.me) >= 0;
  if (!box.firstElementChild) {
    box.innerHTML = `<div class="tb-rueck-kopf"><h3></h3><p>${darf ? 'Antippen berichtigt.' : ''}</p></div><ol class="tb-liste">${s.letzter.karten
      .map((k, i) => `<li style="--i:${Math.min(i, 9)}">${darf ? `<button type="button" data-i="${i}">` : '<div>'}<i></i><span class="tb-lw">${game.esc(k.wort)}</span><small></small>${darf ? '</button>' : '</div>'}</li>`)
      .join('')}</ol>`;
    if (game.first) box.classList.add('still');
    box.style.setProperty('--c', game.color(s.teams[t][0]));
    if (darf) {
      for (const b of box.querySelectorAll('button')) {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.i);
          game.send('berichtigen', { zug: s.letzter.zug, i, richtig: b.parentNode.dataset.art !== 'richtig' });
        });
      }
    }
  }
  put(box.querySelector('h3'), `${game.esc(game.name(erklaert))}: ${n ? `${n === 1 ? 'ein Begriff' : `${zahl(n)} Begriffe`}` : 'kein Begriff'}`);
  [...box.querySelectorAll('.tb-liste > li')].forEach((li, i) => {
    const { art } = s.letzter.karten[i];
    if (li.dataset.art === art) return;
    li.dataset.art = art; // keine Klasse: „offen“ heißt schon das geöffnete Plakat der Plattform
    li.querySelector('i').innerHTML = ZEICHEN[art];
    li.querySelector('small').textContent = ART[art];
  });
}

export const style = `
  .tb { --rot: #dc1f0f; --k: #0c0c0c; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; min-width: 0; }
  .tb-feld { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; min-width: 0; }
  .tb-zeile { display: block; font: var(--fett) min(var(--max, 6rem), calc(98cqw / var(--w))) / 1.16 var(--font-display); text-transform: uppercase; white-space: nowrap; }

  /* Stand */
  .tb-stand { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; margin: 0 -16px 3px; padding-bottom: 9px; }
  .tb-stand[hidden] { display: none; }
  [data-teams="3"] .tb-stand { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .tb-stand > li:not(.tb-dran) { display: grid; grid-template-columns: minmax(0, 1fr) auto; min-width: 0; background: var(--k); color: #fff; overflow: hidden; }
  .tb-wer { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; }
  .tb-wer > span { min-width: 0; padding: 0 8px; background: var(--c); container-type: inline-size; }
  .tb-wer b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 1.75rem; line-height: 1.75rem; font-family: var(--font-display); font-weight: var(--fett); font-size: min(var(--wer, 1.0625rem), max(.8125rem, calc(100cqw / var(--w)))); text-transform: uppercase; }
  .tb-punkte { display: grid; place-items: center; min-width: 1.3em; padding: 0 5px; font: var(--fett) 2rem / 1 var(--font-display); }
  .tb-stand > li.dran { outline: 0; }
  .tb-stand > li.dran .tb-punkte { background: #fff; color: var(--k); box-shadow: inset 0 0 0 3px var(--k); }
  .tb-dran { position: absolute; left: 0; bottom: 0; height: 6px; width: calc((100% - (var(--t) - 1) * 3px) / var(--t)); --t: 2; background: var(--k); transform: translateX(calc(var(--dran) * (100% + 3px))); transition: transform 420ms cubic-bezier(.6,0,.2,1); }
  [data-teams="3"] .tb-dran { --t: 3; }
  .keiner .tb-dran { visibility: hidden; }

  /* Knöpfe auf der Bühne: große Flächen */
  .tb-knoepfe { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 3px; }
  .tb-knoepfe:has(> :only-child) { grid-template-columns: minmax(0, 1fr); }
  .tb-knoepfe.gleich { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gleich .tb-knopf { font-size: min(2rem, 7.4vw); }
  .tb-knopf { appearance: none; min-width: 0; min-height: 76px; padding: 8px 10px; border: 3px solid #fff; border-radius: 0; background: transparent; color: #fff; font: var(--fett) 2rem / 1.1 var(--font-display); text-transform: uppercase; cursor: pointer; touch-action: manipulation; transition: background-color 120ms ease-out, transform 120ms ease-out; }
  .tb-knopf.voll { background: #fff; color: var(--k); }
  .tb-knopf:active:not(:disabled) { transform: scale(.96); }
  .tb-knopf:disabled { cursor: default; opacity: .55; }
  @media (hover: hover) {
    .tb-knopf:hover:not(:disabled) { background: rgb(255 255 255 / .18); }
    .tb-knopf.voll:hover:not(:disabled) { background: var(--k); color: #fff; }
  }
  .tb-teams .tb-knopf.voll:hover:not(:disabled) { background: var(--rot); }

  /* Teams bilden */
  .tb-teams { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .tb-titel { font: var(--fett) 1.75rem / 1.15 var(--font-display); text-transform: uppercase; text-wrap: balance; }
  .tb-paare { display: grid; gap: 14px; }
  .tb-paar { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); outline: 3px solid #fff; }
  .tb-platz { display: grid; min-width: 0; container-type: inline-size; }
  .tb-name { appearance: none; position: relative; display: grid; align-items: center; width: 100%; min-width: 0; height: 76px; margin: 0; padding: 0 12px; border: 0; border-radius: 0; background: var(--c); color: #fff; text-align: left; box-shadow: inset 0 0 0 0 #fff; transition: box-shadow 140ms ease-out; }
  button.tb-name { cursor: pointer; }
  .tb-name.gewaehlt { box-shadow: inset 0 0 0 6px #fff; }
  .tb-name b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: var(--fett) min(2rem, max(1.05rem, calc((100cqw - 26px) / var(--w)))) / 1.5 var(--font-display); text-transform: uppercase; }
  .tb-hinweis { min-height: 2.6em; align-content: center; font-weight: 700; line-height: 1.3; }

  /* Wer gleich dran ist */
  .tb-gleich { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .tb-runde { font-weight: 700; }
  .tb-runde .num { font-weight: 700; }
  .tb-ansage { display: grid; gap: 0; container-type: inline-size; --max: 4.6rem; }
  .tb-einer { display: block; overflow: hidden; padding-top: .3em; margin-top: -.3em; }

  /* Der Zug: Uhr, Karte, Knöpfe füllen das Handy */
  .tb-zug { position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; overflow: hidden; }
  .tb-kopf { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 14px; }
  .tb-uhr { display: grid; place-items: center; width: 2.05em; height: 1.35em; background: var(--k); color: #fff; font: var(--fett) 2.5rem / 1 var(--font-display); }
  .knapp .tb-uhr { background: #fff; color: var(--k); }
  .tb-balken { height: 1.1rem; border: 3px solid #fff; overflow: hidden; }
  .tb-balken i { display: block; height: 100%; background: #fff; transform-origin: left; }
  .tb-tisch { position: relative; display: grid; min-height: 0; }
  .tb-karte { grid-area: 1 / 1; position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 14px; min-width: 0; padding: 18px 16px 20px; container-type: inline-size; will-change: transform; }
  .tb-karte.weg { z-index: 1; }
  .tb-wort { display: grid; align-content: center; min-height: 8.2rem; }
  .tb-wort span { font: var(--fett) min(5.4rem, calc(8.4rem / var(--z)), calc(98cqw / var(--w))) / 1.14 var(--font-display); text-transform: uppercase; white-space: nowrap; }
  /* Verboten: die Zensurbalken vom Plakat, auf jedem steht, was man nicht sagen darf */
  .tb-verboten { display: grid; align-content: stretch; justify-items: start; gap: 6px; }
  .tb-verboten li { display: grid; align-items: center; min-width: min(100%, calc(44% + var(--i) * 0%)); max-width: 100%; min-height: 40px; padding: 0 12px; background: var(--k); color: #fff; }
  .tb-verboten li:nth-child(2n) { margin-left: 7%; max-width: 93%; }
  .tb-verboten li:nth-child(3n) { margin-left: 3%; max-width: 97%; }
  .tb-verboten span { font: var(--fett) min(1.7rem, calc(82cqw / var(--w))) / 1.4 var(--font-display); text-transform: uppercase; white-space: nowrap; }
  .tb-fuss { min-height: 1.3em; font-weight: 700; line-height: 1.3; }
  .tb-buzzer { min-height: 96px; font-size: 3.2rem; background: var(--k) !important; color: #fff !important; }
  .tb-stempel { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; overflow: hidden; background: rgb(255 255 255 / .55); }
  .tb-stempel span { padding: .02em .25em .06em; background: var(--rot); color: #fff; font: var(--fett) 21cqw / 1.1 var(--font-display); text-transform: uppercase; transform: rotate(-9deg); }
  .tb-ruf { position: absolute; inset: auto 0 0; z-index: 3; padding: 10px 14px; background: var(--rot); color: #fff; font: var(--fett) 1.5rem / 1.2 var(--font-display); text-transform: uppercase; outline: 3px solid #fff; }
  .tb-vorlauf { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; background: var(--rot); container-type: size; }
  .tb-vorlauf:empty { display: none; }
  .tb-vorlauf b { font: var(--fett) min(78cqh, 90cqw) / 1 var(--font-display); }

  /* Wer rät oder zuschaut: große Ansage, Uhr und was schon erraten ist */
  .tb-zug.raet { min-height: 24rem; }
  .raet .tb-uhr { font-size: 5rem; }
  .raet .tb-balken { height: 2rem; }
  .tb-erraten { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 3px; }
  .tb-erraten li { display: inline-flex; align-items: center; gap: .4em; max-width: 100%; padding: .1em .5em; border: 3px solid #fff; font: var(--fett) 1.4rem / 1.4 var(--font-display); text-transform: uppercase; }
  .tb-erraten li.richtig { background: #fff; color: var(--k); }
  .tb-erraten li.tabu { background: var(--k); border-color: var(--k); }
  .tb-erraten li span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tb-zeichen { flex: none; display: block; width: .8em; height: .8em; }

  /* Liste nach dem Zug */
  .tb-rueck { min-width: 0; padding-top: 14px; }
  .tb-rueck-kopf { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 14px; margin-bottom: 8px; }
  .tb-rueck-kopf h3 { font: var(--fett) 1.5rem / 1.25 var(--font-display); text-transform: uppercase; }
  .tb-rueck-kopf p { font-size: var(--t-sm); font-weight: 700; }
  .tb-liste { display: grid; gap: 3px; margin-inline: -16px; }
  .tb-liste li { background: var(--wash); color: var(--ink); }
  .tb-liste [data-art="richtig"] { background: var(--c); color: #fff; }
  .tb-liste [data-art="tabu"] { background: #fff; box-shadow: inset 0 0 0 3px var(--rot); }
  .tb-liste li > * { appearance: none; display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: center; gap: 12px; width: 100%; min-height: 46px; padding: 0 16px; border: 0; border-radius: 0; background: none; color: inherit; text-align: left; }
  .tb-liste button { cursor: pointer; }
  .tb-liste button:active { transform: scale(.985); }
  .tb-liste i { display: block; }
  .tb-liste i .tb-zeichen { width: 20px; height: 20px; }
  .tb-liste [data-art="tabu"] i { color: var(--rot); }
  .tb-lw { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: var(--fett) 1.3rem / 1.5 var(--font-display); text-transform: uppercase; }
  .tb-liste small { font: 700 var(--t-sm) / 1.2 var(--font-body); }

  /* Endstand: Das beste Team steht oben und füllt die ganze Breite */
  .tb-sieger { display: grid; gap: 3px; margin-inline: -16px; }
  .tb-sieger li { position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 14px; min-height: 92px; padding: 10px 16px; color: #fff; }
  .tb-sieger .won { min-height: 170px; }
  .tb-flaeche { position: absolute; inset: 0; z-index: -1; display: flex; transform-origin: left; }
  .tb-flaeche i { flex: 1; }
  .tb-namen { display: grid; container-type: inline-size; --max: 1.7rem; }
  .won .tb-namen { --max: 3.6rem; }
  .tb-sieger b { min-width: 1.1em; text-align: right; font: var(--fett) 3.4rem / 1 var(--font-display); }
  .tb-sieger .won b { font-size: 6.4rem; }

  /* Handy: Der Zug füllt den Bildschirm, unten bleibt Platz für den Reaktionsknopf */
  @media (max-width: 879px) {
    .tb-zug { min-height: calc(100svh - 74px); }
    .tb-zug.erklaert { grid-template-rows: auto minmax(0, 1fr) auto auto; }
    .tb-zug.passt { grid-template-rows: auto minmax(0, 1fr) auto auto; }
    .tb-fuss { min-height: 2.6em; padding-right: 64px; align-content: center; }
    .tb-verboten li { min-height: min(40px, 5.6svh); }
  }
  @media (max-width: 879px) and (max-height: 700px) {
    .tb-zug { gap: 10px; padding-block: 12px; }
    .tb-karte { gap: 8px; padding-block: 10px 14px; }
    .tb-wort { min-height: 5.6rem; }
    .tb-wort span { font-size: min(4rem, calc(5.8rem / var(--z)), calc(98cqw / var(--w))); }
    .tb-verboten { gap: 4px; }
    .tb-verboten span { font-size: min(1.4rem, calc(82cqw / var(--w))); }
    .tb-verboten li { min-height: 32px; }
    .tb-uhr { font-size: 2rem; }
    .tb-knopf { min-height: 64px; }
    .tb-buzzer { min-height: 76px; font-size: 2.6rem; }
  }
  @media (min-width: 700px) {
    .tb-stand, .tb-liste, .tb-sieger { margin-inline: 0; }
  }
  @media (min-width: 880px) {
    .tb:not(.tb-tv) .tb-paare { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .tb-tisch { container-type: inline-size; }
    .tb-wer { --wer: 1.3rem; }
    .tb-wer b { height: 2.1rem; line-height: 2.1rem; }
    .tb-punkte { min-width: 1.7em; font-size: 2.6rem; }
    .tb-ansage { --max: 5.4rem; }
  }

  /* Breite Karte: der Begriff links, das Verbotene rechts */
  @container (min-width: 480px) {
    .tb-karte { grid-template: minmax(0, 1fr) / minmax(0, 1.25fr) minmax(0, 1fr); gap: 24px; min-height: 19rem; padding: 24px; container-type: normal; }
    .tb-wort, .tb-verboten { container-type: inline-size; min-height: 0; }
    .tb-verboten { justify-items: stretch; }
    .tb-verboten li:nth-child(n) { min-width: 0; min-height: 44px; margin-left: 0; max-width: none; }
    .tb-verboten span { font-size: min(1.7rem, calc((100cqw - 26px) / var(--w))); }
    .tb-stempel span { font-size: 5.5rem; }
  }

  /* Bildschirm: links die Teams, rechts der Zug */
  .tb-tv .tb-stand { margin: 0; padding: 0; }
  .tb-tv .tb-dran { display: none; }
  .tb-tv .tb-name { height: 7rem; }
  .tb-tv .tb-name b { font-size: min(3.2rem, max(1.4rem, calc((100cqw - 26px) / var(--w)))); }
  .tb-tv .tb-titel { font-size: 2.6rem; }
  .tb-tv .tb-hinweis { min-height: 1.3em; font-size: 1.6rem; }
  .tb-tv .tb-wer { --wer: 1.9rem; }
  .tb-tv .tb-wer b { height: 2.8rem; line-height: 2.8rem; }
  .tb-tv .tb-punkte { font-size: 4.4rem; min-width: 1.35em; }
  .tb-tv .tb-ansage { --max: min(8rem, 16vh); gap: 1.4vh; }
  .tb-tv .tb-feld:has(.tb-rueck) .tb-ansage { --max: min(5.7rem, 11.4vh); gap: .5vh; }
  .tb-tv .tb-rueck-kopf { padding-left: .7rem; }
  .tb-tv .tb-liste i .tb-zeichen { width: 1.2rem; height: 1.2rem; }
  .tb-tv .tb-runde { font-size: 1.6rem; }
  .tb-tv .tb-uhr { font-size: 7.5rem; }
  .tb-tv .tb-balken { height: 2.6rem; border-width: .3rem; }
  .tb-tv .tb-erraten li { font-size: 1.9rem; }
  .tb-tv .tb-erraten { max-height: 9.4rem; overflow: hidden; }
  .tb-tv .tb-rueck { padding-top: 1rem; }
  .tb-tv .tb-liste { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .tb-tv .tb-liste li:nth-child(n + 13) { display: none; } /* mehr als vier Reihen passen nicht, alles steht auf den Handys */
  .tb-tv .tb-liste li > * { min-height: 2.6rem; padding: 0 .7rem; gap: .6rem; }
  .tb-tv .tb-liste small { display: none; }
  .tb-tv .tb-lw { font-size: 1.35rem; }
  .tb-tv .tb-sieger li { min-height: 8.5rem; padding: 0 2rem; }
  .tb-tv .tb-sieger .won { min-height: 18rem; }
  .tb-tv .tb-namen { --max: 2.6rem; }
  .tb-tv .won .tb-namen { --max: 6.6rem; }
  .tb-tv .tb-sieger b { font-size: 5rem; }
  .tb-tv .tb-sieger .won b { font-size: 13rem; }
  @media (min-width: 880px) and (orientation: landscape) {
    .tb-tv:not([data-phase="teams"], [data-phase="ende"]) { grid-template-columns: minmax(0, 1fr) minmax(0, 2.5fr); gap: 3px; }
    .tb-tv[data-phase="ende"] .tb-stand { display: none; }
    .tb-tv .tb-stand, .tb-tv[data-teams="3"] .tb-stand { grid-template-columns: minmax(0, 1fr); align-content: stretch; }
    .tb-tv .tb-stand > li:not(.tb-dran) { min-height: 9.4rem; }
    .tb-tv .tb-wer { align-content: stretch; }
    .tb-tv .tb-wer > span { display: grid; align-content: center; }
    .tb-tv .tb-zug { min-height: calc(100vh - 10.4rem); align-content: space-between; }
    .tb-tv .tb-feld { align-content: start; }
  }

  @media (prefers-reduced-motion: no-preference) {
    .tb-paar { animation: tb-hoch 420ms cubic-bezier(.2,.8,.2,1) calc(var(--i) * 110ms) backwards; }
    .tb-gleich, .tb-zug { animation: tb-wisch 420ms cubic-bezier(.6,0,.2,1); }
    .tb-einer > .tb-zeile { animation: tb-steigt 460ms cubic-bezier(.2,.8,.2,1) calc(180ms + var(--d) * 110ms) backwards; }
    .tb-los { animation: tb-hoch 320ms cubic-bezier(.2,.8,.2,1) 480ms backwards; }
    .tb-rueck:not(.still) .tb-liste li { animation: tb-rein 320ms cubic-bezier(.2,.8,.2,1) calc(200ms + var(--i) * 70ms) backwards; }
    .tb-liste li { transition: background-color 200ms ease-out, color 200ms ease-out; }
    .tb-vorlauf b { animation: tb-zahl 900ms cubic-bezier(.2,.8,.2,1); }
    .tb-verboten li { animation: tb-balken 260ms cubic-bezier(.6,0,.2,1) calc(var(--i) * 35ms) backwards; }
    .tb-stempel span { animation: tb-stempel 180ms cubic-bezier(.2,.8,.2,1); }
    .tb-ruf, .tb-erraten li { animation: tb-hoch 240ms cubic-bezier(.2,.8,.2,1); }
    .tb-sieger li { animation: tb-wisch-x 620ms cubic-bezier(.6,0,.2,1) calc(var(--i) * 420ms) backwards; }
    .tb-sieger .won .tb-namen { animation: tb-rein 520ms cubic-bezier(.2,.8,.2,1) calc(var(--i) * 420ms + 320ms) backwards; }
    .tb-sieger .won b { animation: tb-stempel 260ms cubic-bezier(.2,.8,.2,1) calc(var(--i) * 420ms + 620ms) backwards; }
  }
  @keyframes tb-hoch { from { opacity: 0; transform: translateY(16px); } }
  @keyframes tb-steigt { from { transform: translateY(110%); } }
  @keyframes tb-rein { from { opacity: 0; transform: translateX(-28px); } }
  @keyframes tb-wisch { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
  @keyframes tb-wisch-x { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
  @keyframes tb-balken { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
  @keyframes tb-stempel { from { opacity: 0; transform: rotate(-16deg) scale(1.9); } }
  @keyframes tb-zahl { from { transform: scale(1.25); opacity: 0; } 25% { opacity: 1; } }
`;
