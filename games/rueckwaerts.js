// Sträwkcür: Reihum bekommt jemand geheim einen kurzen Satz und liest ihn rückwärts vor. Die Aufnahme wird umgedreht,
// und die anderen hören, was dabei herauskommt, und schreiben auf, welcher Satz es war.
//
// Ablauf pro Runde: sprechen → raten → aufloesung. Für die Aufnahme gibt es drei Versuche, ohne sie vorher zu hören;
// der letzte zählt. (Gezählt wird nur im Browser: Wer die Seite neu lädt, verliert auch seine Aufnahme.)
// Punkte: Jeder Satz hat vier Wörter. Pro erkanntem Wort ein Punkt (kleine Tippfehler sind egal), für den ganzen
// Satz zwei dazu. Wer spricht, bekommt den Durchschnitt der anderen: Deutlich sprechen lohnt sich.
//
// Verschickt wird schon die umgedrehte Aufnahme (lib/aufnahme.js), das Original dreht der Browser zur Auflösung
// daraus zurück. Nach der Runde steht ihre id nicht mehr im Zustand, die Plattform löscht sie.
//
// Bildschirm: spielt die Aufnahme beim Raten und bei der Auflösung von selbst ab (beides geht auch an den Handys).

import {
  zahl, cap, shuffle, clean, ids, nameOf, isFile, standingsResult,
  put, frame, crewHtml, crew, waitText, nextHtml, next, standingsHtml, later, ruf, SP_STYLE,
} from '../lib/bausteine.js';
import { record, reversed, toWav, peaks, createPlayer, RATE } from '../lib/aufnahme.js';
import { CASSETTE } from '../lib/spiele-art.js';

export const meta = {
  name: 'Sträwkcür',
  description: 'Sprich einen Satz rückwärts. Die Aufnahme wird umgedreht, und die anderen raten, was du sagen wolltest.',
  players: [2, 6],
  options: [
    {
      id: 'mal',
      label: 'Jeder spricht',
      choices: [{ value: 2, label: 'Zweimal' }, { value: 1, label: 'Einmal' }, { value: 3, label: 'Dreimal' }],
    },
  ],
};

const TRIES = 3;
const MAX_MS = 9000; // so lange darf eine Aufnahme sein
const MAX_TEXT = 70;
const WORDS = 4; // jeder Satz hat genau vier Wörter, damit alle Runden gleich viel wert sind

// Sätze: genau vier Wörter, keine Ziffern. Neue nur hinten anhängen (laufende Partien merken sich die Nummern).
const SENTENCES = `Der Hund schläft tief
Oma tanzt auf Tischen
Ich habe riesigen Hunger
Die Katze klaut Wurst
Mein Kopf tut weh
Wer hat hier gepupst
Das Bier ist leer
Heute gibt es Nudeln
Der Chef ist nackt
Du riechst nach Käse
Meine Socken stinken sehr
Wir fahren ans Meer
Papa schnarcht viel lauter
Die Suppe ist kalt
Komm sofort zu mir
Der Vogel trägt Schuhe
Ich liebe dicke Pommes
Wo ist mein Handy
Das Pferd kann singen
Alle Kinder essen Eis
Der Mond ist müde
Deine Hose ist offen
Ich bin total betrunken
Zieh dich bitte aus
Der Fisch trinkt Wein
Mama kauft neue Lampen
Das Sofa beißt mich
Küss mich noch einmal
Die Party beginnt jetzt
Tante Erna boxt gut
Der Hamster fährt Auto
Ich muss dringend pinkeln
Das Fenster steht offen
Drei Enten spielen Karten
Mein Zahn wackelt schon
Der Kuchen schmeckt komisch
Du hast schöne Augen
Wir gehen nackt baden
Der König hat Schluckauf
Die Pizza kommt später
Mein Nachbar jodelt nachts
Opa sucht seine Zähne
Das Schwein lernt fliegen
Ich will ins Bett
Der Toaster brennt wieder
Kühe geben keine Limo
Die Oper war laut
Dein Bruder stinkt gewaltig
Morgen wird alles besser
Der Kaffee ist alle
Hol mir ein Bier
Der Pinguin friert nie
Ich hasse nasse Socken
Die Banane ist krumm
Mein Ex ruft an
Der Lehrer schläft ein
Wir haben kein Klopapier
Das Baby raucht Pfeife
Alte Männer turnen gern
Ein Geist wohnt hier
Die Maus fährt Rad
Gib mir deinen Schlüssel
Der Bus kommt nie
Ich kann nicht kochen
Schnecken lieben schnelle Autos
Das Handy ist weg
Der Bauer melkt Ziegen
Du bist mein Held
Heute schneit es Konfetti
Die Wurst hat Haare
Mein Bauch ist rund
Der Räuber klaut Käse
Tanzen macht mich glücklich
Unser Lehrer trägt Perücke
Das Klo ist verstopft
Wir trinken noch einen
Der Frosch küsst Prinzen
Die Tür klemmt immer
Ich habe geheime Pläne
Bring mir warme Milch
Der Yeti mag Tee
Deine Mutter ist nett
Die Uhr geht falsch
Mein Date war langweilig
Der Zug fährt rückwärts
Zwei Affen heiraten morgen
Das Ei ist hart
Ich vermisse meinen Teddy
Der Kater war schlimm
Die Nonne spielt Schlagzeug
Alle wollen nur kuscheln
Der Drache hat Husten
Mein Auto braucht Liebe
Im Keller wohnt jemand
Der Pilot hat Höhenangst
Wir klauen den Mond
Das Kamel trägt Brille
Ich bin deine Oma
Niemand mag kalten Kaffee
Der Zauberer ist verschwunden
Meine Pflanze ist tot
Die Hexe putzt Fenster
Lass mich in Ruhe
Der Wal singt Schlager
Das Brot ist hart
Ich habe Sand überall
Der Koch weint heimlich
Zeig mir deine Füße
Die Sonne kitzelt mich
Mein Hund kann Yoga
Der Türsteher mag mich
Dieses Kleid ist geliehen
Wir sind frisch verliebt
Der Esel sagt nein
Ich will ein Pony
Die Polizei tanzt Tango
Gestern war ich brav
Das Universum ist klein
Der Kaktus will kuscheln
Mach das Licht aus`
  .split('\n')
  .map((t) => t.trim())
  .filter((t) => t.split(' ').length === WORDS);

// ---------- Vergleichen ----------

const norm = (w) =>
  w
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]/g, '');

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nextRow = [i];
    for (let j = 1; j <= b.length; j++) nextRow[j] = Math.min(row[j] + 1, nextRow[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = nextRow;
  }
  return row[b.length];
}
// Tippfehler: ab vier Buchstaben einer, ab acht zwei
const alike = (a, b) => {
  const len = Math.max(a.length, b.length);
  return a === b || (len >= 4 && Math.min(a.length, b.length) >= 3 && distance(a, b) <= (len >= 8 ? 2 : 1));
};

/** Vergleicht einen Tipp mit dem Satz: hits = Treffer pro Wort des Tipps, full = ganzer Satz in der richtigen Reihenfolge */
export function compare(sentence, guess) {
  const want = sentence.split(' ').map(norm);
  const got = clean(guess, MAX_TEXT).split(' ').filter(Boolean);
  const said = got.map(norm);
  const used = new Set();
  const hits = said.map(() => false);
  // Erst genaue Treffer, dann ähnliche, damit ein Tippfehler keinem richtigen Wort den Platz wegnimmt
  for (const same of [(a, b) => a === b, alike]) {
    said.forEach((w, i) => {
      if (hits[i] || !w) return;
      const k = want.findIndex((x, j) => !used.has(j) && same(x, w));
      if (k < 0) return;
      used.add(k);
      hits[i] = true;
    });
  }
  const full = said.length === want.length && said.every((w, i) => alike(want[i], w));
  return { words: got, hits, full, pts: full ? WORDS + 2 : used.size };
}

// ---------- Spielablauf (Server) ----------

const words = (n, form) => {
  if (form === 'mit') return n === 1 ? 'einem Punkt' : `${zahl(n)} Punkten`;
  if (form === 'haben') return n === 1 ? 'einen Punkt' : `${zahl(n)} Punkte`;
  return zahl(n);
};
const guessers = (s) => ids(s).filter((id) => id !== s.by);
const rounds = (s) => s.players.length * s.mal;

export function setup(players, options = {}) {
  const s = {
    players: players.map(({ id, name }) => ({ id, name })),
    mal: [1, 2, 3].includes(options.mal) ? options.mal : 2,
    first: Math.floor(Math.random() * players.length),
    deck: shuffle(SENTENCES.map((_, i) => i)),
    round: 0,
    totals: Object.fromEntries(players.map((p) => [p.id, 0])),
    past: [], // [{ by, satz, full: [ids], pts }], pts null: ausgesetzt
  };
  startRound(s);
  return s;
}

function startRound(s) {
  Object.assign(s, {
    phase: 'sprechen',
    by: ids(s)[(s.first + s.round) % s.players.length],
    satz: SENTENCES[s.deck[s.round % s.deck.length] % SENTENCES.length],
    ton: null, // id der umgedrehten Aufnahme
    guesses: {}, // geheim: { [id]: Text }, leer = keine Ahnung
    hits: null, // Auflösung: { [id]: { words, hits, full, pts } }
    gains: null,
    ready: [],
  });
}

export function action(s, { player, type, data }) {
  if (s.result || !ids(s).includes(player)) return;
  switch (type) {
    case 'ton':
      if (s.phase !== 'sprechen') return;
      if (player !== s.by) throw new Error(`Diesmal spricht ${nameOf(s, s.by)}.`);
      if (!isFile(data?.id)) throw new Error('Die Aufnahme ist nicht angekommen. Bitte nochmal.');
      s.ton = data.id;
      s.phase = 'raten';
      return;
    case 'aussetzen': // kein Mikrofon oder gerade nicht möglich: Runde ohne Punkte
      if (s.phase !== 'sprechen' || player !== s.by || data?.r !== s.round) return;
      s.past.push({ by: s.by, satz: s.satz, full: [], pts: null });
      nextRound(s);
      return;
    case 'raten': {
      if (s.phase !== 'raten') return;
      if (player === s.by) throw new Error('Du kennst den Satz schon. Raten dürfen die anderen.');
      if (player in s.guesses) return;
      const text = clean(data?.text, MAX_TEXT);
      if (!text) throw new Error('Schreib auf, was du gehört hast.');
      s.guesses[player] = text;
      return resolveIfDone(s);
    }
    case 'keine-ahnung':
      if (s.phase !== 'raten' || player === s.by || player in s.guesses) return;
      s.guesses[player] = '';
      return resolveIfDone(s);
    case 'weiter':
      if (s.phase !== 'aufloesung' || data?.r !== s.round) return;
      if (!s.ready.includes(player)) s.ready.push(player);
      if (s.ready.length === s.players.length) {
        s.past.push({ by: s.by, satz: s.satz, full: guessers(s).filter((id) => s.hits[id].full), pts: s.gains[s.by] });
        nextRound(s);
      }
      return;
  }
}

function resolveIfDone(s) {
  const who = guessers(s);
  if (!who.every((id) => id in s.guesses)) return;
  s.hits = Object.fromEntries(who.map((id) => [id, compare(s.satz, s.guesses[id])]));
  s.gains = Object.fromEntries(who.map((id) => [id, s.hits[id].pts]));
  s.gains[s.by] = Math.round(who.reduce((sum, id) => sum + s.hits[id].pts, 0) / who.length);
  for (const id of ids(s)) s.totals[id] += s.gains[id];
  s.phase = 'aufloesung';
}

function nextRound(s) {
  s.round++;
  if (s.round < rounds(s)) return startRound(s);
  Object.assign(s, { phase: 'ende', by: null, satz: null, ton: null, guesses: {}, hits: null, gains: null, ready: [] });
  s.result = standingsResult(s, { words, nothing: 'Kein einziges Wort erkannt. Niemand gewinnt.' });
}

export function waitingFor(s) {
  if (s.result) return [];
  if (s.phase === 'sprechen') return [s.by];
  if (s.phase === 'raten') return guessers(s).filter((id) => !(id in s.guesses));
  return ids(s).filter((id) => !s.ready.includes(id));
}

export function notices(s, before) {
  if (s.result) return [];
  if (s.round !== before.round) return [{ to: s.by, text: 'Du bist dran: Sprich einen Satz rückwärts.' }];
  if (s.phase === before.phase) return [];
  if (s.phase === 'raten') return guessers(s).map((to) => ({ to, text: `${nameOf(s, s.by)} hat rückwärts gesprochen. Was war der Satz?` }));
  if (s.phase === 'aufloesung') return ids(s).map((to) => ({ to, text: `Der Satz war: ${s.satz}.` }));
  return [];
}

// Geheim: der Satz bis zur Auflösung (außer für den, der spricht) und die Tipps der anderen.
export function view(s, me) {
  const { deck, first, ...v } = s;
  if (s.phase === 'sprechen' || s.phase === 'raten') {
    if (me !== s.by) v.satz = null;
    v.done = Object.keys(s.guesses);
    v.guesses = me in s.guesses ? { [me]: s.guesses[me] } : {};
  }
  return v;
}
export const screen = (s) => view(s, null);
export const points = (s) => ({ ...s.totals });

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

// ---------- Anzeige ----------

const BARS = 44;
const mirror = (t) => [...t].reverse().join('');
const wave = `<div class="rw-wave" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>`;

export function render(el, s, game) {
  const body = frame(el, s, game, {
    cls: 'rw',
    key: `${s.round}:${s.phase}`,
    round: s.round,
    rounds: rounds(s),
    note: s.result ? '' : s.by === game.me ? 'Du sprichst' : `${game.esc(game.name(s.by))} spricht`,
    fmt: String,
    build: (b) => BUILD[s.phase](b, s, game),
  });
  UPDATE[s.phase]?.(body, s, game);
}

const BUILD = {
  sprechen(b, s, game) {
    const name = game.esc(game.name(s.by));
    if (s.by !== game.me) {
      b.innerHTML = `<div class="rw-start buehne rot wisch"><div class="rw-tape idle sp-in">${CASSETTE}</div><div class="rw-start-text">${ruf(`${game.name(s.by)} spricht gerade rückwärts.`, game)}
        <p class="rw-rule">Die Aufnahme wird umgedreht. ${game.tv ? 'Danach raten alle anderen den Satz.' : 'Dann hörst du sie und schreibst auf, welcher Satz es war.'}</p></div></div>`;
      return;
    }
    b.innerHTML = `<div class="rw-speak buehne rot wisch">
      <div class="rw-lines"><p class="rw-label">Dein Satz</p><p class="rw-plain">${game.esc(s.satz)}.</p>
        <p class="rw-label">So liest du ihn vor</p><p class="rw-back" lang="x-klang">${mirror(s.satz)
          .split(' ')
          .map((w, i) => `<span class="sp-in" style="--d:${i + 2}">${game.esc(w)}</span>`)
          .join(' ')}</p></div>
      <div class="rw-rec"><div class="rw-tape">${CASSETTE}</div>${wave}
        <p class="rw-hint" aria-live="polite"></p>
        <div class="row"><button type="button" class="btn primary rw-main"></button><button type="button" class="btn rw-again"></button></div>
        <p class="rw-msg bad" role="alert"></p>
        <button type="button" class="link rw-skip">Ich kann gerade nicht aufnehmen</button></div></div>`;
    recorder(b, s, game);
  },

  raten(b, s, game) {
    const mine = s.by === game.me;
    const who = guessers(s);
    const name = game.esc(game.name(s.by));
    b.innerHTML = `<div class="rw-guess"><div class="rw-deck buehne rot"><div class="rw-tape sp-in">${CASSETTE}</div>${wave}
        ${game.tv ? '<p class="rw-hint"></p>' : `<div class="row"><button type="button" class="btn ${mine ? '' : 'primary'} rw-play" data-w="ton" data-v="1">Abspielen</button><button type="button" class="btn rw-play" data-w="ton" data-v="0.7">Langsam</button></div><p class="rw-msg bad" role="alert"></p>`}</div>
      <div class="rw-side">${mine
        ? `<p class="rw-label">Dein Satz</p><p class="rw-plain">${game.esc(s.satz)}.</p><p class="rw-rule">So klingst du umgedreht. ${who.length === 1 ? `${game.esc(game.name(who[0]))} rät.` : 'Die anderen raten.'}</p>`
        : game.tv
          ? `${ruf(`Was wollte ${game.name(s.by)} sagen?`, game)}<p class="rw-rule">Vier Wörter. Schreibt sie auf euren Handys auf.</p>`
          : `<form class="rw-form" data-action="raten" autocomplete="off"><label for="rw-in">Was wollte ${name} sagen?</label>
             <input id="rw-in" name="text" maxlength="${MAX_TEXT}" required spellcheck="false" enterkeyhint="send" aria-describedby="rw-help">
             <p class="rw-help muted" id="rw-help">Der Satz hat vier Wörter, jedes richtige zählt.</p>
             <div class="row"><button class="btn rw-go">Abgeben</button><button type="button" class="link rw-dunno" data-action="keine-ahnung">Keine Ahnung</button></div></form>`}
        ${who.length > 1 || game.tv ? crewHtml(s, game, who) : ''}<p class="sp-status" aria-live="polite"></p></div></div>`;
    player(b, s, game, { auto: 'ton', twice: true });
  },

  aufloesung(b, s, game) {
    const live = game.prev?.phase === 'raten';
    const who = guessers(s);
    const name = game.esc(game.name(s.by));
    b.innerHTML = `<div class="rw-solve ${live ? 'live' : ''}" style="--wait:${live ? 1500 : 0}ms">
      <div class="rw-truth buehne rot"><p class="rw-label">${s.by === game.me ? 'Dein Satz' : `${name} wollte sagen`}</p>
        <p class="rw-cards">${s.satz.split(' ').map((w, i) => `<span class="rw-card" style="--k:${i}"><span class="rw-front">${game.esc(w)}</span><span class="rw-rev" aria-hidden="true">${game.esc(mirror(w))}</span></span>`).join('')}</p></div>
      <div class="rw-deck buehne rot"><div class="rw-tape">${CASSETTE}</div>${wave}
        ${game.tv ? '<p class="rw-hint"></p>' : `<div class="row"><button type="button" class="btn rw-play" data-w="ton" data-v="1">Umgedreht</button><button type="button" class="btn rw-play" data-w="original" data-v="1">Wie gesprochen</button></div><p class="rw-msg bad" role="alert"></p>`}</div>
      <ul class="rw-answers n${who.length}">${who
        .map((id, i) => {
          const h = s.hits[id];
          const text = h.words.length
            ? h.words.map((w, k) => `<span class="${h.hits[k] ? 'hit' : 'miss'}">${game.esc(w)}</span>`).join(' ')
            : '<span class="muted">Keine Ahnung</span>';
          return `<li style="--c:${game.color(id)};--k:${i}"><span class="rw-who"><span class="marker"></span><span class="sp-name">${id === game.me ? 'Du' : game.esc(game.name(id))}</span></span>
            <span class="rw-said">${text}</span><b class="num">+${h.pts}</b>${h.full ? '<span class="rw-full">Ganzer Satz</span>' : ''}</li>`;
        })
        .join('')}
        <li class="rw-speaker" style="--c:${game.color(s.by)};--k:${who.length}"><span class="rw-who"><span class="marker"></span><span class="sp-name">${s.by === game.me ? 'Du' : name}</span></span>
          <span class="rw-said rw-avg">${who.length > 1 ? 'Durchschnitt der anderen' : 'fürs Sprechen dasselbe'}</span><b class="num">+${s.gains[s.by]}</b></li></ul>
      ${game.tv ? '<div class="sp-next"><p class="sp-status"></p></div>' : `<div class="rw-foot">${standingsHtml(s, game, { fmt: String, gains: s.gains })}${nextHtml(s.round, s.round + 1 >= rounds(s))}</div>`}</div>`;
    player(b, s, game, { auto: 'original', delay: live ? 1400 : 0 });
  },

  ende(b, s, game) {
    // Am Fernseher ist Platz für die letzten zehn Sätze
    const rows = game.tv ? s.past.slice(-10) : s.past;
    b.innerHTML = `<div class="rw-end">${standingsHtml(s, game, { fmt: String, winners: s.result.winners, title: 'Endstand' })}
      <section><h3 class="sp-title">Eure Sätze</h3><ol class="rw-past">${rows
        .map((r) => {
          const all = r.full.length && r.full.length === s.players.length - 1;
          const note = r.pts === null ? 'ausgesetzt' : !r.full.length ? 'nicht ganz erkannt' : s.players.length === 2 ? 'erkannt' : all ? 'von allen erkannt' : `von ${r.full.length === 1 ? 'einer Person' : zahl(r.full.length)} erkannt`;
          return `<li><span class="rw-past-by sp-name" style="--c:${game.color(r.by)}">${game.esc(game.name(r.by))}</span><span class="rw-past-text">${game.esc(r.satz)}.</span><span class="muted">${cap(note)}.</span></li>`;
        })
        .join('')}</ol></section></div>`;
  },
};

const UPDATE = {
  raten(b, s, game) {
    crew(b, s.done);
    const open = guessers(s).filter((id) => !s.done.includes(id));
    const mine = s.done.includes(game.me);
    const input = b.querySelector('#rw-in');
    if (input) {
      input.disabled = b.querySelector('.rw-go').disabled = b.querySelector('.rw-dunno').disabled = mine;
      if (mine) input.value = s.guesses[game.me] || 'Keine Ahnung';
    }
    put(b.querySelector('.sp-status'), input && !mine ? '' : waitText(open, game, 'raten'));
  },
  aufloesung(b, s, game) {
    next(b, s, game);
  },
};

// ---------- Aufnehmen ----------

function recorder(b, s, game) {
  const $ = (q) => b.querySelector(q);
  const bars = [...b.querySelectorAll('.rw-wave i')];
  let left = TRIES;
  let take = null; // die letzte Aufnahme (umgedreht)
  let rec = null;
  let busy = false;
  const main = $('.rw-main');
  const again = $('.rw-again');
  const say = (t) => ($('.rw-msg').textContent = t);
  const draw = () => {
    const running = Boolean(rec);
    main.textContent = running ? 'Fertig' : take ? 'Abschicken' : 'Aufnehmen';
    main.disabled = busy;
    again.textContent = 'Nochmal';
    again.disabled = running || busy || !take || !left;
    $('.rw-tape').classList.toggle('run', running);
    $('.rw-speak').classList.toggle('is-rec', running);
    put($('.rw-hint'), running
      ? 'Läuft. Lies die umgedrehte Zeile vor.'
      : take
        ? left
          ? `Aufgenommen. Anhören geht nicht, ${left === 2 ? 'aber du hast noch zwei Versuche' : 'aber du hast noch einen Versuch'}.`
          : 'Aufgenommen. Das war der letzte Versuch.'
        : 'Du hast drei Versuche, ohne sie dir anzuhören. Der letzte zählt.');
  };
  const start = async () => {
    say('');
    busy = true;
    draw();
    let n = 0;
    try {
      bars.forEach((x) => x.style.setProperty('--h', 0.04));
      rec = await record({
        maxMs: MAX_MS,
        signal: game.signal,
        // Der Pegel läuft von rechts nach links durch: Das Band spult schon rückwärts
        onLevel: (v) => {
          bars.forEach((x, i) => x.style.setProperty('--h', i < BARS - 1 ? bars[i + 1].style.getPropertyValue('--h') || 0.04 : Math.max(0.04, v)));
          n++;
        },
      });
      busy = false;
      draw();
      const samples = await rec.done;
      rec = null;
      if (samples.length < RATE / 3) throw new Error('Da war nichts zu hören. Der Versuch zählt nicht.');
      take = reversed(samples);
      left--;
      const h = peaks(samples, BARS);
      bars.forEach((x, i) => x.style.setProperty('--h', Math.max(0.05, h[i])));
    } catch (err) {
      say(err.message);
    }
    rec = null;
    busy = false;
    if (b.isConnected && $('.rw-main')) draw();
  };
  const send = async () => {
    busy = true;
    say('');
    draw();
    try {
      const { id } = await game.upload(toWav(take));
      if ((await game.send('ton', { id })) === false) throw new Error('Die Aufnahme ist nicht angekommen. Bitte nochmal.');
    } catch (err) {
      if (!$('.rw-main')) return;
      say(err.message);
      busy = false;
      draw();
    }
  };
  main.addEventListener('click', () => (rec ? rec.stop() : take ? send() : start()));
  again.addEventListener('click', start);
  const skip = $('.rw-skip');
  skip.addEventListener('click', () => {
    if (skip.dataset.armed) return game.send('aussetzen', { r: s.round });
    skip.dataset.armed = '1';
    skip.textContent = 'Wirklich aussetzen? Diese Runde gibt es keine Punkte.';
    later(game, () => {
      delete skip.dataset.armed;
      skip.textContent = 'Ich kann gerade nicht aufnehmen';
    }, 3500);
  });
  draw();
}

// ---------- Abspielen ----------

let active = null; // höchstens eine Aufnahme gleichzeitig, eine neue Phase beendet die alte
function player(b, s, game, { auto, twice = false, delay = 0 }) {
  active?.abort();
  const ctrl = (active = new AbortController());
  game.signal.addEventListener('abort', () => ctrl.abort(), { once: true, signal: ctrl.signal });
  const bars = [...b.querySelectorAll('.rw-wave i')];
  const tape = b.querySelector('.rw-tape');
  const hint = b.querySelector('.rw-hint');
  const buttons = [...b.querySelectorAll('.rw-play')];
  const labels = buttons.map((x) => x.textContent);
  let current = null; // welcher Knopf gerade spielt
  let shape = null;
  const drawBars = (which) => {
    if (!shape) return;
    const h = which === 'original' ? shape.toReversed() : shape;
    bars.forEach((x, i) => x.style.setProperty('--h', Math.max(0.05, h[i])));
  };
  const p = createPlayer({
    url: (game.fileUrl ?? game.imageUrl)(s.ton),
    signal: ctrl.signal,
    onState: ({ playing, which, at }) => {
      tape.classList.toggle('run', playing);
      tape.classList.toggle('fwd', which === 'original');
      bars.forEach((x, i) => x.classList.toggle('on', playing && i / BARS <= at));
      buttons.forEach((x, i) => {
        const label = playing && x === current ? 'Stopp' : labels[i];
        if (x.textContent !== label) x.textContent = label;
      });
    },
  });
  p.ready.then(
    (samples) => {
      shape = peaks(samples, BARS);
      drawBars(auto);
    },
    () => {
      const msg = b.querySelector('.rw-msg') ?? hint;
      if (msg) msg.textContent = 'Die Aufnahme lässt sich nicht laden.';
    },
  );
  for (const x of buttons) {
    // Breite festhalten: Aus „Abspielen“ wird „Stopp“, daneben soll nichts rücken
    x.addEventListener('click', async () => {
      if (p.playing && current === x) return p.stop();
      x.style.minWidth = `${x.offsetWidth}px`;
      current = x;
      drawBars(x.dataset.w);
      try {
        await p.play(x.dataset.w, Number(x.dataset.v));
        b.querySelector('.rw-msg').textContent = '';
      } catch (err) {
        if (err?.name !== 'AbortError') b.querySelector('.rw-msg').textContent = 'Das Abspielen hat nicht geklappt. Tipp nochmal.';
      }
    });
  }
  if (!game.tv) return;
  // Fernseher: spielt von selbst. Browser erlauben Ton erst nach einer Eingabe auf der Seite, dann hilft ein Klick.
  const runTv = async () => {
    try {
      await p.play(auto);
      put(hint, auto === 'ton' ? 'Umgedreht abgespielt. Nochmal hören könnt ihr auf euren Handys.' : 'So hat es sich beim Sprechen angehört.');
      if (twice) {
        twice = false;
        const again = setInterval(() => {
          if (p.playing) return;
          clearInterval(again);
          setTimeout(() => !ctrl.signal.aborted && p.play(auto).catch(() => {}), 1200);
        }, 300);
        ctrl.signal.addEventListener('abort', () => clearInterval(again));
      }
    } catch (err) {
      if (err?.name !== 'NotAllowedError' || ctrl.signal.aborted) return;
      put(hint, 'Für Ton einmal auf diesen Bildschirm klicken.');
      window.addEventListener('pointerdown', runTv, { once: true, signal: ctrl.signal });
    }
  };
  p.ready.then(() => later(game, () => !ctrl.signal.aborted && runTv(), delay + 500), () => {});
}

export const style = `${SP_STYLE}
  .rw-rule { max-width: 42ch; font-size: var(--t-md); line-height: 1.35; font-weight: 600; }
  .rw-label { font-size: var(--t-sm); font-weight: 700; }
  .rw-plain { font: var(--fett) var(--t-xl) / 1.18 var(--font-display); text-transform: uppercase; overflow-wrap: break-word; }
  .rw-start { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-height: 21rem; align-content: start; }
  .rw-start-text { display: grid; gap: 12px; align-content: start; }
  @media (min-width: 700px) { .rw-start { grid-template-columns: 18rem minmax(0, 1fr); gap: 28px; } }

  /* Kassette: Beim Umgedrehten laufen die Spulen rückwärts, beim Original vorwärts */
  .rw-tape { width: 15rem; max-width: 100%; }
  .rw-tape svg { display: block; width: 100%; }
  .kt-reel { transform-box: fill-box; transform-origin: center; }
  .rw-tape.run .kt-reel, .rw-tape.idle .kt-reel { animation: rw-spin 1.5s linear infinite reverse; }
  .rw-tape.fwd.run .kt-reel { animation-direction: normal; }
  .rw-tape.idle .kt-reel { animation-duration: 4s; }
  @keyframes rw-spin { to { transform: rotate(360deg); } }

  /* Wellenform: harte Balken, gespielt weiß, davor schwarz */
  .rw-wave { display: grid; grid-template-columns: repeat(${BARS}, minmax(0, 1fr)); gap: 2px; align-items: center; height: 64px; max-width: 26rem; }
  .rw-wave i { display: block; height: 100%; background: #0c0c0c; transform: scaleY(var(--h, .05)); }
  .rw-wave i.on, .is-rec .rw-wave i { background: #fff; }

  .rw-speak { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .rw-lines { display: grid; gap: 4px; align-content: start; }
  .rw-lines .rw-label + .rw-plain { margin-bottom: 12px; }
  .rw-back { color: #0c0c0c; font: var(--fett) clamp(2.2rem, 11.5vw, 4rem) / 1.2 var(--font-display); text-transform: uppercase; letter-spacing: .01em; overflow-wrap: anywhere; }
  .rw-back span { display: inline-block; }
  .rw-rec { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; justify-items: start; align-content: start; }
  .rw-rec .rw-wave, .rw-deck .rw-wave { width: 100%; }
  .rw-hint { min-height: 2.6em; line-height: 1.3; font-weight: 700; }
  .rw-msg { min-height: 1.3em; line-height: 1.3; font-weight: 700; }
  .buehne .rw-msg { color: #fff; }
  .rw-main { min-width: 8.6em; }
  .rw-skip { font-size: var(--t-sm); text-align: left; min-height: 3.4em; }
  @media (min-width: 620px) { .rw-speak { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 36px; } .rw-back { font-size: 3.2rem; } }

  .rw-deck { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; justify-items: start; align-content: start; }
  .rw-guess { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .rw-side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; }
  .rw-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .rw-form label { margin: 0; font: var(--fett) var(--t-lg) / 1.2 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; }
  .rw-form input { font-size: max(16px, var(--t-base)); }
  .rw-form input:disabled { background: var(--wash); color: var(--ink); opacity: 1; border-color: var(--hairline); }
  .rw-dunno:disabled { visibility: hidden; }
  .rw-help { font-size: var(--t-sm); }
  @media (min-width: 620px) { .rw-guess { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 36px; } }

  /* Auflösung: Die Wörter drehen sich vom Umgedrehten (schwarz) ins Richtige (weiß) */
  .rw-solve { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .rw-truth { display: grid; gap: 8px; }
  .rw-truth + .rw-deck { margin-top: -20px; padding-top: 0; }
  .rw-cards { display: flex; flex-wrap: wrap; gap: 3px; }
  .rw-card { position: relative; display: block; perspective: 700px; font: var(--fett) var(--t-2xl) / 1.35 var(--font-display); text-transform: uppercase; }
  .rw-front, .rw-rev { display: grid; place-items: center; padding: .02em .3em; background: #fff; color: #0c0c0c; backface-visibility: hidden; -webkit-backface-visibility: hidden; white-space: nowrap; }
  .rw-rev { position: absolute; inset: 0; background: #0c0c0c; color: #fff; transform: rotateX(180deg); visibility: hidden; }
  .live .rw-rev { visibility: visible; animation: rw-hide 520ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 160ms + 500ms); }
  .live .rw-front { animation: rw-show 520ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 160ms + 500ms); }
  @keyframes rw-show { from { transform: rotateX(-180deg); } to { transform: none; } }
  @keyframes rw-hide { from { transform: none; } to { transform: rotateX(180deg); } }

  /* Antworten: Streifen mit den Punkten in der Farbe der Person, erkannte Wörter schwarz hinterlegt */
  .rw-answers { display: grid; gap: 3px; }
  .rw-answers li { display: grid; grid-template-columns: minmax(0, 7.5em) minmax(0, 1fr) 3.4rem; align-items: center; gap: 0 12px; min-height: 52px; padding-left: 12px; background: var(--wash); }
  .live .rw-answers li { animation: sp-in 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 90ms + 1150ms); }
  .rw-who { display: flex; min-width: 0; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; }
  .rw-who .marker { display: none; }
  .rw-said { overflow-wrap: anywhere; line-height: 1.6; padding: 6px 0; }
  .rw-said .hit { font-weight: 700; padding: .1em .35em; background: #0c0c0c; color: #fff; }
  .rw-said .miss { color: var(--muted); text-decoration: line-through; text-decoration-thickness: 2px; }
  .rw-avg { color: var(--muted); }
  .rw-answers b { grid-column: 3; grid-row: 1 / span 2; align-self: stretch; display: grid; place-items: center; background: var(--c); color: #fff; font: var(--fett) var(--t-lg) / 1 var(--font-display); }
  .rw-full { grid-column: 2 / 3; justify-self: start; margin-bottom: 8px; padding: 0 .45em; background: var(--p1); color: #fff; font: var(--fett) var(--t-base) / 1.45 var(--font-display); text-transform: uppercase; transform: rotate(-2deg); }
  .live .rw-full { animation: rw-stamp 340ms cubic-bezier(.2,.8,.2,1) calc(var(--k) * 90ms + 1600ms) both; }
  @keyframes rw-stamp { from { opacity: 0; transform: rotate(-2deg) scale(1.9); } }
  @media (max-width: 519px) { .rw-answers li { grid-template-columns: minmax(0, 1fr) 3.4rem; padding-top: 4px; } .rw-answers .rw-said { grid-area: 2 / 1; padding-top: 0; } .rw-answers b { grid-area: 1 / 2 / 4 / 3; margin-top: -4px; } .rw-full { grid-column: 1; } }
  .rw-foot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }

  .rw-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .rw-past { margin-top: 8px; }
  .rw-past li { display: grid; grid-template-columns: minmax(0, 6.5em) minmax(0, 1fr); gap: 0 12px; align-items: center; padding: 8px 0; border-top: 3px solid var(--ink); font-weight: 700; }
  .rw-past-by { padding: 0 .5em; background: var(--c); color: #fff; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; }
  .rw-past li > .muted { grid-column: 2; font-size: var(--t-sm); font-weight: 400; }

  .sp-tv .rw-tape { width: 26rem; }
  .sp-tv .rw-rule, .sp-tv .rw-hint { font-size: var(--t-lg); }
  .sp-tv .rw-start { min-height: calc(100vh - 11rem); grid-template-columns: 26rem minmax(0, 1fr); gap: 4rem; align-content: center; align-items: center; }
  .sp-tv .rw-guess { grid-template-columns: 29.5rem minmax(0, 1fr); gap: 2.5rem; align-items: start; }
  .sp-tv .rw-guess .rw-deck { min-height: calc(100vh - 11rem); }
  .sp-tv .rw-side { gap: 2.4vh; }
  .sp-tv .rw-wave { height: 7.5rem; gap: 4px; }
  .sp-tv .rw-solve { grid-template-columns: 18.5rem minmax(0, 1fr); gap: 0 2rem; align-items: start; }
  .sp-tv .rw-truth { grid-column: 1 / -1; padding: 1rem 1.75rem 1.2rem; }
  .sp-tv .rw-truth + .rw-deck { margin: 0; padding: 0 1.75rem 1.4rem; }
  .sp-tv .rw-label { font-size: var(--t-md); }
  .sp-tv .rw-card { font-size: var(--t-3xl); }
  .sp-tv .rw-solve .rw-tape { width: 15rem; }
  .sp-tv .rw-solve .rw-wave { height: 4.5rem; }
  .sp-tv .rw-answers { margin-top: 3px; }
  .sp-tv .rw-answers li { font-size: var(--t-md); min-height: 0; grid-template-columns: minmax(0, 7em) minmax(0, 1fr) auto 4.6rem; gap: 0 1.2rem; }
  .sp-tv .rw-who { font-size: var(--t-md); }
  .sp-tv .rw-said { padding: .5vh 0; }
  .sp-tv .rw-answers .rw-full { grid-area: 1 / 3; margin: 0; font-size: var(--t-base); }
  .sp-tv .rw-answers b { grid-area: 1 / 4; font-size: var(--t-xl); }
  .sp-tv .rw-solve .sp-next { grid-column: 2; margin-top: 1vh; }
  .sp-tv .rw-end { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 3vw; }
  .sp-tv .rw-past li { grid-template-columns: minmax(0, 7em) minmax(0, 1fr) auto; padding: .6vh 0; font-size: var(--t-md); }
  .sp-tv .rw-past li > .muted { grid-column: auto; font-size: var(--t-base); }
`;
