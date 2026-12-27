// Noten von eins bis zehn, jeder in seinem Tempo: ein Bild (oder Spruch) nach dem anderen, darunter zehn Tasten,
// darunter eine Leiste mit allen, über die man zurückgeht und Noten ändert, bis alle fertig sind.
// Reines Modul (nur ./bausteine.js). Vorbilder: games/guck-mal.js, games/sprueche-klopfer.js

import { put, later } from './bausteine.js';

/** Server: Note merken. votes = { [wer]: { [ziel]: note } }, targets = was diese Person bewerten darf */
export function setNote(votes, player, targets, key, n) {
  if (!targets.map(String).includes(String(key))) throw new Error('Das kannst du nicht bewerten.');
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new Error('Bitte eine Note von eins bis zehn.');
  (votes[player] ??= {})[key] = n;
}
export const allNoted = (votes, player, targets) => targets.every((k) => votes[player]?.[k]);
/** Noten für ein Ziel: { [wer]: note } */
export const notesFor = (votes, key) => Object.fromEntries(Object.entries(votes).filter(([, v]) => v[key]).map(([id, v]) => [id, v[key]]));
/** Durchschnitt in Zehnteln (75 = 7,5) */
export function average(votes, key) {
  const n = Object.values(notesFor(votes, key));
  return n.length ? Math.round((n.reduce((a, b) => a + b, 0) * 10) / n.length) : 0;
}

/**
 * Browser: Leiste zum Bewerten. Einmal pro Phase gebaut, danach nur aktualisiert.
 * items: [{ key, thumb: HTML, label }], votes: eigene Noten vom Server, ask: Frage über den Tasten
 * show(stage, item): zeichnet das Bild, das gerade dran ist
 */
export function ratePanel(host, { items, votes, ask, show, game }) {
  let st = host.__nt;
  if (!st) {
    host.innerHTML = `<div class="nt">
      <div class="nt-stage"><div class="nt-item"></div><b class="nt-stamp num" aria-hidden="true"></b></div>
      <div class="nt-panel">
        <p class="nt-ask" aria-live="polite"></p>
        <div class="nt-scale" role="group" aria-label="Note">${Array.from({ length: 10 }, (_, i) => `<button type="button" class="nt-key num" data-n="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('')}</div>
        <ul class="nt-strip" ${items.length < 2 ? 'hidden' : ''}>${items
          .map((it, i) => `<li><button type="button" class="nt-chip" data-i="${i}" aria-label="${it.label}">${it.thumb}<b class="num"></b></button></li>`)
          .join('')}</ul>
      </div></div>`;
    st = host.__nt = { cur: Math.max(0, items.findIndex((it) => !votes[it.key])), local: {}, chain: Promise.resolve(), timer: null };
    const go = (i) => {
      clearTimeout(st.timer);
      if (i === st.cur) return;
      const dir = i > st.cur ? 1 : -1;
      st.cur = i;
      st.draw(dir);
    };
    host.querySelector('.nt-scale').addEventListener('click', (e) => {
      const n = Number(e.target.closest('[data-n]')?.dataset.n);
      if (!n) return;
      const key = st.items[st.cur].key;
      st.local[key] = n;
      st.draw(0);
      const stamp = host.querySelector('.nt-stamp');
      if (!st.game.reducedMotion) {
        stamp.animate([{ transform: 'rotate(-7deg) scale(1.9)', opacity: 0 }, { transform: 'rotate(-7deg) scale(1)', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      st.chain = st.chain.then(async () => {
        if ((await st.game.send('note', { k: key, n })) === false) {
          if (st.local[key] === n) delete st.local[key];
          if (host.isConnected) st.draw(0);
        }
      });
      // Kurz stehen lassen, dann kommt das nächste ohne Note
      clearTimeout(st.timer);
      const open = st.items.findIndex((it, i) => i > st.cur && !st.noted()[it.key]);
      const nextOpen = open >= 0 ? open : st.items.findIndex((it) => !st.noted()[it.key]);
      if (nextOpen >= 0) st.timer = later(st.game, () => host.isConnected && go(nextOpen), 620);
    });
    host.querySelector('.nt-strip').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) go(Number(b.dataset.i));
    });
    st.noted = () => ({ ...st.votes, ...st.local });
    st.draw = (dir) => {
      const noted = st.noted();
      const it = st.items[st.cur];
      const stage = host.querySelector('.nt-item');
      if (stage.dataset.k !== String(it.key)) {
        stage.dataset.k = it.key;
        st.show(stage, it);
        if (dir && !st.game.reducedMotion) {
          stage.animate([{ transform: `translateX(${dir * 36}px) rotate(${dir * 2}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
      }
      const n = noted[it.key];
      const stamp = host.querySelector('.nt-stamp');
      stamp.classList.toggle('on', Boolean(n));
      put(stamp, n ? String(n) : '');
      for (const b of host.querySelectorAll('.nt-key')) b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
      host.querySelectorAll('.nt-chip').forEach((b, i) => {
        b.classList.toggle('cur', i === st.cur);
        b.classList.toggle('noted', Boolean(noted[st.items[i].key]));
        put(b.lastElementChild, String(noted[st.items[i].key] ?? ''));
      });
      put(host.querySelector('.nt-ask'), st.items.every((x) => noted[x.key]) ? 'Alles bewertet. Ändern geht, bis alle fertig sind.' : st.ask);
    };
  }
  Object.assign(st, { items, votes: votes ?? {}, ask, show, game });
  st.draw(0);
}

/** Die einzelnen Noten eines Bildes in den Farben derer, die sie gegeben haben */
export const notesHtml = (notes, game) => `<ul class="nt-notes" aria-label="Noten">${Object.entries(notes)
  .map(([id, n]) => `<li class="num" style="--c:${game.color(id)}"><span class="nt-sr">${game.esc(game.name(id))}: </span>${n}</li>`)
  .join('')}</ul>`;

export const NT_STYLE = `
  .nt { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .nt-stage { position: relative; }
  .nt-stamp { position: absolute; right: -6px; top: -8px; min-width: 1.35em; padding: .06em .2em; text-align: center; background: var(--p1); color: #fff; outline: 4px solid #fff; font: var(--fett) var(--t-4xl) / 1.1 var(--font-display); transform: rotate(-7deg); visibility: hidden; pointer-events: none; }
  .nt-stamp.on { visibility: visible; }
  .nt-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; align-content: start; }
  .nt-ask { min-height: 2.6em; line-height: 1.3; font-weight: 700; display: flex; align-items: end; }
  .nt-scale { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 3px; margin-inline: -16px; }
  .nt-key { min-height: 58px; border: 0; border-radius: 0; background: #0c0c0c; color: #fff; font: var(--fett) var(--t-xl) / 1 var(--font-display); cursor: pointer; transition: background-color 120ms ease-out, transform 120ms ease-out; }
  .nt-key:hover { background: #3a3a3a; }
  .nt-key:active { transform: scale(.94); }
  .nt-key:focus-visible { z-index: 1; }
  .nt-key[aria-pressed="true"] { background: var(--p1); }
  @media (min-width: 520px) { .nt-scale { grid-template-columns: repeat(10, minmax(0, 1fr)); } }
  @media (min-width: 700px) { .nt-scale { margin-inline: 0; } }
  .nt-strip { display: flex; gap: 8px; flex-wrap: wrap; }
  .nt-chip { position: relative; display: block; width: 48px; padding: 0; border: 3px solid var(--hairline); border-radius: 0; background: #fff; color: #0c0c0c; cursor: pointer; transition: border-color 120ms ease-out; }
  .nt-chip.cur { border-color: var(--ink); }
  .nt-chip > b { position: absolute; right: -6px; bottom: -6px; min-width: 1.4em; padding: 1px 3px; background: var(--p1); color: #fff; font: var(--fett) var(--t-base) / 1.2 var(--font-display); visibility: hidden; }
  .nt-chip.noted > b { visibility: visible; }
  .nt-notes { display: flex; flex-wrap: wrap; gap: 3px; }
  .nt-notes li { min-width: 1.7em; padding: 2px 5px; text-align: center; background: var(--c); color: #fff; font: var(--fett) var(--t-base) / 1.25 var(--font-display); }
  .nt-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;
