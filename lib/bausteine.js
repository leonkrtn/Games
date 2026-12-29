// Bausteine für Spiele mit Runden, Fotos und Noten („Guck mal“, „Spruchreif“, „Sträwkcür“): Zahlen als
// Wörter, Rahmen mit Runde und Punkten, wer fertig ist, „Weiter“, Zwischenstand, Fotos laden und vergessen.
// Reines Modul ohne Importe, läuft auf Server und im Browser; alles mit `el` oder `game` nur im Browser.

// ---------- Wörter und Zahlen ----------

const ONES = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf',
  'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

/** Zahl als Wort (die Textschrift hat eine durchgestrichene Null), lange Wörter mit weichem Trennstrich */
export function zahl(n) {
  if (!Number.isInteger(n) || n < 0 || n > 999) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) {
    const one = n % 10;
    return one ? `${one === 1 ? 'ein' : ONES[one]}und\u00ad${TENS[Math.floor(n / 10)]}` : TENS[n / 10];
  }
  const rest = n % 100;
  return `${n < 200 ? 'ein' : ONES[Math.floor(n / 100)]}hundert${rest ? `\u00ad${zahl(rest)}` : ''}`;
}
/** Zehntel als Wort: 75 → „sieben Komma fünf“, 80 → „acht“ */
export const zehntelWort = (t) => `${zahl(Math.floor(t / 10))}${t % 10 ? ` Komma ${zahl(t % 10)}` : ''}`;
/** Zehntel als Ziffern: 75 → „7,5“ */
export const zehntel = (t) => `${Math.floor(t / 10)},${t % 10}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** „Anna“, „Anna und Ben“, „Anna, Ben und Cem“ */
export const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`);

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Freier Text von Spielern: Leerzeichen zusammengefasst, höchstens max Zeichen */
export const clean = (text, max) => [...String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, max).join('');

export const ids = (s) => s.players.map((p) => p.id);
export const nameOf = (s, id) => s.players.find((p) => p.id === id)?.name ?? '?';

/** id einer hochgeladenen Datei (game.upload) */
export const isFile = (id) => typeof id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

/** Ergebnis aus den Punkten. words(n) → „zwölf“, one(n) → true bei genau einem Punkt; nothing: Text, wenn alle null haben */
export function standingsResult(s, { words, nothing }) {
  const t = s.totals;
  const sorted = [...s.players].sort((a, b) => t[b.id] - t[a.id]);
  const top = t[sorted[0].id];
  const best = sorted.filter((p) => t[p.id] === top);
  const two = s.players.length === 2;
  if (!top) return { winners: [], text: nothing };
  if (best.length === s.players.length) {
    return { winners: [], text: `Unentschieden, ${two ? 'beide' : 'alle'} haben ${words(top, 'haben')}.` };
  }
  const winners = best.map((p) => p.id);
  if (two) return { winners, text: `${sorted[0].name} gewinnt ${words(top)} zu ${words(t[sorted[1].id])}.` };
  if (best.length > 1) return { winners, text: `${list(best.map((p) => p.name))} teilen sich den Sieg mit je ${words(top, 'mit')}.` };
  return { winners, text: `${sorted[0].name} gewinnt mit ${words(top, 'mit')}.` };
}

// ---------- Anzeige ----------

/** HTML nur setzen, wenn es sich geändert hat (Knöpfe und Animationen bleiben sonst stehen) */
export function put(el, html) {
  if (!el || el.__html === html) return false;
  el.innerHTML = html;
  el.__html = html;
  return true;
}

export const CHECK = `<svg class="sp-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10.5 L8 15 L16.5 5" pathLength="1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * Rahmen einer Partie: Kopf mit Runde (am Bildschirm dazu die Punkte aller), darunter der Abschnitt der Phase.
 * build(body) läuft nur, wenn sich `key` ändert (neue Phase oder Runde); danach ändert das Spiel gezielt Teile.
 * back: Nummer einer früheren Runde, die am Ende noch einmal gezeigt wird (Vorstellung am Bildschirm).
 */
export function frame(el, s, game, { cls, key, round, rounds, note = '', fmt, build, back = null }) {
  let root = el.querySelector(':scope > .sp');
  if (!root) {
    el.innerHTML = `<div class="sp ${cls} ${game.tv ? 'sp-tv' : ''} ${s.players.length > 2 ? 'many' : ''}" style="--n:${s.players.length}">
      <div class="sp-head"><p class="sp-round"></p><p class="sp-note"></p>${game.tv ? '<ul class="sp-totals" aria-label="Punkte"></ul>' : ''}</div>
      <div class="sp-body"></div></div>`;
    root = el.firstElementChild;
  }
  root.dataset.phase = s.phase;
  put(root.querySelector('.sp-round'), s.result && back === null ? 'Ende' : `Runde <span class="num">${Math.min((back ?? round) + 1, rounds)}</span> von <span class="num">${rounds}</span>`);
  put(root.querySelector('.sp-note'), note);
  const totals = root.querySelector('.sp-totals');
  if (totals) {
    if (!totals.children.length) {
      totals.innerHTML = s.players
        .map((p) => `<li style="--c:${game.color(p.id)}"><span class="marker"></span><span class="sp-name">${game.esc(p.name)}</span><b class="num"></b></li>`)
        .join('');
    }
    s.players.forEach((p, i) => put(totals.children[i].lastElementChild, fmt(s.totals[p.id])));
  }
  const body = root.querySelector('.sp-body');
  if (body.dataset.key !== key) {
    body.dataset.key = key;
    build(body);
  }
  return body;
}

/** Wer schon fertig ist: Namen mit Haken, der sich einzeichnet. HTML einmal, danach crew(el, done). */
export const crewHtml = (s, game, who = ids(s)) => `<ul class="sp-crew">${who
  .map((id) => `<li data-id="${game.esc(id)}" style="--c:${game.color(id)}"><span class="sp-box">${CHECK}</span><span class="sp-name">${id === game.me ? 'Du' : game.esc(game.name(id))}</span></li>`)
  .join('')}</ul>`;
export function crew(el, done) {
  for (const li of el.querySelectorAll('.sp-crew > li')) li.classList.toggle('done', done.includes(li.dataset.id));
}

/** „Warte auf Ben und Cem.“, ab vier Namen „Warte auf vier andere.“; am Bildschirm ab drei „Noch drei …“ (verb) */
export function waitText(open, game, verb) {
  const rest = open.filter((id) => id !== game.me);
  if (!rest.length) return '';
  if (rest.length > (game.tv ? 2 : 3)) return game.tv ? `Noch ${zahl(rest.length)} ${verb}.` : `Warte auf ${zahl(rest.length)} andere.`;
  return `Warte auf ${list(rest.map((id) => game.esc(game.name(id))))}.`;
}

/** „Weiter“ nach einer Auflösung: Es geht weiter, wenn alle getippt haben. HTML einmal, danach next(el, …). */
export const nextHtml = (round, last) => `<div class="sp-next"><button type="button" class="btn primary" data-action="weiter" data-value='{"r":${round}}'>${last ? 'Zum Endstand' : 'Nächste Runde'}</button><p class="sp-status" aria-live="polite"></p></div>`;
export function next(el, s, game) {
  const btn = el.querySelector('.sp-next .btn');
  const mine = s.ready.includes(game.me);
  if (btn && btn.disabled !== mine) btn.disabled = mine;
  put(el.querySelector('.sp-next .sp-status'), mine || game.tv ? waitText(ids(s).filter((id) => !s.ready.includes(id)), game, 'schauen') : '');
}

/** Schlagzeile (.sp-ruf); die Länge bestimmt die Größe. text ist reiner Text, wird hier maskiert. */
export const ruf = (text, game, cls = '') => `<p class="sp-ruf ${cls}" style="--len:${[...text].length}">${game.esc(text)}</p>`;

/** Punkte als Farbflächen mit Balken, der Reihe nach. gains: was gerade dazukam (null: nur der Stand). */
export function standingsHtml(s, game, { fmt, gains = null, winners = [], title = 'Zwischenstand' }) {
  const order = [...s.players].sort((a, b) => s.totals[b.id] - s.totals[a.id]);
  const max = Math.max(1, s.totals[order[0].id]);
  return `<section class="sp-standings" aria-label="${title}"><h3 class="sp-title">${title}</h3><ol>${order
    .map((p, i) => {
      const t = s.totals[p.id];
      const place = order.findIndex((q) => s.totals[q.id] === t) + 1;
      return `<li class="${winners.includes(p.id) ? 'won' : ''}" style="--c:${game.color(p.id)};--v:${(t / max).toFixed(4)};--i:${i}">
        <span class="sp-place num">${place}</span><span class="sp-name">${game.esc(p.name)}</span>
        <span class="sp-gain num">${gains && gains[p.id] ? `+${fmt(gains[p.id])}` : ''}</span><b class="num">${fmt(t)}</b>
        <span class="sp-bar"><i></i></span></li>`;
    })
    .join('')}</ol></section>`;
}

// ---------- Rückblick am Ende ----------
// Gibt es einen Bildschirm, zeigt er nach dem Endstand (Tafel null) eine Runde nach der anderen. Alle blättern
// auf ihren Handys: „zeige“ { i } trägt die Nummer der Tafel, zwei gleichzeitige Tipps springen also nur einmal.

/** Server, in epilogue(): count = Zahl der Tafeln. Setzt s.show. */
export function zeige(s, count, { player, type, data }) {
  if (type !== 'zeige' || !ids(s).includes(player) || !Number.isInteger(data?.i)) return;
  s.show = Math.max(0, Math.min(count - 1, data.i));
}
/** Handy: Zurück und Weiter für den Bildschirm (ohne Bildschirm leer). HTML einmal, danach fern(el, …). */
export const fernHtml = (game) => (game.screen && !game.tv
  ? `<section class="sp-fern" aria-label="Rückblick auf dem Bildschirm"><p class="sp-fern-text"><span>Auf dem Bildschirm</span><b aria-live="polite"></b></p>
      <div class="sp-fern-btns"><button type="button" class="btn" data-d="-1">Zurück</button><button type="button" class="btn" data-d="1">Weiter</button></div></section>`
  : '');
export function fern(el, s, game, count) {
  const box = el.querySelector('.sp-fern');
  if (!box) return;
  let st = box.__fern;
  if (!st) {
    st = box.__fern = { want: null, chain: Promise.resolve() }; // want: der eigene Tipp, bis der Server ihn kennt
    st.at = () => st.want ?? st.s.show ?? 0;
    st.draw = () => {
      const i = st.at();
      put(box.querySelector('b'), i ? `Runde ${zahl(i)} von ${zahl(st.count - 1)}` : 'Endstand');
      box.querySelector('[data-d="-1"]').disabled = i <= 0;
      box.querySelector('[data-d="1"]').disabled = i >= st.count - 1;
    };
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-d]');
      if (!btn || btn.disabled) return;
      const to = st.at() + Number(btn.dataset.d);
      st.want = to;
      st.draw();
      st.chain = st.chain.then(async () => {
        if ((await st.game.send('zeige', { i: to })) === false && st.want === to) {
          st.want = null;
          st.draw();
        }
      });
    });
  }
  Object.assign(st, { s, game, count });
  if (st.want === (s.show ?? 0)) st.want = null;
  st.draw();
}

/** Nach ms Millisekunden, aber nur solange die Partie läuft */
export function later(game, fn, ms) {
  const t = setTimeout(fn, ms);
  game.signal.addEventListener('abort', () => clearTimeout(t), { once: true });
  return t;
}

// ---------- Fotos ----------
// Der Server erlaubt kein Zwischenspeichern (gelöschte Fotos sollen nirgends liegen bleiben). Damit ein Foto
// nicht für jede Stelle neu geladen wird, holt es der Browser einmal in den Arbeitsspeicher: im HTML
// <img data-foto="id">, danach photos(el, game). Was nicht mehr gezeigt wird, vergisst forget().

const loaded = new Map(); // id → Promise<Objekt-URL>
function fetchFile(game, id) {
  if (!loaded.has(id)) {
    const load = async () => {
      const res = await fetch(game.imageUrl(id));
      if (!res.ok) throw new Error(String(res.status));
      return URL.createObjectURL(await res.blob());
    };
    const p = load().catch(() => new Promise((r) => setTimeout(r, 1200)).then(load)); // einmal nochmal versuchen
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return loaded.get(id);
}
export function photos(el, game) {
  for (const img of el.querySelectorAll('img[data-foto]')) {
    const id = img.dataset.foto;
    if (img.dataset.shown === id) continue;
    img.dataset.shown = id;
    fetchFile(game, id).then(
      (url) => {
        if (img.dataset.foto === id) img.src = url;
      },
      () => {
        img.dataset.shown = '';
        img.classList.add('missing');
      },
    );
  }
}
/** Alle Fotos aus dem Speicher werfen, deren id nicht in keep steht */
export function forget(keep = []) {
  for (const [id, p] of loaded) {
    if (keep.includes(id)) continue;
    loaded.delete(id);
    p.then((url) => URL.revokeObjectURL(url), () => {});
  }
}

export const SP_STYLE = `
  .sp { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-content: start; min-width: 0; }
  .sp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 2px 16px; }
  .sp-round { flex: none; font: var(--fett) var(--t-md) / 1.3 var(--font-display); text-transform: uppercase; }
  .sp-note { min-width: 0; font-size: var(--t-sm); font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-content: start; min-width: 0; }
  .sp-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-status { min-height: 2.6em; line-height: 1.3; font-weight: 700; }
  .sp-title { font: var(--fett) var(--t-lg) / 1.2 var(--font-display); text-transform: uppercase; }
  /* Schlagzeile: der eine Satz, um den es gerade geht. --len (Zeichen) macht lange Sätze kleiner. */
  .sp-ruf { font: var(--fett) clamp(1.45rem, calc(3.2rem - var(--len, 30) * .024rem), 2.7rem) / 1.14 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; text-wrap: balance; }
  .sp-in { animation: sp-in 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--d, 0) * 90ms); }
  @keyframes sp-in { from { opacity: 0; transform: translateY(14px); } }
  .sp .buehne.wisch { animation: sp-wisch 480ms cubic-bezier(.6,0,.2,1) both; }
  @keyframes sp-wisch { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }

  /* Wer fertig ist: leere Kästen in der Farbe der Person, die sich füllen */
  .sp-crew { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.2em, 1fr)); gap: 3px; }
  .sp-crew li { position: relative; isolation: isolate; overflow: hidden; display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 44px; padding: 2px 10px; background: #fff; color: #0c0c0c; border: 3px solid var(--c); font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; transition: color 200ms ease-out 80ms; }
  .sp-crew li::before { content: ""; position: absolute; inset: -1px; z-index: -1; background: var(--c); transform: scaleX(0); transform-origin: left; transition: transform 340ms cubic-bezier(.6,0,.2,1); }
  .sp-crew li.done { color: #fff; }
  .sp-crew li.done::before { transform: none; }
  .sp-box { flex: none; order: 2; margin-left: auto; display: grid; place-items: center; width: 1.3em; height: 1.3em; }
  .sp-check { width: 100%; height: 100%; }
  .sp-check path { stroke-width: 3.6; stroke-linecap: square; stroke-linejoin: miter; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; }
  .sp-crew .done .sp-check path { opacity: 1; stroke-dashoffset: 0; transition: stroke-dashoffset 260ms cubic-bezier(.2,.8,.2,1) 220ms, opacity 1ms linear 220ms; }

  .sp-next { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
  .sp-next .sp-status { flex: 1 1 11em; min-height: 2.6em; display: flex; align-items: center; }
  .sp .btn:active:not(:disabled) { transform: scale(.96); }

  /* Stand: Farbflächen Kante an Kante, der weiße Streifen unten wächst mit den Punkten */
  .sp-standings { display: grid; gap: 8px; min-width: 0; align-content: start; }
  .sp-standings ol { display: grid; gap: 3px; }
  .sp-standings li { position: relative; display: grid; grid-template-columns: 1.1em minmax(0, 1fr) auto auto; align-items: center; gap: 0 10px; min-height: 54px; padding: 4px 12px 10px; background: var(--c); color: #fff; font: var(--fett) var(--t-md) / 1.5 var(--font-display); text-transform: uppercase; animation: sp-in 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 80ms + var(--wait, 0ms)); }
  .sp-standings b { font-weight: var(--fett); font-size: var(--t-xl); line-height: 1.1; min-width: 1.9em; text-align: right; }
  .sp-gain { padding: 0 .4em; background: #fff; color: #0c0c0c; font-size: var(--t-base); line-height: 1.4; }
  .sp-gain:empty { visibility: hidden; }
  .sp-bar { position: absolute; inset: auto 0 0; height: 6px; background: rgb(255 255 255 / .28); overflow: hidden; }
  .sp-bar i { display: block; height: 100%; background: #fff; transform: scaleX(var(--v)); transform-origin: left; animation: sp-grow 700ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 80ms + 180ms + var(--wait, 0ms)); }
  @keyframes sp-grow { from { transform: scaleX(0); } }
  .sp-standings .won { min-height: 78px; }
  .sp-standings .won .sp-name { font-size: var(--t-xl); }
  .sp-standings .won b { font-size: var(--t-2xl); }

  /* Handy: blättert am Ende die Runden auf dem Bildschirm durch */
  .sp-fern { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; padding: 14px 0; border-block: 3px solid var(--ink); }
  .sp-fern-text { flex: 1 1 11em; min-width: 0; display: grid; }
  .sp-fern-text span { font-size: var(--t-sm); font-weight: 700; }
  .sp-fern-text b { font: var(--fett) var(--t-xl) / 1.3 var(--font-display); text-transform: uppercase; }
  .sp-fern-btns { display: flex; gap: 8px; }

  /* Foto: hart beschnitten, dicker Rand (auf dunklen Bühnen weiß); bis es da ist, bleibt sein Platz leer stehen */
  .sp-foto { position: relative; display: block; border: 3px solid var(--ink); background: var(--paper); }
  .sp-foto img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; background: #dcdcdc; opacity: 0; transition: opacity 260ms ease-out; color: #0c0c0c; font-size: var(--t-sm); }
  .sp-foto img[src], .sp-foto img.missing { opacity: 1; }
  .sp-rosette { display: block; }

  .sp-tv { gap: 2vh; }
  .sp-tv .sp-round { min-width: 6.6em; font-size: var(--t-lg); }
  .sp-tv .sp-note { display: none; }
  .sp-totals { display: flex; justify-content: flex-end; gap: 3px; min-width: 0; }
  .sp-totals li { display: flex; align-items: center; gap: .6em; min-width: 5.8em; padding: .1em .7em; background: var(--c); color: #fff; font: var(--fett) var(--t-md) / 1.5 var(--font-display); text-transform: uppercase; }
  .sp-totals .marker { display: none; }
  .sp-totals .sp-name { max-width: 5.4em; }
  .sp-totals b { font-weight: var(--fett); }
  .sp-tv .sp-ruf { font-size: clamp(2.2rem, calc(4.4rem - var(--len, 30) * .03rem), 3.8rem); }
  .sp-tv .sp-crew { grid-template-columns: repeat(auto-fill, minmax(9em, 1fr)); }
  .sp-tv .sp-crew li { font-size: var(--t-lg); }
  .sp-tv .sp-status { font-size: var(--t-lg); min-height: 1.3em; }
  .sp-tv .sp-title { font-size: var(--t-xl); }
  .sp-tv .sp-standings li { font-size: var(--t-lg); min-height: 3.6rem; }
  .sp-tv .sp-standings b { font-size: var(--t-xl); }
  .sp-tv .sp-standings .won { min-height: 5rem; }
  .sp-tv .sp-standings .won :is(.sp-name, b) { font-size: var(--t-2xl); }
  .sp-tv .sp-bar { height: .45rem; }

  @media (prefers-reduced-motion: reduce) {
    .sp *, .sp *::before, .sp { animation: none !important; transition: none !important; }
  }
`;
