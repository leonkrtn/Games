// Sprücheklopfer: Reihum macht jemand ein Bild (Kamera oder Galerie), alle anderen schreiben einen Spruch dazu.
// Dann geben alle jedem fremden Spruch eine Note von eins bis zehn, ohne zu wissen, von wem er ist. Der Durchschnitt
// sind die Punkte. Wer das Bild gemacht hat, bewertet mit und sammelt in dieser Runde keine Punkte (alle sind
// gleich oft dran).
//
// Ablauf pro Runde: foto → spruch → noten → aufloesung. Am Ende hängt aus jeder Runde das Polaroid mit dem besten
// Spruch an der Wand. Die Bilder bleiben dafür bis zum nächsten Spiel (die Plattform löscht sie dann).
//
// Bildschirm: das Bild groß, beim Bewerten alle Sprüche ohne Namen daneben, dann drehen sich Noten und Namen um.

import { setNote, allNoted, notesFor, average, ratePanel, notesHtml, NT_STYLE } from '../lib/noten.js';
import {
  zehntel, zehntelWort, shuffle, clean, ids, nameOf, isFile, standingsResult,
  put, frame, crewHtml, crew, waitText, nextHtml, next, standingsHtml, photos, forget, SP_STYLE,
} from '../lib/bausteine.js';
import { openCamera, fileToCanvas, CAM_STYLE } from '../lib/kamera.js';
import { INSTANT_CAMERA, ROSETTE } from '../lib/spiele-art.js';

export const meta = {
  name: 'Sprücheklopfer',
  description: 'Reihum macht jemand ein Bild, alle anderen schreiben den Spruch dazu. Bewertet wird, ohne zu wissen, von wem er ist.',
  players: [2, 6],
  options: [
    {
      id: 'mal',
      label: 'Jeder macht',
      choices: [{ value: 1, label: 'Ein Bild' }, { value: 2, label: 'Zwei Bilder' }, { value: 3, label: 'Drei Bilder' }],
    },
  ],
};

const MAX_TEXT = 80;

// ---------- Spielablauf (Server) ----------

const words = (t, form) => {
  if (form === 'mit') return t === 10 ? 'einem Punkt' : `${zehntelWort(t)} Punkten`;
  if (form === 'haben') return t === 10 ? 'einen Punkt' : `${zehntelWort(t)} Punkte`;
  return zehntelWort(t);
};
const writers = (s) => ids(s).filter((id) => id !== s.by);
const targets = (s, me) => s.slips.flatMap((x, i) => (x.by === me ? [] : [i]));
const noted = (s, id) => allNoted(s.votes, id, targets(s, id));

export function setup(players, options = {}) {
  const s = {
    players: players.map(({ id, name }) => ({ id, name })),
    mal: [1, 2, 3].includes(options.mal) ? options.mal : 1,
    first: Math.floor(Math.random() * players.length),
    round: 0,
    totals: Object.fromEntries(players.map((p) => [p.id, 0])), // in Zehnteln
    past: [], // [{ by, pic, best: [{ by, text }], avg }]
  };
  startRound(s);
  return s;
}
const rounds = (s) => s.players.length * s.mal;

function startRound(s) {
  Object.assign(s, {
    phase: 'foto',
    by: ids(s)[(s.first + s.round) % s.players.length], // wer das Bild macht
    pic: null, // { id, w, h }
    texts: {}, // geheim: { [id]: Spruch }
    slips: [], // beim Bewerten: [{ by, text }] in zufälliger Reihenfolge
    votes: {}, // { [wer]: { [Nummer]: note } }
    sums: null,
    ready: [],
  });
}

export function action(s, { player, type, data }) {
  if (s.result || !ids(s).includes(player)) return;
  switch (type) {
    case 'foto': {
      if (s.phase !== 'foto') return;
      if (player !== s.by) throw new Error(`Das Bild macht diesmal ${nameOf(s, s.by)}.`);
      const [w, h] = [Number(data?.w), Number(data?.h)];
      if (!isFile(data?.id) || !(w > 0) || !(h > 0)) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
      s.pic = { id: data.id, ar: Math.round((w / h) * 1000) / 1000 };
      s.phase = 'spruch';
      return;
    }
    case 'spruch': {
      if (s.phase !== 'spruch') return;
      if (player === s.by) throw new Error('Zu deinem Bild schreiben die anderen.');
      const text = clean(data?.text, MAX_TEXT);
      if (!text) throw new Error('Schreib einen Spruch.');
      s.texts[player] = text;
      if (writers(s).every((id) => s.texts[id])) {
        s.slips = shuffle(writers(s).map((id) => ({ by: id, text: s.texts[id] })));
        s.texts = {};
        s.phase = 'noten';
      }
      return;
    }
    case 'zurueck':
      if (s.phase === 'spruch') delete s.texts[player];
      return;
    case 'note':
      if (s.phase !== 'noten') return;
      setNote(s.votes, player, targets(s, player), data?.k, data?.n);
      if (ids(s).every((id) => noted(s, id))) {
        s.sums = s.slips.map((_, i) => average(s.votes, i));
        s.slips.forEach((x, i) => (s.totals[x.by] += s.sums[i]));
        s.phase = 'aufloesung';
      }
      return;
    case 'weiter':
      if (s.phase !== 'aufloesung' || data?.r !== s.round) return;
      if (!s.ready.includes(player)) s.ready.push(player);
      if (s.ready.length === s.players.length) nextRound(s);
      return;
  }
}

function nextRound(s) {
  const avg = Math.max(...s.sums);
  s.past.push({ by: s.by, pic: s.pic, avg, best: s.slips.filter((_, i) => s.sums[i] === avg) });
  s.round++;
  if (s.round < rounds(s)) return startRound(s);
  Object.assign(s, { phase: 'ende', by: null, pic: null, texts: {}, slips: [], votes: {}, sums: null, ready: [] });
  s.result = standingsResult(s, { words, nothing: 'Niemand hat Punkte.' });
}

export function waitingFor(s) {
  if (s.result) return [];
  if (s.phase === 'foto') return [s.by];
  if (s.phase === 'spruch') return writers(s).filter((id) => !s.texts[id]);
  if (s.phase === 'noten') return ids(s).filter((id) => !noted(s, id));
  return ids(s).filter((id) => !s.ready.includes(id));
}

export function notices(s, before) {
  if (s.result) return [];
  if (s.round !== before.round) return [{ to: s.by, text: 'Du bist mit dem Bild dran.' }];
  if (s.phase === before.phase) return [];
  if (s.phase === 'spruch') return writers(s).map((to) => ({ to, text: `${nameOf(s, s.by)} hat ein Bild gemacht. Schreib den Spruch dazu.` }));
  if (s.phase === 'noten') return ids(s).filter((id) => !noted(s, id)).map((to) => ({ to, text: 'Alle Sprüche sind da. Jetzt wird bewertet.' }));
  if (s.phase === 'aufloesung') return ids(s).map((to) => ({ to, text: 'Aufgelöst: Schau, wer den besten Spruch hatte.' }));
  return [];
}

// Geheim: die Sprüche der anderen, bis alle da sind; danach, von wem sie sind und welche Noten es gab.
export function view(s, me) {
  const { first, ...v } = s;
  if (s.phase === 'spruch') {
    v.texts = s.texts[me] ? { [me]: s.texts[me] } : {};
    v.done = Object.keys(s.texts);
  } else if (s.phase === 'noten') {
    v.slips = s.slips.map((x) => ({ by: x.by === me ? me : null, text: x.text }));
    v.votes = s.votes[me] ? { [me]: s.votes[me] } : {};
    v.noted = ids(s).filter((id) => noted(s, id));
  }
  return v;
}
export const screen = (s) => view(s, null);

export function points(s) {
  return Object.fromEntries(ids(s).map((id) => [id, s.totals[id] / 10]));
}

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

// ---------- Anzeige ----------

const ratio = (ar) => Math.max(0.72, Math.min(1.6, ar)); // sehr schmale oder breite Bilder bekommen Rand statt Beschnitt
// Abzug mit weißem Rand, der Spruch steht im breiten Streifen darunter
const pola = (pic, caption, alt, cls = '') => `<figure class="kl-pola ${cls}" style="--ar:${ratio(pic.ar)}"><img data-foto="${pic.id}" alt="${alt}"><figcaption>${caption}</figcaption></figure>`;

export function render(el, s, game) {
  const mine = s.by === game.me;
  const body = frame(el, s, game, {
    cls: 'kl',
    key: `${s.round}:${s.phase}`,
    round: s.round,
    rounds: rounds(s),
    note: s.result ? '' : mine ? 'Dein Bild' : `Bild von ${game.esc(game.name(s.by))}`,
    fmt: zehntel,
    build: (b) => BUILD[s.phase](b, s, game, mine),
  });
  UPDATE[s.phase]?.(body, s, game, mine);
  photos(body, game);
  forget(s.phase === 'ende' ? s.past.map((r) => r.pic.id) : s.pic ? [s.pic.id] : []);
}

const altOf = (s, game) => `Bild von ${game.esc(game.name(s.by))}`;

const BUILD = {
  foto(b, s, game, mine) {
    const art = `<div class="kl-cam sp-in">${INSTANT_CAMERA}</div>`;
    if (!mine) {
      b.innerHTML = `<div class="kl-start">${art}<div class="kl-start-text"><p class="kl-big">${game.esc(game.name(s.by))} macht ein Bild.</p>
        <p class="kl-rule">Danach ${game.tv ? 'schreiben alle anderen' : s.players.length > 2 ? 'schreibt ihr anderen' : 'schreibst du'} einen Spruch dazu.</p></div></div>`;
      return;
    }
    const one = s.players.length === 2;
    b.innerHTML = `<div class="kl-start is-mine">${art}<div class="kl-preview" hidden></div><div class="kl-start-text">
      <p class="kl-big">Du machst das Bild.</p>
      <p class="kl-rule">Irgendetwas um dich herum oder ein Fund aus deiner Galerie. ${one ? `${game.esc(game.name(writers(s)[0]))} schreibt` : 'Die anderen schreiben'} einen Spruch dazu.</p>
      <div class="row kl-pick"><button type="button" class="btn primary kl-snap">Foto machen</button><label class="btn kl-file">Aus der Galerie<input type="file" accept="image/*"></label></div>
      <div class="row kl-sure" hidden><button type="button" class="btn primary kl-send">Dieses nehmen</button><button type="button" class="btn kl-other">Anderes Bild</button></div>
      <p class="kl-msg bad" role="alert"></p></div></div>`;
    pickPhoto(b, game);
  },

  spruch(b, s, game, mine) {
    const who = writers(s);
    if (game.tv || mine) {
      b.innerHTML = `<div class="kl-two"><div class="kl-left ${game.prev ? 'eject' : ''}">${pola(s.pic, '', altOf(s, game))}</div>
        <div class="kl-right"><p class="kl-big">${mine ? (who.length === 1 ? `${game.esc(game.name(who[0]))} schreibt einen Spruch.` : 'Die anderen schreiben ihre Sprüche.') : 'Was passt zu diesem Bild?'}</p>
        ${who.length > 1 || game.tv ? crewHtml(s, game, who) : ''}<p class="sp-status" aria-live="polite"></p></div></div>`;
      return;
    }
    b.innerHTML = `<div class="kl-two"><div class="kl-left ${game.prev ? 'eject' : ''}">${pola(s.pic, '', altOf(s, game))}</div>
      <div class="kl-right"><form class="kl-form" data-action="spruch" autocomplete="off">
        <label for="kl-in">Dein Spruch zu diesem Bild</label>
        <textarea id="kl-in" name="text" rows="2" maxlength="${MAX_TEXT}" required enterkeyhint="send"></textarea>
        <div class="kl-row"><button class="btn primary kl-go">Abgeben</button><button type="button" class="btn kl-undo" data-action="zurueck" disabled>Ändern</button><span class="kl-left-n num muted" aria-hidden="true"></span></div>
      </form>${who.length > 1 ? crewHtml(s, game, who) : ''}<p class="sp-status" aria-live="polite"></p></div></div>`;
    // Was man tippt, steht sofort unter dem Foto
    const input = b.querySelector('#kl-in');
    const strip = b.querySelector('figcaption');
    const live = () => {
      strip.textContent = clean(input.value, MAX_TEXT);
      b.querySelector('.kl-left-n').textContent = String(MAX_TEXT - [...input.value].length);
    };
    input.value = s.texts[game.me] ?? '';
    input.addEventListener('input', live);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      input.form.requestSubmit();
    });
    live();
  },

  noten(b, s, game) {
    b.innerHTML = game.tv
      ? `<div class="kl-two"><div class="kl-left">${pola(s.pic, '', altOf(s, game))}</div><div class="kl-right">${slips(s, game)}<p class="sp-status"></p></div></div>`
      : `<div class="kl-rate" style="--ar:${ratio(s.pic.ar)}"></div><p class="sp-status" aria-live="polite"></p>`;
  },

  aufloesung(b, s, game) {
    const live = game.prev?.phase === 'noten';
    b.innerHTML = `<div class="kl-two ${live ? 'live' : ''}" style="--m:${s.slips.length};--wait:${live ? s.slips.length * 260 + 500 : 0}ms"><div class="kl-left">${pola(s.pic, `<span class="kl-won">${game.esc(s.slips[s.sums.indexOf(Math.max(...s.sums))].text)}</span>`, altOf(s, game))}</div>
      <div class="kl-right">${slips(s, game, true)}${game.tv ? '<div class="sp-next"><p class="sp-status"></p></div>' : ''}</div></div>
      ${game.tv ? '' : `<div class="kl-foot">${standingsHtml(s, game, { fmt: zehntel, gains: gains(s) })}${nextHtml(s.round, s.round + 1 >= rounds(s))}</div>`}`;
  },

  ende(b, s, game) {
    // Am Fernseher passen sechs an die Wand: die besten
    const show = game.tv ? [...s.past].sort((x, y) => y.avg - x.avg).slice(0, 6) : s.past;
    b.innerHTML = `<div class="kl-end">${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
      <section><h3 class="sp-title">Die besten Sprüche</h3><ul class="kl-wall ${show.length > 3 ? 'two-rows' : ''}">${show
        .map((r, i) => `<li class="sp-in" style="--d:${i + 2};--r:${[-1.6, 1.2, -0.7, 1.8, -1.1, 0.8][i % 6]}deg">${pola(r.pic, game.esc(r.best[0].text), `Bild von ${game.esc(game.name(r.by))}`, 'small')}
          <p class="kl-by"><span class="sp-name" style="color:${game.color(r.best[0].by)}">${game.esc(game.name(r.best[0].by))}</span><b class="num">${zehntel(r.avg)}</b></p></li>`)
        .join('')}</ul></section></div>`;
  },
};

const gains = (s) => Object.fromEntries(s.slips.map((x, i) => [x.by, s.sums[i]]));

// Die Sprüche untereinander; bei der Auflösung mit Note, Name und Einzelnoten, der beste zuletzt
function slips(s, game, reveal = false) {
  const order = reveal ? s.slips.map((_, i) => i).sort((a, b) => s.sums[a] - s.sums[b]) : [];
  const top = reveal ? Math.max(...s.sums) : 0;
  return `<ol class="kl-slips n${s.slips.length} ${reveal ? 'reveal' : ''}">${s.slips
    .map((x, i) => `<li class="${reveal ? '' : 'sp-in'}" style="--d:${i};--k:${reveal ? order.indexOf(i) : 0}${reveal ? `;--c:${game.color(x.by)}` : ''}">
      <span class="kl-mark num">${reveal ? `<b class="kl-score">${zehntel(s.sums[i])}</b>` : i + 1}</span>
      <span class="kl-slip"><span class="kl-text">${game.esc(x.text)}</span>
      ${reveal ? `<span class="kl-meta"><span class="kl-who"><span class="marker"></span><span class="sp-name">${x.by === game.me ? 'Du' : game.esc(game.name(x.by))}</span></span>${notesHtml(notesFor(s.votes, i), game)}</span>` : ''}</span>
      ${reveal && s.sums[i] === top && s.slips.length > 1 ? `<span class="kl-best">${ROSETTE}</span>` : ''}</li>`)
    .join('')}</ol>`;
}

const UPDATE = {
  spruch(b, s, game, mine) {
    crew(b, s.done);
    const open = writers(s).filter((id) => !s.done.includes(id));
    let status = game.tv ? waitText(open, game, 'schreiben') : '';
    if (!game.tv && !mine) {
      const text = s.texts[game.me];
      const input = b.querySelector('#kl-in');
      input.disabled = Boolean(text);
      b.querySelector('.kl-go').disabled = Boolean(text);
      b.querySelector('.kl-undo').disabled = !text;
      b.querySelector('.kl-pola').classList.toggle('sent', Boolean(text));
      if (text) b.querySelector('figcaption').textContent = text;
      if (!text && game.prev?.phase === 'spruch' && game.prev.texts[game.me]) input.focus();
      if (text) status = waitText(open, game, '');
    }
    put(b.querySelector('.sp-status'), status);
  },

  noten(b, s, game) {
    const open = ids(s).filter((id) => !s.noted.includes(id));
    if (!game.tv) {
      const mine = s.slips.flatMap((x, i) => (x.by === game.me ? [] : [i]));
      const host = b.querySelector('.kl-rate');
      if (!mine.length) {
        put(host, `${pola(s.pic, game.esc(s.slips[0].text), altOf(s, game))}<p class="kl-big kl-only">${game.esc(game.name(s.by))} bewertet deinen Spruch.</p>`);
      } else {
        ratePanel(host, {
          game,
          votes: s.votes[game.me] ?? {},
          ask: 'Wie gut ist dieser Spruch?',
          items: mine.map((i, k) => ({ key: i, label: `Spruch ${k + 1}`, thumb: `<span class="kl-no num">${k + 1}</span>` })),
          show(stage, it) {
            // Das Foto bleibt stehen, nur der Spruch wechselt
            if (!stage.firstElementChild) stage.innerHTML = pola(s.pic, '', altOf(s, game));
            stage.querySelector('figcaption').textContent = s.slips[it.key].text;
            photos(stage, game);
          },
        });
      }
    }
    put(b.querySelector('.sp-status'), game.tv ? waitText(open, game, 'bewerten') : s.noted.includes(game.me) && open.length && writers(s).length > 1 ? waitText(open, game, '') : '');
  },

  aufloesung(b, s, game) {
    next(b, s, game);
  },
};

// Foto machen oder aussuchen, ansehen, dann erst hochladen
function pickPhoto(b, game) {
  const $ = (q) => b.querySelector(q);
  let canvas = null;
  const say = (t) => ($('.kl-msg').textContent = t);
  const choose = (c) => {
    canvas = c;
    say('');
    $('.kl-preview').hidden = $('.kl-sure').hidden = !c;
    $('.kl-cam').hidden = $('.kl-pick').hidden = Boolean(c);
    if (!c) return;
    $('.kl-preview').replaceChildren(c);
    $('.kl-preview').style.setProperty('--ar', c.width / c.height);
    if (!game.reducedMotion) $('.kl-preview').animate([{ transform: 'translateY(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const send = async (c) => {
    const { id, width, height } = await game.upload(c);
    if ((await game.send('foto', { id, w: width, h: height })) === false) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
  };
  $('.kl-snap').addEventListener('click', () =>
    openCamera({ game, facing: 'environment', title: 'Was siehst du gerade?', countdown: 0, send: 'Dieses nehmen', onShot: send }),
  );
  $('.kl-file input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      choose(await fileToCanvas(file));
    } catch (err) {
      say(err.message);
    }
  });
  $('.kl-other').addEventListener('click', () => choose(null));
  $('.kl-send').addEventListener('click', async () => {
    $('.kl-send').disabled = $('.kl-other').disabled = true;
    try {
      await send(canvas);
    } catch (err) {
      say(err.message);
      if (b.isConnected && $('.kl-send')) $('.kl-send').disabled = $('.kl-other').disabled = false;
    }
  });
}

export const style = `${SP_STYLE}${NT_STYLE}${CAM_STYLE}
  .kl-cam { width: 11rem; max-width: 46vw; overflow: hidden; }
  .kl-cam svg { display: block; width: 100%; }
  .so-foto { animation: kl-eject 5s cubic-bezier(.6,0,.2,1) infinite; }
  @keyframes kl-eject { 0%, 8% { transform: translateY(-46px); } 38%, 88% { transform: none; } 94%, 100% { transform: translateY(60px); } }
  .so-knob { transform-box: fill-box; transform-origin: center; animation: kl-press 5s ease-out infinite; }
  @keyframes kl-press { 0%, 2% { transform: none; } 5% { transform: scale(.78); } 9%, 100% { transform: none; } }

  .kl-big { font: 800 var(--t-xl) / 1.05 var(--font-display); overflow-wrap: break-word; text-wrap: balance; }
  .kl-rule { max-width: 42ch; }
  .kl-start { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 18px 26px; }
  .kl-start-text { flex: 1 1 15em; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .kl-file { margin: 0; position: relative; }
  .kl-file input { position: absolute; inset: 0; width: 100%; height: 100%; min-height: 0; opacity: 0; cursor: pointer; }
  .kl-file:focus-within { box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--ink); }
  .kl-preview { flex: 0 1 20rem; width: min(100%, 20rem, calc(50vh * var(--ar, 1))); border: 1.5px solid var(--ink); border-radius: var(--radius); padding: 8px; }
  .kl-preview canvas { display: block; width: 100%; height: auto; }
  .kl-msg { min-height: 1.3em; line-height: 1.3; font-weight: 700; }

  .kl-pola { width: min(100%, calc(var(--ph, 44vh) * var(--ar) + 22px)); margin: 0; border: 1.5px solid var(--ink); border-radius: var(--radius); background: var(--paper); padding: 10px 10px 0; }
  .kl-pola img { display: block; width: 100%; aspect-ratio: var(--ar); object-fit: contain; background: var(--wash); outline: 1px solid var(--hairline); outline-offset: -1px; opacity: 0; transition: opacity 260ms ease-out; color: var(--muted); font-size: var(--t-sm); }
  .kl-pola img[src], .kl-pola img.missing { opacity: 1; }
  .kl-pola figcaption { display: grid; place-content: center; min-height: 4.2em; padding: .35em .2em .45em; text-align: center; font: 800 var(--t-md) / 1.12 var(--font-display); overflow-wrap: anywhere; text-wrap: balance; }
  .eject .kl-pola { animation: kl-out 620ms cubic-bezier(.2,.8,.2,1) both; }
  @keyframes kl-out { from { opacity: 0; transform: translateY(-44px) rotate(-2deg); } }
  .kl-pola.sent figcaption { animation: kl-ink 320ms cubic-bezier(.2,.8,.2,1); }
  @keyframes kl-ink { from { opacity: 0; transform: scale(1.12); } }

  .kl-two { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .kl-right { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; }
  @media (min-width: 620px) { .kl-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; } }
  .kl-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .kl-form label { margin: 0; }
  .kl-form textarea { resize: none; font-size: max(16px, var(--t-base)); line-height: 1.35; min-height: 5em; }
  .kl-form textarea:disabled { background: var(--wash); color: var(--ink); opacity: 1; border-color: var(--hairline); }
  .kl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .kl-left-n { margin-left: auto; min-width: 1.6em; text-align: right; }

  .kl-rate .kl-pola { --ph: 38vh; }
  .kl-rate .nt-stage { width: fit-content; max-width: 100%; }
  .kl-rate .nt-item, .kl-rate .nt-stage { width: 100%; }
  .kl-rate .nt-stamp { right: auto; left: min(calc(100% - 3.4rem), calc(38vh * var(--ar) - 1.6rem)); }
  .kl-rate + .sp-status { margin-top: 14px; }
  .kl-no { display: grid; place-items: center; min-height: 42px; font-size: var(--t-lg); }
  .kl-only { margin-top: 14px; }
  @media (min-width: 620px) { .kl-rate .nt { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; } .kl-rate .nt-scale { grid-template-columns: repeat(5, minmax(0, 1fr)); } }

  .kl-slips { display: grid; }
  .kl-slips > li { position: relative; display: grid; grid-template-columns: 2.6rem minmax(0, 1fr); gap: 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--hairline); }
  .kl-slips.reveal > li { grid-template-columns: 3.9rem minmax(0, 1fr); padding-right: 2.6rem; }
  .kl-mark { font-size: var(--t-xl); line-height: 1; color: var(--muted); }
  .kl-score { display: block; padding: .1em 0; text-align: center; border: 3px solid var(--ink); border-radius: var(--radius-m); color: var(--c); background: var(--paper); font-size: var(--t-xl); line-height: 1; }
  .kl-slip { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .kl-text { font: 800 var(--t-md) / 1.12 var(--font-display); overflow-wrap: anywhere; }
  .kl-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; font-size: var(--t-sm); }
  .kl-who { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; font-weight: 700; }
  .kl-who .marker { flex: none; color: var(--c); }
  .kl-best { position: absolute; right: 0; top: 10px; width: 2.3rem; }
  .live .kl-score { animation: kl-flip 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 260ms + 300ms); }
  .live .kl-meta { animation: kl-fade 260ms ease-out both; animation-delay: calc(var(--k) * 260ms + 520ms); }
  .live .kl-best { animation: kl-stamp 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 260ms + 480ms); }
  @keyframes kl-flip { from { opacity: 0; transform: perspective(300px) rotateX(-90deg) scale(1.2); } }
  @keyframes kl-fade { from { opacity: 0; } }
  @keyframes kl-stamp { from { opacity: 0; transform: rotate(-30deg) scale(2.2); } }
  .live .kl-won { animation: kl-ink 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 260ms + 620ms); }
  .kl-foot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; margin-top: 24px; }

  .kl-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .kl-wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr)); gap: 22px 18px; margin-top: 14px; align-items: end; }
  .kl-wall li { min-width: 0; }
  .kl-wall .kl-pola { transform: rotate(var(--r)); --ph: 15rem; }
  .kl-pola.small { padding: 7px 7px 0; }
  .kl-pola.small figcaption { font-size: var(--t-base); min-height: 3.6em; }
  .kl-by { display: flex; justify-content: space-between; gap: 10px; margin-top: 8px; font-weight: 700; }

  .sp-tv .kl-cam { width: 17rem; }
  .sp-tv .kl-big { font-size: var(--t-3xl); }
  .sp-tv .kl-rule { font-size: var(--t-lg); }
  .sp-tv .kl-start { min-height: 60vh; align-items: center; justify-content: center; }
  .sp-tv .kl-start-text { flex: 0 1 26em; }
  .sp-tv .kl-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 3vw; }
  .sp-tv .kl-left { display: grid; justify-items: center; }
  .sp-tv .kl-pola { --ph: calc(100vh - 17rem); padding: .8rem .8rem 0; }
  .sp-tv .kl-two .kl-pola figcaption { min-height: 3.2rem; padding: 0; }
  .sp-tv .kl-text { font-size: var(--t-lg); }
  .sp-tv :is(.n1, .n2) .kl-text { font-size: var(--t-xl); }
  .sp-tv .reveal:is(.n4, .n5) .kl-text { font-size: var(--t-md); }
  .sp-tv .kl-slips > li { padding: 1.3vh 0; }
  .sp-tv .kl-meta { font-size: var(--t-base); }
  .sp-tv .kl-end { grid-template-columns: minmax(0, 1fr) minmax(0, 1.7fr); gap: 3.5vw; }
  .sp-tv .kl-wall { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.8vh 1.6rem; margin-top: 1vh; }
  /* An der Wand sind alle Abzüge gleich groß, das Foto passt sich ein */
  .sp-tv .kl-wall .kl-pola { width: 100%; }
  .sp-tv .kl-wall .kl-pola img { aspect-ratio: auto; height: calc(100vh - 26rem); }
  .sp-tv .kl-wall.two-rows .kl-pola img { height: calc((100vh - 30.5rem) / 2); }
  .sp-tv .kl-pola.small figcaption { font-size: var(--t-base); min-height: 2.5em; padding: .2em; }
`;
