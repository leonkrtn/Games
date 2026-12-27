// Guck mal: Es kommt eine Situation („Dein Essen kommt nicht“), und jeder macht ein Selfie mit dem Gesicht dazu.
// Dann gibt jeder jedem fremden Selfie eine Note von eins bis zehn, der Durchschnitt sind die Punkte.
//
// Ablauf pro Runde: (idee: reihum denkt sich jemand die Situation aus) → knipsen → noten → aufloesung.
// Die Situation sieht man erst nach dem eigenen „Los“, wenn die Kamera schon läuft; ab dann zählt die eigene Uhr
// (geht auch, wenn nicht alle gleichzeitig da sind). Ist sie um, löst die Kamera selbst aus.
//
// Selfies leben nur eine Runde: Geht es nach der Auflösung weiter, steht keine Bild-id mehr im Zustand, und die
// Plattform löscht die Dateien sofort vom Server (droppedIds in lib/room.js). Am Ende gibt es deshalb keine Galerie.
//
// Bildschirm: wer schon geknipst hat, die Situation erst, wenn alle auf Los getippt haben, dann alle Selfies groß.

import { setNote, allNoted, notesFor, average, ratePanel, notesHtml, NT_STYLE } from '../lib/noten.js';
import {
  zehntel, zehntelWort, shuffle, clean, ids, nameOf, isFile, standingsResult,
  put, frame, waitText, nextHtml, next, standingsHtml, later, photos, forget, ruf, CHECK, SP_STYLE,
} from '../lib/bausteine.js';
import { openCamera, CAM_STYLE } from '../lib/kamera.js';
import { EYE_CAMERA, ROSETTE, viewfinder } from '../lib/spiele-art.js';

export const meta = {
  name: 'Guck mal',
  description: 'Eine Situation, und jeder macht ein Selfie mit dem Gesicht dazu. Ihr bewertet euch gegenseitig, danach sind die Bilder weg.',
  players: [2, 6],
  options: [
    { id: 'runden', label: 'Runden', choices: [{ value: 5, label: 'Fünf' }, { value: 3, label: 'Drei' }, { value: 8, label: 'Acht' }] },
    {
      id: 'zeit',
      label: 'Zeit fürs Selfie',
      choices: [{ value: 60, label: 'Eine Minute' }, { value: 30, label: 'Dreißig Sekunden' }, { value: 0, label: 'Ohne Limit' }],
    },
    {
      id: 'quelle',
      label: 'Situationen',
      choices: [{ value: 'liste', label: 'Aus der Liste' }, { value: 'selbst', label: 'Denkt ihr euch aus' }],
    },
  ],
};

const MAX_TEXT = 90;
const GRACE = 12_000; // ms nach Ablauf: Das Selfie, das beim Ablauf entsteht, muss noch hochgeladen werden

// Situationen: neue nur hinten anhängen (laufende Partien merken sich die Nummern). Höchstens neunzig Zeichen.
const SITUATIONS = `Dein Essen kommt seit einer Stunde nicht.
Der Kellner bringt dein Essen, aber an den Nachbartisch.
Du hast gerade in eine Zitrone gebissen.
Jemand hat dein letztes Stück Pizza gegessen.
Du merkst im Bus, dass du die falschen Schuhe anhast.
Dein Handy fällt dir aufs Gesicht.
Du hast „dir auch“ gesagt, als der Kellner guten Appetit gewünscht hat.
Du trittst nachts barfuß auf einen Legostein.
Der Wecker klingelt und du hast noch zwei Minuten.
Du merkst, dass heute doch erst Donnerstag ist.
Deine Karte wird an der Kasse abgelehnt.
Du hörst deine eigene Stimme auf einer Aufnahme.
Du öffnest die Tür und niemand ist da.
Jemand erzählt dir das Ende deiner Lieblingsserie.
Du hast die Sprachnachricht an die falsche Person geschickt.
Dein Ex steht plötzlich vor dir im Supermarkt.
Du wachst auf und weißt nicht, wo du bist.
Du siehst am Morgen danach deine Nachrichten von gestern Nacht.
Deine Mutter kommentiert dein altes Foto.
Du hast aus Versehen ein Bild von vor drei Jahren geliked.
Dein Date erzählt seit einer Stunde von seinem Hund.
Dein Date sagt: „Eigentlich bin ich noch verheiratet.“
Du hast beim ersten Date Spinat zwischen den Zähnen.
Jemand macht dir auf einer Party einen Heiratsantrag.
Du hast den Schnaps getrunken, der angeblich nach nichts schmeckt.
Der Türsteher sagt: „Du heute nicht.“
Dein Mitbewohner kommt nackt aus dem Bad.
Du hörst die Nachbarn durch die Wand. Schon wieder.
Du hast in der Kirche einen Lachanfall.
Dir entfährt in der stillen Yogastunde ein Pups.
Jemand anderes hat gepupst und alle schauen dich an.
Du gewinnst im Lotto, aber dein Schein ist von letzter Woche.
Du findest zwanzig Euro in deiner alten Jacke.
Der Friseur fragt: „Gefällt es Ihnen?“ Es gefällt dir nicht.
Du winkst zurück, aber die Person hat jemand anderen gemeint.
Eine Spinne sitzt auf deinem Kopfkissen.
Eine Spinne saß auf deinem Kopfkissen. Jetzt ist sie weg.
Dein Chef sagt: „Hast du kurz fünf Minuten?“
Dein Mikrofon war die ganze Videokonferenz an.
Du musst im Meeting erklären, warum du gelacht hast.
Du hast der Chefin „Hab dich lieb“ unter die Mail geschrieben.
Es ist Freitag, sechzehn Uhr, und jemand schickt eine dringende Mail.
Du öffnest die Dusche und das Wasser ist eiskalt.
Das Klopapier ist alle. Das merkst du zu spät.
Du kommst aus dem Klo und merkst, dass deine Hose offen war.
Der Aufzug bleibt stecken, neben dir steht ein Pantomime.
Ein Baby schaut dich in der Bahn seit zehn Minuten an.
Du entdeckst ein Haar in der Suppe. Es ist nicht deins.
Oma fragt, wann du endlich heiratest.
Du bekommst zu Weihnachten schon wieder Socken.
Du tust so, als würdest du dich über das Geschenk freuen.
Alle singen dir ein Geburtstagslied und du weißt nicht, wohin mit dir.
Du hast den Namen der Person vergessen, die gerade vor dir steht.
Deine Lehrerin nimmt dich dran. Du hast nicht zugehört.
Du hast gerade erfahren, dass die Klausur heute ist.
Der Zahnarzt sagt: „Das könnte jetzt ein bisschen ziehen.“
Du siehst dein Spiegelbild und erschrickst.
Du bist ein Goldfisch und hast gerade vergessen, warum.
Du bist eine Katze und jemand hat deinen Karton weggeworfen.
Du bist ein Hund und hörst die Leckerlidose.
Du bist ein Pfau und niemand schaut hin.
Du bist ein Vampir und hast Knoblauchbrot bestellt.
Außerirdische landen und fragen nach dem Weg.
Ein Geist sitzt auf deinem Sofa und schaut deine Serie weiter.
Du hast Superkräfte bekommen: Du kannst Joghurt sprechen hören.
Du bist auf dem Passfoto und darfst nicht lächeln.
Du bist das Model für einen sehr teuren Käse.
Du bist auf dem Cover einer Zeitschrift über Traktoren.
Du bist der Bösewicht und dein Plan geht auf.
Du bist der Bösewicht und deine Mutter ruft an.
Du hast gerade die Weltherrschaft übernommen.
Du bist seit drei Stunden im Möbelhaus.
Du suchst deine Brille. Du hast sie auf.
Du suchst dein Handy, während du damit telefonierst.
Du hast den Satz „Wir müssen reden“ bekommen.
Jemand schreibt seit fünf Minuten und schickt dann nur „ok“.
Du hast den Witz erst nach zehn Minuten verstanden.
Niemand lacht über deinen besten Witz.
Du bist der Einzige, der sich zur Party verkleidet hat.
Der Kater ist da und die Nachbarn bohren.
Du trinkst Orangensaft direkt nach dem Zähneputzen.
Du hast dir die Zunge am Kaffee verbrannt und tust ganz cool.
Der Chilikäse war doch nicht mild.
Du hast heimlich die Schokolade gegessen und wirst gefragt.
Du wirst beim Mitsingen im Auto beobachtet.
Du tanzt allein in der Küche und jemand steht in der Tür.
Du hast auf dem Weg zum Flughafen gemerkt, dass der Pass zu Hause liegt.
Dein Koffer kommt nicht auf dem Band. Alle anderen schon.
Im Flugzeug zieht jemand hinter dir die Schuhe aus.
Im Urlaub kackt dir eine Möwe auf den Kopf.
Eine Möwe klaut dir das Fischbrötchen.
Du bist im Meer und etwas berührt dein Bein.
Du hast im FKK-Bereich deinen Lehrer getroffen.
In der Sauna sitzt plötzlich dein Chef neben dir.
Du hast den Bauch eingezogen und musst jetzt lachen.
Du versuchst im Fitnessstudio, dein Gewicht nicht zu zeigen.
Du steigst die Treppe hoch und da ist keine Stufe mehr.
Du verlierst haushoch und sagst: „Hauptsache dabei.“
Du gewinnst und tust so, als wäre das nichts Besonderes.
Dein Freund erzählt dieselbe Geschichte zum zehnten Mal.
Du sollst ein Geheimnis für dich behalten. Du platzt gleich.
Du wurdest beim Lügen erwischt.
Du musst so tun, als könntest du Wein beurteilen.
Dir hat jemand auf der Straße „Schöne Beine“ hinterhergerufen. Es war dein Opa.
Du bekommst eine Nachricht: „Ich weiß, was du gestern gemacht hast.“
Du hast versehentlich „Papa“ zu deinem Chef gesagt.
Jemand liest über deine Schulter deine Nachrichten mit.
Dein Handy klingelt laut im Theater.
Du gehst an einen Tisch und merkst: falsche Hochzeit.
Der Strauß fliegt genau auf dich zu.
Du findest heraus, dass du adoptiert bist. Von Pinguinen.
Du hast drei Tage nicht geschlafen, aber alles ist gut.
Du stellst fest, dass die Kamera schon lief.`
  .split('\n')
  .map((t) => t.trim())
  .filter(Boolean);

// ---------- Spielablauf (Server) ----------

const withImg = (s) => ids(s).filter((id) => s.shots[id]?.img);
const targets = (s, me) => withImg(s).filter((id) => id !== me);
const noted = (s, id) => allNoted(s.votes, id, targets(s, id));
const words = (t, form) => {
  if (form === 'mit') return t === 10 ? 'einem Punkt' : `${zehntelWort(t)} Punkten`;
  if (form === 'haben') return t === 10 ? 'einen Punkt' : `${zehntelWort(t)} Punkte`;
  return zehntelWort(t);
};

export function setup(players, options = {}) {
  const s = {
    players: players.map(({ id, name }) => ({ id, name })),
    runden: [3, 5, 8].includes(options.runden) ? options.runden : 5,
    zeit: [0, 30, 60].includes(options.zeit) ? options.zeit : 60,
    quelle: options.quelle === 'selbst' ? 'selbst' : 'liste',
    deck: shuffle(SITUATIONS.map((_, i) => i)),
    pos: 0,
    round: 0,
    totals: Object.fromEntries(players.map((p) => [p.id, 0])), // in Zehnteln
    past: [], // [{ text, sums }]
  };
  startRound(s);
  return s;
}

const draw = (s) => SITUATIONS[s.deck[s.pos++ % s.deck.length] % SITUATIONS.length];

function startRound(s) {
  const own = s.quelle === 'selbst';
  Object.assign(s, {
    phase: own ? 'idee' : 'knipsen',
    from: own ? ids(s)[s.round % s.players.length] : null, // wer sich die Situation ausdenkt
    ideas: own ? [draw(s), draw(s), draw(s)] : null,
    text: own ? null : draw(s),
    shots: Object.fromEntries(ids(s).map((id) => [id, { at: null, end: null, done: false, img: null }])),
    votes: {},
    sums: null, // Durchschnitt pro Selfie in Zehnteln
    ready: [],
  });
}

export function action(s, { player, type, data }) {
  if (s.result || !ids(s).includes(player)) return;
  const now = Date.now();
  const shot = s.shots[player];
  switch (type) {
    case 'idee': {
      if (s.phase !== 'idee') return;
      if (player !== s.from) throw new Error(`Diesmal denkt sich ${nameOf(s, s.from)} etwas aus.`);
      const text = clean(data?.text, MAX_TEXT);
      if (text.length < 3) throw new Error('Beschreib kurz eine Situation.');
      s.text = text;
      s.ideas = null;
      s.phase = 'knipsen';
      return;
    }
    case 'los':
      if (s.phase !== 'knipsen' || shot.at) return;
      shot.at = now;
      shot.end = s.zeit ? now + s.zeit * 1000 : null;
      return;
    case 'selfie':
      if (s.phase !== 'knipsen' || !shot.at || shot.done) return;
      if (!isFile(data?.id)) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
      shot.img = data.id;
      shot.done = true;
      if (allShot(s, now)) startNotes(s);
      return;
    case 'ohne': // kein Selfie in dieser Runde (keine Kamera, keine Lust)
      if (s.phase !== 'knipsen' || shot.done) return;
      shot.done = true;
      if (allShot(s, now)) startNotes(s);
      return;
    case 'note':
      if (s.phase !== 'noten') return;
      setNote(s.votes, player, targets(s, player), data?.k, data?.n);
      if (ids(s).every((id) => noted(s, id))) resolve(s);
      return;
    case 'weiter':
      if (s.phase !== 'aufloesung' || data?.r !== s.round) return;
      if (!s.ready.includes(player)) s.ready.push(player);
      if (s.ready.length === s.players.length) nextRound(s);
      return;
  }
}

const allShot = (s, now) => ids(s).every((id) => s.shots[id].done || (s.shots[id].end && now >= s.shots[id].end + GRACE));

export function tick(s, now) {
  if (s.phase === 'knipsen' && allShot(s, now)) startNotes(s);
}

function startNotes(s) {
  s.phase = 'noten';
  if (ids(s).every((id) => noted(s, id))) resolve(s); // höchstens niemand hat geknipst
}

function resolve(s) {
  s.phase = 'aufloesung';
  s.sums = Object.fromEntries(ids(s).map((id) => [id, s.shots[id].img ? average(s.votes, id) : 0]));
  for (const id of ids(s)) s.totals[id] += s.sums[id];
}

function nextRound(s) {
  s.past.push({ text: s.text, sums: s.sums });
  s.round++;
  if (s.round < s.runden) return startRound(s);
  Object.assign(s, { phase: 'ende', shots: {}, votes: {}, sums: null, ready: [], text: null }); // auch die letzten Selfies sind jetzt weg
  s.result = standingsResult(s, { words, nothing: 'Kein einziges Selfie. Niemand gewinnt.' });
}

export function waitingFor(s) {
  if (s.result) return [];
  if (s.phase === 'idee') return [s.from];
  if (s.phase === 'knipsen') return ids(s).filter((id) => !s.shots[id].done);
  if (s.phase === 'noten') return ids(s).filter((id) => !noted(s, id));
  return ids(s).filter((id) => !s.ready.includes(id));
}

export function notices(s, before) {
  if (s.result) return [];
  const all = ids(s);
  if (s.round !== before.round || (before.phase === 'idee' && s.phase === 'knipsen')) {
    if (s.phase === 'idee') return [{ to: s.from, text: 'Neue Runde. Denk dir eine Situation aus.' }];
    return all.map((to) => ({ to, text: 'Eine neue Situation wartet. Zeig dein Gesicht dazu.' }));
  }
  if (before.phase === 'knipsen' && s.phase === 'noten') return all.map((to) => ({ to, text: 'Alle Selfies sind da. Jetzt wird bewertet.' }));
  if (before.phase === 'noten' && s.phase === 'aufloesung') return all.map((to) => ({ to, text: 'Die Noten stehen fest.' }));
  return [];
}

// Geheim: die Situation bis zum eigenen „Los“ (außer für den, der sie sich ausgedacht hat), die Selfies der anderen
// bis zum Bewerten, die Noten der anderen bis zur Auflösung.
export function view(s, me) {
  const { deck, pos, ideas, ...v } = s;
  if (s.phase === 'idee' && me === s.from) v.ideas = ideas;
  if (s.phase === 'knipsen') {
    if (!s.shots[me]?.at && !(me && me === s.from)) v.text = null; // me ist am Bildschirm null, from oft auch
    v.shots = Object.fromEntries(ids(s).map((id) => [id, id === me ? s.shots[id] : { ...s.shots[id], img: null }]));
  }
  if (s.phase === 'noten') {
    v.votes = s.votes[me] ? { [me]: s.votes[me] } : {};
    v.noted = ids(s).filter((id) => noted(s, id));
  }
  return v;
}

export function screen(s) {
  const v = view(s, null);
  if (s.phase === 'knipsen' && ids(s).every((id) => s.shots[id].at || s.shots[id].done)) v.text = s.text;
  return v;
}

export function points(s) {
  return Object.fromEntries(ids(s).map((id) => [id, s.totals[id] / 10]));
}

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

// ---------- Anzeige ----------

const foto = (id, alt) => `<span class="sp-foto"><img data-foto="${id}" alt="${alt}"></span>`;
const situation = (s, game) => ruf(s.text, game, 'gm-text');
const schild = (s, game, cls = '') => `<div class="buehne rot gm-schild ${cls}">${situation(s, game)}</div>`;

export function render(el, s, game) {
  const me = game.me;
  const shot = s.shots?.[me];
  const step = s.phase !== 'knipsen' || game.tv ? '' : shot.done ? 'fertig' : 'offen';
  const body = frame(el, s, game, {
    cls: 'gm',
    key: `${s.round}:${s.phase}:${step}`,
    round: s.round,
    rounds: s.runden,
    note: s.phase === 'ende' ? '' : 'Wird danach gelöscht',
    fmt: zehntel,
    build: (b) => BUILD[s.phase](b, s, game),
  });
  UPDATE[s.phase]?.(body, s, game);
  photos(body, game);
  forget(s.shots ? withImg(s).map((id) => s.shots[id].img) : []);
}

// Reihe der Spieler im Sucher; wer fertig ist, bekommt einen Abzug von hinten mit Haken
const tiles = (s, game, animate) => `<ul class="gm-tiles">${s.players
  .map((p, k) => `<li data-id="${game.esc(p.id)}" style="--c:${game.color(p.id)};--k:${k}" class="${animate ? 'deal' : ''}">
    <span class="gm-tile"><span class="gm-find">${viewfinder(k)}</span><span class="gm-back">${CHECK}</span></span>
    <span class="sp-name">${p.id === game.me ? 'Du' : game.esc(p.name)}</span></li>`)
  .join('')}</ul>`;

const BUILD = {
  idee(b, s, game) {
    const mine = game.me === s.from;
    b.innerHTML = mine
      ? `<div class="gm-idee"><form data-action="idee" autocomplete="off" class="gm-form buehne rot wisch">
          <label for="gm-in">Du denkst dir die Situation aus</label>
          <input id="gm-in" name="text" maxlength="${MAX_TEXT}" required placeholder="Dein Essen kommt nicht." enterkeyhint="send">
          <button class="btn primary">Los geht’s</button></form>
          <p class="gm-or">Oder nimm eine von diesen:</p>
          <ul class="gm-ideas">${s.ideas.map((t, i) => `<li class="sp-in" style="--d:${i}"><button type="button">${game.esc(t)}</button></li>`).join('')}</ul></div>`
      : `<div class="gm-wait buehne rot wisch"><div class="gm-cam sp-in">${EYE_CAMERA}</div>${ruf(`${game.name(s.from)} denkt sich eine Situation aus.`, game, 'gm-text')}</div>`;
    for (const btn of b.querySelectorAll('.gm-ideas button')) {
      btn.addEventListener('click', () => {
        b.querySelector('#gm-in').value = btn.textContent;
        b.querySelector('#gm-in').focus();
      });
    }
  },

  knipsen(b, s, game) {
    const fresh = game.first || game.prev?.phase !== 'knipsen';
    const shot = s.shots[game.me];
    if (game.tv) {
      b.innerHTML = `<div class="gm-shoot"><div class="gm-start buehne rot wisch"><div class="gm-cam sp-in">${EYE_CAMERA}</div><div class="gm-say"></div></div>${tiles(s, game, fresh)}<p class="sp-status"></p></div>`;
      return;
    }
    if (shot.done) {
      b.innerHTML = `<div class="gm-done buehne rot">${shot.img ? `<div class="gm-mine sp-in">${foto(shot.img, 'Dein Selfie')}</div>` : ''}
        <div class="gm-done-text">${s.text ? situation(s, game) : ''}</div></div><p class="sp-status" aria-live="polite"></p>${tiles(s, game, false)}`;
      return;
    }
    const time = { 0: 'Du hast so viel Zeit, wie du willst.', 30: 'Dann hast du dreißig Sekunden.', 60: 'Dann hast du eine Minute.' }[s.zeit];
    b.innerHTML = `<div class="gm-start buehne rot ${fresh ? 'wisch' : ''}"><div class="gm-cam ${fresh ? 'sp-in' : ''}">${EYE_CAMERA}</div>
      <div class="gm-start-text"><div class="gm-say"><p class="gm-rule">Tipp auf Los: Die Kamera geht an, und du siehst die Situation. Mach das Gesicht dazu. ${time}</p></div>
      <div class="row"><button type="button" class="btn primary gm-los">Los</button><button type="button" class="link gm-ohne">Diese Runde ohne Selfie</button></div>
      </div></div><p class="sp-status" aria-live="polite"></p>${tiles(s, game, fresh)}`;
    b.querySelector('.gm-los').addEventListener('click', () => startCamera(b, game));
    const skip = b.querySelector('.gm-ohne');
    skip.addEventListener('click', () => {
      if (skip.dataset.armed) return game.send('ohne');
      skip.dataset.armed = '1';
      skip.textContent = 'Wirklich ohne?';
      later(game, () => {
        delete skip.dataset.armed;
        skip.textContent = 'Diese Runde ohne Selfie';
      }, 3500);
    });
  },

  noten(b, s, game) {
    if (game.tv) {
      b.innerHTML = `<div class="gm-rate-tv">${schild(s, game, 'wisch')}${wall(s, game)}<p class="sp-status"></p></div>`;
    } else {
      b.innerHTML = `<div class="gm-rate">${schild(s, game, 'wisch')}<div class="gm-panel"></div><p class="sp-status" aria-live="polite"></p></div>`;
    }
  },

  aufloesung(b, s, game) {
    b.innerHTML = `<div class="gm-reveal" style="--wait:${game.prev?.phase === 'noten' ? s.players.length * 240 + 500 : 0}ms">${schild(s, game)}${wall(s, game, true)}
      ${game.tv ? '<div class="sp-next"><p class="sp-status"></p></div>' : `<div class="gm-foot">${standingsHtml(s, game, { fmt: zehntel, gains: s.sums })}${nextHtml(s.round, s.round + 1 >= s.runden)}</div>`}</div>`;
  },

  ende(b, s, game) {
    const rows = s.past.map((r) => {
      const top = Math.max(...Object.values(r.sums));
      const best = ids(s).filter((id) => top && r.sums[id] === top);
      return `<li><span class="gm-past-text">${game.esc(r.text)}</span><span class="gm-past-best">${best
        .map((id) => `<span class="gm-past-who" style="--c:${game.color(id)}">${game.esc(game.name(id))}</span>`)
        .join('') || 'niemand'} <b class="num">${zehntel(top)}</b></span></li>`;
    });
    b.innerHTML = `<div class="gm-end">${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
      <section class="gm-past ${rows.length > 5 ? 'long' : ''}"><h3 class="sp-title">Die besten Gesichter</h3><ol>${rows.join('')}</ol><p class="muted gm-gone">Alle Selfies sind gelöscht.</p></section></div>`;
  },
};

// Alle Selfies nebeneinander. Bei der Auflösung drehen sich die Durchschnitte um, der beste zuletzt.
function wall(s, game, reveal = false) {
  const show = reveal ? ids(s) : withImg(s);
  const order = reveal ? [...show].sort((a, b) => s.sums[a] - s.sums[b]) : show;
  const top = reveal ? Math.max(...Object.values(s.sums)) : 0;
  const live = reveal && game.prev?.phase === 'noten';
  return `<ul class="gm-wall n${show.length} ${live ? 'live' : ''}" style="--m:${show.length}">${show
    .map((id, i) => {
      const k = order.indexOf(id);
      const img = s.shots[id].img;
      return `<li class="${reveal ? '' : 'sp-in'}" style="--c:${game.color(id)};--d:${i};--k:${k}">
        <div class="gm-print">${img ? foto(img, `Selfie von ${game.esc(game.name(id))}`) : `<span class="sp-foto gm-empty">${viewfinder(ids(s).indexOf(id))}</span>`}
          ${reveal ? `<b class="gm-score num">${zehntel(s.sums[id])}</b>` : ''}${reveal && top && s.sums[id] === top ? `<span class="gm-best">${ROSETTE}</span>` : ''}</div>
        <p class="gm-who"><span class="marker"></span><span class="sp-name">${id === game.me ? 'Du' : game.esc(game.name(id))}</span></p>
        ${reveal ? (img ? notesHtml(notesFor(s.votes, id), game) : '<p class="gm-no">Kein Selfie.</p>') : ''}</li>`;
    })
    .join('')}</ul>`;
}

const UPDATE = {
  knipsen(b, s, game) {
    const done = ids(s).filter((id) => s.shots[id].done);
    for (const li of b.querySelectorAll('.gm-tiles > li')) {
      li.classList.toggle('done', done.includes(li.dataset.id));
      li.classList.toggle('busy', Boolean(s.shots[li.dataset.id].at) && !done.includes(li.dataset.id));
    }
    const open = ids(s).filter((id) => !done.includes(id));
    if (game.tv) {
      const started = ids(s).every((id) => s.shots[id].at || s.shots[id].done);
      put(b.querySelector('.gm-say'), started && s.text ? `<div class="sp-in">${situation(s, game)}</div>` : '<p class="gm-rule">Tippt auf euren Handys auf Los. Dann geht die Kamera an, und ihr seht die Situation.</p>');
      put(b.querySelector('.sp-status'), waitText(open, game, 'knipsen'));
      return refreshAt(b, s, game);
    }
    const shot = s.shots[game.me];
    if (!shot.done && shot.at) {
      const over = shot.end && game.now() >= shot.end;
      put(b.querySelector('.gm-say'), situation(s, game));
      const btn = b.querySelector('.gm-los');
      const label = over ? 'Zeit ist um' : 'Kamera öffnen';
      if (btn.textContent !== label) btn.textContent = label;
      btn.disabled = Boolean(over);
      b.__cam?.set({ title: s.text, deadline: shot.end });
    }
    const others = open.filter((id) => id !== game.me);
    put(b.querySelector('.sp-status'), shot.done ? waitText(others, game, '') : !others.length ? (s.players.length === 2 ? `${game.esc(game.name(done[0]))} ist fertig. Jetzt du.` : 'Alle anderen sind fertig. Jetzt du.') : '');
    refreshAt(b, s, game);
  },

  noten(b, s, game) {
    const open = ids(s).filter((id) => !s.noted.includes(id));
    if (game.tv) return void put(b.querySelector('.sp-status'), waitText(open, game, 'bewerten'));
    const mine = withImg(s).filter((id) => id !== game.me);
    const panel = b.querySelector('.gm-panel');
    if (!mine.length) put(panel, '<p class="gm-rule">Außer deinem gibt es kein Selfie. Du wirst gerade bewertet.</p>');
    else {
      ratePanel(panel, {
        game,
        votes: s.votes[game.me] ?? {},
        ask: 'Wie gut passt dieses Gesicht?',
        items: mine.map((id) => ({ key: id, label: game.esc(game.name(id)), thumb: `<img data-foto="${s.shots[id].img}" alt="">` })),
        show(stage, it) {
          stage.innerHTML = `${foto(s.shots[it.key].img, `Selfie von ${it.label}`)}<p class="gm-who" style="--c:${game.color(it.key)}"><span class="marker"></span><span class="sp-name">${it.label}</span></p>`;
          photos(stage, game);
        },
      });
    }
    put(b.querySelector('.sp-status'), s.noted.includes(game.me) ? waitText(open, game, '') : '');
  },

  aufloesung(b, s, game) {
    next(b, s, game);
  },
};

// Kamera: Erst wenn sie läuft (oder feststeht, dass sie nicht darf), beginnt die Uhr und die Situation kommt.
async function startCamera(b, game) {
  if (b.__cam?.open) return;
  const cam = (b.__cam = openCamera({
    game,
    facing: 'user',
    aspect: 4 / 5,
    title: 'Gleich kommt die Situation.',
    send: 'Abschicken',
    async onShot(canvas) {
      if (!canvas) {
        if ((await game.send('ohne')) === false) throw new Error('Keine Verbindung. Bitte nochmal.');
        return;
      }
      const { id } = await game.upload(canvas);
      if ((await game.send('selfie', { id })) === false) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
    },
    onClose: () => {
      b.__cam = null;
    },
  }));
  await cam.ready;
  if (cam.open) await game.send('los');
}

// Ist die Zeit der Letzten abgelaufen, einmal beim Server nachfragen (er schaltet dann weiter)
function refreshAt(b, s, game) {
  const ends = ids(s).filter((id) => !s.shots[id].done).map((id) => s.shots[id].end);
  if (!ends.length || ends.some((e) => !e)) return;
  const at = Math.max(...ends) + GRACE + 300;
  if (b.__at === at) return;
  b.__at = at;
  later(game, () => game.refresh(), Math.max(500, at - game.now()));
}

export const style = `${SP_STYLE}${NT_STYLE}${CAM_STYLE}
  .gm-cam { width: 12rem; max-width: 100%; }
  .gm-cam svg { display: block; width: 100%; }
  .ka-iris { animation: gm-look 6s cubic-bezier(.6,0,.2,1) infinite; }
  .ka-lid { transform-box: fill-box; transform-origin: 50% 0; animation: gm-blink 6s ease-in-out infinite; }
  @keyframes gm-look { 0%, 18% { transform: none; } 24%, 42% { transform: translate(-9px, 1px); } 50%, 66% { transform: translate(9px, 1px); } 74%, 100% { transform: none; } }
  @keyframes gm-blink { 0%, 46%, 50%, 92%, 96%, 100% { transform: none; } 48%, 94% { transform: scaleY(2.7); } }

  /* Rote Fläche: Situation, Kamera und Los */
  .gm-rule { max-width: 40ch; font-size: var(--t-md); line-height: 1.35; font-weight: 600; }
  .gm-start, .gm-wait { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .gm-start-text { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .gm-say { min-height: 9.4rem; }
  .gm-start .row { display: grid; justify-items: start; gap: 8px; }
  .gm-los { min-width: 11em; min-height: 60px; font: var(--fett) var(--t-lg) / 1.2 var(--font-display); text-transform: uppercase; }
  .gm-wait { min-height: 21rem; align-content: space-between; }
  .gm-schild { padding-block: 16px 18px; }
  @media (min-width: 700px) { .gm-start { grid-template-columns: 15rem minmax(0, 1fr); gap: 28px; align-items: start; } .gm-cam { width: 15rem; } }

  /* Ein Feld pro Person: Kopf im Sucher, wer fertig ist, dreht sich auf Weiß mit Haken */
  .gm-tiles { display: grid; grid-template-columns: repeat(min(var(--n), 3), minmax(0, 1fr)); gap: 3px; margin-inline: -16px; }
  .gm-tiles li { min-width: 0; position: relative; }
  .gm-tiles li > .sp-name { display: block; padding: 2px 8px; background: var(--c); color: #fff; font: var(--fett) var(--t-base) / 1.55 var(--font-display); text-transform: uppercase; }
  .gm-tile { position: relative; display: block; aspect-ratio: 1; perspective: 700px; background: var(--c); }
  .gm-find, .gm-back { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; transition: transform 480ms cubic-bezier(.2,.8,.2,1); }
  .gm-find { background: var(--c); }
  .gm-find svg { display: block; width: 100%; height: 100%; }
  .gm-back { display: grid; place-items: center; transform: rotateY(180deg); border: 6px solid var(--c); color: var(--c); background: #fff; }
  .gm-back .sp-check { width: 58%; height: 58%; }
  .gm-tiles .done .gm-find { transform: rotateY(-180deg); }
  .gm-tiles .done .gm-back { transform: none; }
  .gm-tiles .done .sp-check path { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset 320ms cubic-bezier(.2,.8,.2,1) 320ms; }
  .gm-tiles .deal { animation: sp-in 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 80ms + 260ms); }
  .su-kopf { transform-box: fill-box; transform-origin: 50% 100%; }
  .gm-tiles .busy .su-kopf { animation: gm-pose 1.5s cubic-bezier(.6,0,.2,1) infinite alternate; }
  @keyframes gm-pose { 0%, 20% { transform: rotate(-5deg); } 80%, 100% { transform: rotate(6deg); } }
  @media (min-width: 700px) { .gm-tiles { margin-inline: 0; grid-template-columns: repeat(min(var(--n), 6), minmax(0, 11rem)); } }

  .gm-done { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .gm-done:has(.gm-mine) { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
  .gm-done .gm-text { font-size: clamp(1.3rem, calc(2.4rem - var(--len, 30) * .018rem), 2.1rem); }

  .gm-idee, .gm-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .gm-form label { margin: 0; font: var(--fett) var(--t-xl) / 1.14 var(--font-display); text-transform: uppercase; text-wrap: balance; }
  .gm-form input { background: #fff; color: #0c0c0c; border-color: #0c0c0c; }
  .gm-form .btn { justify-self: start; }
  .gm-or { margin-top: 4px; font-weight: 700; }
  .gm-ideas li { border-top: 3px solid var(--ink); }
  .gm-ideas li:last-child { border-bottom: 3px solid var(--ink); }
  .gm-ideas button { width: 100%; min-height: 52px; padding: 11px 0; border: 0; background: none; text-align: left; color: inherit; font: 700 var(--t-base) / 1.3 var(--font-body); cursor: pointer; transition: transform 160ms ease-out; }
  .gm-ideas button:hover { background: var(--ink); color: var(--paper); box-shadow: -12px 0 0 var(--ink), 12px 0 0 var(--ink); }

  .gm-rate, .gm-rate-tv, .gm-reveal { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .gm-rate .nt-stage { width: min(100%, 21rem, 40vh); }
  .gm-who { min-width: 0; padding: 1px 10px; background: var(--c); color: #fff; font: var(--fett) var(--t-md) / 1.55 var(--font-display); text-transform: uppercase; display: flex; }
  .gm-who .marker { display: none; }
  .gm-rate .nt-chip img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; background: #dcdcdc; }
  @media (min-width: 560px) { .gm-rate .nt { grid-template-columns: minmax(0, 18rem) minmax(0, 1fr); gap: 24px; } .gm-rate .nt-scale { grid-template-columns: repeat(5, minmax(0, 1fr)); margin-inline: 0; } }

  /* Alle Gesichter als Wand: Rahmen in der Farbe der Person, die Note als Stempel darauf */
  .gm-wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 3px; }
  .gm-wall li { min-width: 0; display: grid; gap: 6px; align-content: start; }
  .gm-print { position: relative; }
  .gm-print .sp-foto { border: 5px solid var(--c); }
  .gm-empty svg { display: block; width: 100%; aspect-ratio: 4 / 5; opacity: .55; }
  .gm-score { position: absolute; right: -2px; bottom: -4px; min-width: 1.9em; padding: .04em .2em; text-align: center; background: #fff; color: #0c0c0c; outline: 5px solid var(--c); font: var(--fett) var(--t-2xl) / 1.15 var(--font-display); transform: rotate(-4deg); }
  .gm-best { position: absolute; left: -8px; top: -12px; width: 4rem; }
  .gm-no { font-size: var(--t-sm); font-weight: 700; }
  .gm-wall .gm-who { margin-top: -6px; }
  .gm-wall:has(.gm-score) .gm-who { padding-right: 5.4rem; }
  .gm-wall.live .gm-score { animation: gm-flip 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 240ms + 350ms); }
  .gm-wall.live .nt-notes { animation: gm-fade 260ms ease-out both; animation-delay: calc(var(--k) * 240ms + 560ms); }
  .gm-wall.live .gm-best { animation: gm-stamp 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 240ms + 520ms); }
  @keyframes gm-flip { from { opacity: 0; transform: rotate(-4deg) perspective(300px) rotateX(-90deg) scale(1.2); } }
  @keyframes gm-fade { from { opacity: 0; } }
  @keyframes gm-stamp { from { opacity: 0; transform: rotate(-30deg) scale(2.2); } }
  .gm-foot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; margin-top: 8px; }

  .gm-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .gm-past ol { margin-top: 8px; }
  .gm-past li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 16px; padding: 10px 0; border-top: 3px solid var(--ink); }
  .gm-past-text { flex: 1 1 14em; min-width: 0; font-weight: 700; }
  .gm-past-best { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; min-width: 0; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; }
  .gm-past-who { padding: 0 .5em; background: var(--c); color: #fff; max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gm-past-best b { padding-left: .3em; font-weight: var(--fett); font-size: var(--t-lg); line-height: 1.2; }
  .gm-gone { margin-top: 10px; font-size: var(--t-sm); }

  /* Bildschirm: alles in einer Reihe, Höhe aus dem Fenster */
  .sp-tv .gm-rule { font-size: var(--t-lg); max-width: 44ch; }
  .sp-tv .gm-wait { min-height: calc(100vh - 11rem); grid-template-columns: 24rem minmax(0, 1fr); gap: 3rem; align-content: center; align-items: center; }
  .sp-tv .gm-wait .gm-cam { width: 24rem; }
  .sp-tv .gm-shoot { display: grid; gap: 1.6vh; }
  .sp-tv .gm-shoot > .gm-start { grid-template-columns: 12rem minmax(0, 1fr); gap: 2.5rem; align-items: center; padding-block: 1.2rem; }
  .sp-tv .gm-shoot .gm-cam { width: 12rem; }
  .sp-tv .gm-say { min-height: 8.6rem; display: grid; align-content: center; }
  .sp-tv .gm-tiles { grid-template-columns: repeat(var(--n), minmax(0, calc(100vh - 32rem))); justify-content: center; margin: 0; }
  .sp-tv .gm-tiles li > .sp-name { font-size: var(--t-md); }
  .sp-tv .gm-rate-tv, .sp-tv .gm-reveal { gap: 2.4vh; }
  .sp-tv .gm-schild { padding: .8rem 1.6rem .9rem; }
  .sp-tv .gm-schild .gm-text { font-size: clamp(1.8rem, calc(3.4rem - var(--len, 30) * .02rem), 3rem); min-height: 1.14em; }
  .sp-tv .gm-wall { grid-template-columns: repeat(var(--m), minmax(0, calc((100vh - 26.5rem) * .8))); justify-content: center; gap: 0 1.2rem; }
  .sp-tv .gm-reveal .gm-wall { grid-template-columns: repeat(var(--m), minmax(0, calc((100vh - 28.5rem) * .8))); }
  .sp-tv .gm-rate-tv .sp-status, .sp-tv .gm-reveal .sp-status { text-align: center; justify-content: center; }
  .sp-tv .gm-score { font-size: var(--t-3xl); }
  .sp-tv .gm-best { width: 5.4rem; }
  .sp-tv .gm-wall:has(.gm-score) .gm-who { padding-right: 6.2rem; }
  .sp-tv .nt-notes li { font-size: var(--t-md); }
  .sp-tv .gm-end { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 3vw; }
  .sp-tv .gm-past li { padding: 1vh 0; font-size: var(--t-md); flex-wrap: nowrap; }
  .sp-tv .gm-past-text { flex: 1 1 0; }
  .sp-tv .gm-past.long li { padding: .55vh 0; font-size: var(--t-base); }
  .sp-tv .gm-gone { font-size: var(--t-md); }
`;
