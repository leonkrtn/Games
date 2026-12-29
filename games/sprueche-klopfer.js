// Spruchreif: Reihum macht jemand ein Bild (Kamera oder Galerie), alle anderen schreiben einen Spruch dazu.
// Dann geben alle jedem fremden Spruch eine Note von eins bis zehn, ohne zu wissen, von wem er ist. Der Durchschnitt
// sind die Punkte. Wer das Bild gemacht hat, bewertet mit und sammelt in dieser Runde keine Punkte (alle sind
// gleich oft dran).
//
// Ablauf pro Runde: foto → spruch → noten → aufloesung. Am Ende kommt jedes Bild noch einmal mit allen Sprüchen, der
// beste steht im Abzug. Die Bilder bleiben dafür bis zum nächsten Spiel (die Plattform löscht sie dann).
//
// Bildschirm: das Bild groß, beim Bewerten alle Sprüche ohne Namen daneben, dann drehen sich Noten und Namen um.
// Am Ende die Wand mit den besten Sprüchen; ab drei Spielern blättern die Handys dort Bild für Bild (epilogue, show).

import { setNote, allNoted, notesFor, average, ratePanel, notesHtml, NT_STYLE } from '../lib/noten.js';
import {
  zehntel, zehntelWort, shuffle, clean, ids, nameOf, isFile, standingsResult,
  put, frame, crewHtml, crew, waitText, nextHtml, next, standingsHtml, zeige, fernHtml, fern, photos, forget, ruf, SP_STYLE,
} from '../lib/bausteine.js';
import { openCamera, fileToCanvas, CAM_STYLE } from '../lib/kamera.js';
import { INSTANT_CAMERA, ROSETTE } from '../lib/spiele-art.js';

export const meta = {
  name: 'Spruchreif',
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
    past: [], // [{ by, pic, slips: [{ by, text }], sums }], in Partien von früher nur { by, pic, best, avg }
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
  s.past.push({ by: s.by, pic: s.pic, slips: s.slips, sums: s.sums });
  s.round++;
  if (s.round < rounds(s)) return startRound(s);
  Object.assign(s, { phase: 'ende', by: null, pic: null, texts: {}, slips: [], votes: {}, sums: null, ready: [] });
  s.result = standingsResult(s, { words, nothing: 'Niemand hat Punkte.' });
}

// Zu zweit hat jedes Bild nur einen Spruch, dann hängen alle schon an der Wand.
const tafeln = (s) => (s.players.length > 2 ? s.past.length + 1 : 1);
export const epilogue = (s, msg) => zeige(s, tafeln(s), msg);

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
  const show = (game.tv && s.phase === 'ende' && s.show) || 0; // Bildschirm am Ende: null Endstand, dann Bild für Bild
  const body = frame(el, s, game, {
    cls: 'kl',
    key: `${s.round}:${s.phase}:${show}:${s.phase === 'ende' && game.screen ? 1 : 0}`,
    back: show ? show - 1 : null,
    round: s.round,
    rounds: rounds(s),
    note: s.result ? '' : mine ? 'Dein Bild' : `Bild von ${game.esc(game.name(s.by))}`,
    fmt: zehntel,
    build: (b) => BUILD[s.phase](b, s, game, mine),
  });
  UPDATE[s.phase]?.(body, s, game, mine);
  photos(body, game);
  forget([...s.past.map((r) => r.pic.id), ...(s.pic ? [s.pic.id] : [])]); // schon geladen, wenn das Ende kommt
}

const altOf = (s, game) => `Bild von ${game.esc(game.name(s.by))}`;

const BUILD = {
  foto(b, s, game, mine) {
    const art = `<div class="kl-cam sp-in">${INSTANT_CAMERA}</div>`;
    if (!mine) {
      b.innerHTML = `<div class="kl-start buehne rot wisch">${art}<div class="kl-start-text">${ruf(`${game.name(s.by)} macht ein Bild.`, game)}
        <p class="kl-rule">Danach ${game.tv ? 'schreiben alle anderen' : s.players.length > 2 ? 'schreibt ihr anderen' : 'schreibst du'} einen Spruch dazu.</p></div></div>`;
      return;
    }
    const one = s.players.length === 2;
    b.innerHTML = `<div class="kl-start is-mine buehne rot wisch">${art}<div class="kl-preview" hidden></div><div class="kl-start-text">
      ${ruf('Du machst das Bild.', game)}
      <p class="kl-rule">Irgendetwas um dich herum oder ein Fund aus deiner Galerie. ${one ? `${game.esc(game.name(writers(s)[0]))} schreibt` : 'Die anderen schreiben'} einen Spruch dazu.</p>
      <div class="row kl-pick"><button type="button" class="btn primary kl-snap">Foto machen</button><label class="btn kl-file">Aus der Galerie<input type="file" accept="image/*"></label></div>
      <div class="row kl-sure" hidden><button type="button" class="btn primary kl-send">Dieses nehmen</button><button type="button" class="btn kl-other">Anderes Bild</button></div>
      <p class="kl-msg bad" role="alert"></p></div></div>`;
    pickPhoto(b, game);
  },

  spruch(b, s, game, mine) {
    const who = writers(s);
    if (game.tv || mine) {
      b.innerHTML = `<div class="kl-two"><div class="kl-left buehne rot ${game.prev ? 'eject' : ''}">${pola(s.pic, '', altOf(s, game))}</div>
        <div class="kl-right">${ruf(mine ? (who.length === 1 ? `${game.name(who[0])} schreibt einen Spruch.` : 'Die anderen schreiben ihre Sprüche.') : 'Was passt zu diesem Bild?', game)}
        ${who.length > 1 || game.tv ? crewHtml(s, game, who) : ''}<p class="sp-status" aria-live="polite"></p></div></div>`;
      return;
    }
    b.innerHTML = `<div class="kl-two"><div class="kl-left buehne rot ${game.prev ? 'eject' : ''}">${pola(s.pic, '', altOf(s, game))}</div>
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
      ? `<div class="kl-two"><div class="kl-left buehne rot">${pola(s.pic, '', altOf(s, game))}</div><div class="kl-right">${slips(s, game)}<p class="sp-status"></p></div></div>`
      : `<div class="kl-rate" style="--ar:${ratio(s.pic.ar)}"></div><p class="sp-status" aria-live="polite"></p>`;
  },

  aufloesung(b, s, game) {
    const live = game.prev?.phase === 'noten';
    b.innerHTML = `<div class="kl-two ${live ? 'live' : ''}" style="--m:${s.slips.length};--wait:${live ? s.slips.length * 260 + 500 : 0}ms"><div class="kl-left buehne rot">${pola(s.pic, `<span class="kl-won">${game.esc(s.slips[s.sums.indexOf(Math.max(...s.sums))].text)}</span>`, altOf(s, game))}</div>
      <div class="kl-right">${slips(s, game, true)}${game.tv ? '<div class="sp-next"><p class="sp-status"></p></div>' : ''}</div></div>
      ${game.tv ? '' : `<div class="kl-foot">${standingsHtml(s, game, { fmt: zehntel, gains: gains(s) })}${nextHtml(s.round, s.round + 1 >= rounds(s))}</div>`}`;
  },

  ende(b, s, game) {
    if (game.tv && s.show) {
      b.innerHTML = nochmal(s.past[s.show - 1], game);
      return;
    }
    if (!game.tv && s.players.length > 2) {
      b.innerHTML = `<div class="kl-end">${fernHtml(game)}${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
        <section class="kl-alle"><h3 class="sp-title">Alle Bilder und Sprüche</h3>${s.past.map((r) => nochmal(r, game)).join('')}</section></div>`;
      return;
    }
    // Am Fernseher passen sechs an die Wand: die besten
    const all = s.past.map((r) => ({ ...r, top: ranked(r)[0] }));
    const show = game.tv ? all.sort((x, y) => y.top.sum - x.top.sum).slice(0, 6) : all;
    b.innerHTML = `<div class="kl-end">${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
      <section class="buehne rot kl-besten"><h3 class="sp-title">Die besten Sprüche</h3><ul class="kl-wall ${show.length > 3 ? 'two-rows' : ''}">${show
        .map((r, i) => `<li class="sp-in" style="--d:${i + 2};--r:${[-1.6, 1.2, -0.7, 1.8, -1.1, 0.8][i % 6]}deg">${pola(r.pic, game.esc(r.top.text), `Bild von ${game.esc(game.name(r.by))}`, 'small')}
          ${byHtml(r.top, game)}</li>`)
        .join('')}</ul>${game.tv && tafeln(s) > 1 ? '<p class="kl-hint">Mit Weiter auf euren Handys kommt jedes Bild mit allen Sprüchen.</p>' : ''}</section></div>`;
  },
};

// Sprüche einer vergangenen Runde, der beste zuerst: [{ by, text, sum }]
const ranked = (r) => (r.slips ?? r.best).map((x, i) => ({ ...x, sum: r.sums?.[i] ?? r.avg })).sort((a, b) => b.sum - a.sum);
const byHtml = (x, game) => `<p class="kl-by" style="--c:${game.color(x.by)}"><span class="sp-name">${game.esc(game.name(x.by))}</span><b class="num">${zehntel(x.sum)}</b></p>`;

// Ein Bild vom Anfang der Partie noch einmal: im Abzug der beste Spruch, daneben alle anderen
function nochmal(r, game) {
  const [top, ...rest] = ranked(r);
  const alt = `Bild von ${game.esc(game.name(r.by))}`;
  return `<section class="kl-two kl-nochmal"><div class="kl-left buehne rot"><div class="kl-abzug sp-in" style="--ar:${ratio(r.pic.ar)}">${pola(r.pic, game.esc(top.text), alt)}${byHtml(top, game)}</div></div>
    <div class="kl-right"><h4 class="sp-title">${alt}</h4><ol class="kl-slips kl-rest">${rest
      .map((x, i) => `<li class="sp-in" style="--d:${i + 1};--c:${game.color(x.by)}"><span class="kl-mark num">${zehntel(x.sum)}</span>
        <span class="kl-slip"><span class="kl-text">${game.esc(x.text)}</span><span class="kl-meta"><span class="kl-who"><span class="sp-name">${game.esc(game.name(x.by))}</span></span></span></span></li>`)
      .join('')}</ol></div></section>`;
}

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
        put(host, `<div class="kl-left buehne rot">${pola(s.pic, game.esc(s.slips[0].text), altOf(s, game))}</div>${ruf(`${game.name(s.by)} bewertet deinen Spruch.`, game, 'kl-only')}`);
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

  ende(b, s, game) {
    fern(b, s, game, tafeln(s));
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
  .kl-cam { width: 11rem; max-width: 100%; overflow: hidden; }
  .kl-cam svg { display: block; width: 100%; }
  .so-foto { animation: kl-eject 5s cubic-bezier(.6,0,.2,1) infinite; }
  @keyframes kl-eject { 0%, 8% { transform: translateY(-50px); } 38%, 88% { transform: none; } 94%, 100% { transform: translateY(60px); } }
  .so-knob { transform-box: fill-box; transform-origin: center; animation: kl-press 5s ease-out infinite; }
  @keyframes kl-press { 0%, 2% { transform: none; } 5% { transform: scale(.7); } 9%, 100% { transform: none; } }

  .kl-rule { max-width: 42ch; font-size: var(--t-md); line-height: 1.35; font-weight: 600; }
  .kl-start { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; min-height: 21rem; align-content: start; }
  .kl-start-text { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; }
  @media (min-width: 700px) { .kl-start { grid-template-columns: 15rem minmax(0, 1fr); gap: 28px; } .kl-cam { width: 15rem; } }
  .kl-file { margin: 0; position: relative; }
  .kl-file input { position: absolute; inset: 0; width: 100%; height: 100%; min-height: 0; opacity: 0; cursor: pointer; }
  .kl-file:focus-within { box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--ink); }
  .kl-preview { width: min(100%, 20rem, calc(50vh * var(--ar, 1))); background: #fff; padding: 10px; }
  .kl-preview canvas { display: block; width: 100%; height: auto; }
  .kl-msg { min-height: 1.3em; line-height: 1.3; font-weight: 700; color: #fff; }

  /* Weißer Abzug auf Rot, der Spruch groß im Streifen darunter */
  .kl-left { display: grid; justify-items: center; align-content: start; }
  .kl-pola { width: min(100%, calc(var(--ph, 44vh) * var(--ar) + 20px)); margin: 0; background: #fff; color: #0c0c0c; padding: 10px 10px 0; }
  .kl-pola img { display: block; width: 100%; aspect-ratio: var(--ar); object-fit: contain; background: #dcdcdc; opacity: 0; transition: opacity 260ms ease-out; color: #0c0c0c; font-size: var(--t-sm); }
  .kl-pola img[src], .kl-pola img.missing { opacity: 1; }
  .kl-pola figcaption { display: grid; place-content: center; min-height: 4.6em; padding: .4em .2em .5em; text-align: center; font: var(--fett) var(--t-md) / 1.18 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; text-wrap: balance; }
  .eject .kl-pola { animation: kl-out 620ms cubic-bezier(.2,.8,.2,1) both; }
  @keyframes kl-out { from { opacity: 0; transform: translateY(-44px) rotate(-2deg); } }
  .kl-pola.sent figcaption { animation: kl-ink 320ms cubic-bezier(.2,.8,.2,1); }
  @keyframes kl-ink { from { opacity: 0; transform: scale(1.12); } }

  .kl-two { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .kl-right { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; }
  @media (min-width: 620px) { .kl-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; } }
  .kl-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .kl-form label { margin: 0; font: var(--fett) var(--t-lg) / 1.2 var(--font-display); text-transform: uppercase; }
  .kl-form textarea { resize: none; font-size: max(16px, var(--t-base)); line-height: 1.35; min-height: 5em; }
  .kl-form textarea:disabled { background: var(--wash); color: var(--ink); opacity: 1; border-color: var(--hairline); }
  .kl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .kl-left-n { margin-left: auto; min-width: 1.6em; text-align: right; }

  .kl-rate .kl-pola { --ph: 38vh; }
  .kl-rate .nt-stage { margin-inline: -16px; padding: 18px 16px; background: var(--p1); }
  .kl-rate .nt-item { display: grid; justify-items: center; }
  .kl-rate .nt-stamp { right: 14px; top: 8px; background: #0c0c0c; }
  .kl-no { display: grid; place-items: center; min-height: 44px; font: var(--fett) var(--t-lg) / 1 var(--font-display); }
  .kl-only { margin-top: 14px; }
  @media (min-width: 620px) { .kl-rate .nt { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; } .kl-rate .nt-stage { margin: 0; } .kl-rate .nt-scale { grid-template-columns: repeat(5, minmax(0, 1fr)); margin-inline: 0; } }

  /* Sprüche als Streifen: links Nummer bzw. Note in der Farbe dessen, der ihn geschrieben hat */
  .kl-slips { display: grid; gap: 3px; }
  .kl-slips > li { position: relative; display: grid; grid-template-columns: 3.6rem minmax(0, 1fr); gap: 12px; align-items: stretch; min-height: 60px; background: var(--wash); }
  .kl-slips.reveal > li { grid-template-columns: 4.4rem minmax(0, 1fr); padding-right: 3.2rem; }
  .kl-mark { display: grid; place-items: center; background: var(--c, #0c0c0c); color: #fff; font: var(--fett) var(--t-xl) / 1 var(--font-display); }
  .kl-score { font-weight: var(--fett); }
  .kl-slip { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; align-content: center; padding: 9px 0; }
  .kl-text { font: var(--fett) var(--t-md) / 1.18 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; }
  .kl-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: var(--t-sm); }
  .kl-who { display: inline-flex; min-width: 0; max-width: 100%; font-weight: 700; }
  .kl-who .marker { display: none; }
  .kl-best { position: absolute; right: 4px; top: 6px; width: 2.8rem; }
  .live .kl-score { animation: kl-flip 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 260ms + 300ms); }
  .live .kl-meta { animation: kl-fade 260ms ease-out both; animation-delay: calc(var(--k) * 260ms + 520ms); }
  .live .kl-best { animation: kl-stamp 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 260ms + 480ms); }
  @keyframes kl-flip { from { opacity: 0; transform: perspective(300px) rotateX(-90deg) scale(1.2); } }
  @keyframes kl-fade { from { opacity: 0; } }
  @keyframes kl-stamp { from { opacity: 0; transform: rotate(-30deg) scale(2.2); } }
  .live .kl-won { animation: kl-ink 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 260ms + 620ms); }
  .kl-foot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; margin-top: 8px; }

  .kl-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .kl-wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.4rem), 1fr)); gap: 22px 16px; margin-top: 14px; align-items: end; }
  .kl-wall li { min-width: 0; justify-self: center; }
  .kl-wall .kl-pola { transform: rotate(var(--r)); --ph: 15rem; }
  .kl-pola.small { padding: 7px 7px 0; }
  .kl-pola.small figcaption { font-size: var(--t-base); min-height: 3.6em; }
  .kl-by { position: relative; display: flex; justify-content: space-between; gap: 10px; margin-top: 4px; padding: 0 10px; background: var(--c); color: #fff; outline: 3px solid #fff; font: var(--fett) var(--t-base) / 1.7 var(--font-display); text-transform: uppercase; }
  .kl-by b { font-weight: var(--fett); }

  .kl-alle { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .kl-alle .kl-nochmal { gap: 14px 28px; padding-bottom: 18px; }
  .kl-nochmal h4 { margin: 0; }
  .kl-abzug { width: min(100%, calc(var(--ph, 44vh) * var(--ar) + 20px)); }
  .kl-abzug .kl-pola { width: 100%; }
  .kl-rest > li { grid-template-columns: 4.4rem minmax(0, 1fr); padding-right: 12px; }
  .kl-hint { margin-top: 10px; font-weight: 700; }

  .sp-tv .kl-cam { width: 24rem; }
  .sp-tv .kl-rule { font-size: var(--t-lg); }
  .sp-tv .kl-start { min-height: calc(100vh - 11rem); grid-template-columns: 24rem minmax(0, 1fr); gap: 4rem; align-content: center; align-items: center; }
  .sp-tv .kl-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem; }
  .sp-tv .kl-left { padding: 1.4rem; align-content: center; }
  .sp-tv .kl-pola { --ph: calc(100vh - 18.5rem); padding: .8rem .8rem 0; }
  .sp-tv .kl-two .kl-pola figcaption { min-height: 3.4rem; padding: 0; }
  .sp-tv .kl-abzug { --ph: calc(100vh - 21.5rem); }
  .sp-tv .kl-nochmal .kl-right { align-content: center; }
  .sp-tv .kl-slips > li { min-height: 0; }
  .sp-tv .kl-slip { padding: .8vh 0; }
  .sp-tv .kl-text { font-size: var(--t-lg); }
  .sp-tv :is(.n1, .n2) .kl-text { font-size: var(--t-xl); }
  .sp-tv .reveal:is(.n4, .n5) .kl-text { font-size: var(--t-md); }
  .sp-tv .kl-meta { font-size: var(--t-base); }
  .sp-tv .kl-end { grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr); gap: 2rem; }
  .sp-tv .kl-besten { padding: 1rem 1.6rem 1.4rem; }
  .sp-tv .kl-wall { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.6vh 1.6rem; margin-top: 1vh; }
  .sp-tv .kl-wall li { width: 100%; }
  /* An der Wand sind alle Abzüge gleich groß, das Foto passt sich ein */
  .sp-tv .kl-wall .kl-pola { width: 100%; }
  .sp-tv .kl-wall .kl-pola img { aspect-ratio: auto; height: calc(100vh - 28.5rem); }
  .sp-tv .kl-wall.two-rows .kl-pola img { height: calc((100vh - 33.5rem) / 2); }
  .sp-tv .kl-pola.small figcaption { font-size: var(--t-base); min-height: 2.6em; padding: .2em; }
`;
