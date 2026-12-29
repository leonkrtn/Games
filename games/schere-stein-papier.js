// Schere, Stein, Papier (Beispiel für geheime, gleichzeitige Züge).
// Die Funktion view() sorgt dafür, dass man die Wahl der anderen erst sieht,
// wenn alle gewählt haben.
//
// Bildschirm (present): Punkte groß, für jeden eine Karte, die sich verdeckt hinlegt, sobald er gewählt
// hat, und das Aufdecken in großen Zeichen. Quer: links die Punkte, rechts Karten und Aufdecken.
// Handy: Die drei Knöpfe stehen über dem Ergebnis der letzten Runde, damit sie nicht wandern, wenn es dazukommt.
//
// Zu mehreren: Liegen genau zwei verschiedene Zeichen auf dem Tisch, bekommt jeder mit dem
// stärkeren einen Punkt. Sind alle drei dabei oder haben alle dasselbe, gibt es keinen.

import { wordH } from '../lib/anton.js';

export const meta = {
  name: 'Faustrecht',
  description: 'Schere, Stein oder Papier: Alle wählen gleichzeitig. Wer zuerst drei Runden gewinnt, gewinnt.',
  players: [2, 6],
};

const MOVES = { schere: 'Schere', stein: 'Stein', papier: 'Papier' };
const BEATS = { schere: 'papier', stein: 'schere', papier: 'stein' };
const WHY = { schere: 'Schere schneidet Papier.', stein: 'Stein macht Schere stumpf.', papier: 'Papier wickelt Stein ein.' };
const TARGET = 3;
const WORD = ['null', 'eins', 'zwei', 'drei'];

export function setup(players) {
  return {
    players,
    score: Object.fromEntries(players.map((p) => [p.id, 0])),
    picks: {}, // geheime Wahl der laufenden Runde
    rounds: [], // aufgedeckte Runden: { picks, winners }
  };
}

export function action(state, { player, type, data }) {
  if (type !== 'waehlen') return;
  if (!(player in state.score)) throw new Error('Du spielst nicht mit.');
  if (!(data in MOVES)) throw new Error('Unbekannter Zug.');
  if (state.picks[player]) throw new Error('Du hast schon gewählt.');

  state.picks[player] = data;
  const ids = state.players.map((p) => p.id);
  if (!ids.every((id) => state.picks[id])) return;

  const picks = Object.fromEntries(ids.map((id) => [id, state.picks[id]]));
  const strong = strongest(Object.values(picks));
  const winners = strong ? ids.filter((id) => picks[id] === strong) : [];
  for (const id of winners) state.score[id]++;
  state.rounds.push({ picks, winners });
  state.picks = {};

  const done = winners.filter((id) => state.score[id] >= TARGET);
  if (!done.length) return;
  const names = done.map((id) => state.players.find((p) => p.id === id).name);
  if (ids.length === 2) {
    const loser = ids.find((id) => id !== done[0]);
    state.result = { winners: done, text: `${names[0]} gewinnt ${WORD[state.score[done[0]]]} zu ${WORD[state.score[loser]]}.` };
  } else {
    state.result = { winners: done, text: `${list(names)} ${done.length > 1 ? 'gewinnen' : 'gewinnt'} mit drei Runden.` };
  }
}

// Das Zeichen, das in dieser Runde Punkte bringt, oder null (alle gleich oder alle drei dabei).
function strongest(moves) {
  const kinds = [...new Set(moves)];
  if (kinds.length !== 2) return null;
  return BEATS[kinds[0]] === kinds[1] ? kinds[0] : kinds[1];
}

// „Anna“, „Anna und Ben“, „Anna, Ben und Cem“
function list(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`;
}

// Für Benachrichtigungen: wer hat in dieser Runde noch nicht gewählt?
// Bildschirm: gewonnene Runden dieser Partie
export function points(state) {
  return state.score;
}

export function waitingFor(state) {
  return state.players.map((p) => p.id).filter((id) => !state.picks[id]);
}

// Was jeder Spieler sehen darf: nur die eigene Wahl, von den anderen nur, ob sie schon gewählt haben.
export function view(state, me) {
  return {
    ...state,
    picks: undefined,
    myPick: state.picks[me] ?? null,
    picked: Object.keys(state.picks),
  };
}

// Bildschirm: wie für jemanden, der nicht mitspielt (nur wer schon gewählt hat)
export function screen(state) {
  return view(state, null);
}

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

// Die drei Zeichen als Streifen wie auf dem Plakat des Spiels (390 × 92): SCHERE ist durchgeschnitten, STEIN steht auf
// einem Felsen, PAPIER auf einem Blatt mit umgeknickter Ecke. Farben über CSS, damit gewählt/gesperrt umschalten kann.
const mid = (text, h) => wordH(text, 0, (92 - h) / 2, h).w;
const at = (text, h) => 195 - mid(text, h) / 2;
const SCHERE = wordH('SCHERE', at('SCHERE', 66), 13, 66).d;
const STEIN_X = at('STEIN', 58);
const STEIN_W = mid('STEIN', 58);
const PAPIER_X = at('PAPIER', 54);
const PAPIER_W = mid('PAPIER', 54);
const STRIP = {
  schere: `<svg viewBox="0 0 390 92" aria-hidden="true"><clipPath id="ssp-oben"><path d="M0 0H390V28L0 64Z"/></clipPath><clipPath id="ssp-unten"><path d="M0 66L390 30V92H0Z"/></clipPath>
    <g class="ssp-oben"><path clip-path="url(#ssp-oben)" d="${SCHERE}"/></g><g class="ssp-unten"><path clip-path="url(#ssp-unten)" d="${SCHERE}"/></g><path class="ssp-schnitt" pathLength="1" d="M390 29L0 65"/></svg>`,
  stein: `<svg viewBox="0 0 390 92" aria-hidden="true"><path class="ssp-fels" d="M${STEIN_X - 38} 92L${STEIN_X - 26} 26L${STEIN_X + 8} 4H${STEIN_X + STEIN_W + 4}L${STEIN_X + STEIN_W + 40} 36L${STEIN_X + STEIN_W + 30} 92Z"/><path class="ssp-hell" d="${wordH('STEIN', STEIN_X, 20, 58).d}"/></svg>`,
  papier: `<svg viewBox="0 0 390 92" aria-hidden="true"><g class="ssp-bogen"><path class="ssp-hell" d="M${PAPIER_X - 26} 7H${PAPIER_X + PAPIER_W + 10}L${PAPIER_X + PAPIER_W + 32} 29V85H${PAPIER_X - 26}Z"/><path class="ssp-ecke" d="M${PAPIER_X + PAPIER_W + 10} 7V29H${PAPIER_X + PAPIER_W + 32}Z"/><path class="ssp-ecke" d="${wordH('PAPIER', PAPIER_X, 20, 54).d}"/></g></svg>`,
};

export function render(el, s, game) {
  const e = game.esc;
  const me = game.me;
  const tv = Boolean(game.tv);
  const ids = s.players.map((p) => p.id);
  const others = ids.filter((id) => id !== me);
  const order = tv ? ids : [me, ...others];
  const who = (id) => (id === me ? 'dich' : e(game.name(id)));
  const last = s.rounds.at(-1);
  const fresh = last && game.prev && game.prev.rounds.length < s.rounds.length; // gerade aufgedeckt
  const winnersOf = (r) => r.winners ?? (r.winner ? [r.winner] : []);

  let lastRound = '';
  if (last) {
    const winners = winnersOf(last);
    const moves = new Set(Object.values(last.picks));
    let verdict;
    if (winners.length) verdict = `${WHY[last.picks[winners[0]]]} Punkt für ${list(winners.map(who))}.`;
    else if (moves.size === 1) verdict = 'Gleiche Wahl, kein Punkt.';
    else verdict = 'Alle drei Zeichen dabei, kein Punkt.';
    const order = [me, ...others].filter((id) => id in last.picks);
    lastRound = `
      <div class="ssp-last ${fresh ? 'enter' : ''}">
        <p class="muted">Runde <span class="num">${s.rounds.length}</span></p>
        <ul class="ssp-picks ${order.length > 2 ? 'many' : ''}">
          ${order
            .map(
              (id, k) => `
            <li class="ssp-pick ${winners.length && !winners.includes(id) ? 'lost' : ''}" style="--c:${game.color(id)};--k:${k}">
              <span class="ssp-who">${id === me ? 'Du' : e(game.name(id))}</span>
              <span class="ssp-sign">${MOVES[last.picks[id]]}</span>
            </li>`,
            )
            .join('')}
        </ul>
        <p class="ssp-verdict">${verdict}</p>
      </div>`;
  }

  const missing = ids.filter((id) => !s.picked.includes(id) && id !== me).map((id) => e(game.name(id)));
  let status = '';
  if (tv && !game.result) {
    const done = s.picked.map((id) => e(game.name(id)));
    status = done.length ? `${list(done)} ${done.length > 1 ? 'haben' : 'hat'} gewählt. Warte auf ${list(missing)}.` : 'Alle wählen geheim auf ihren Handys.';
  } else if (!game.result) {
    if (s.myPick) status = `Du hast ${MOVES[s.myPick]} gewählt. Warte auf ${list(missing)}.`;
    else if (s.picked.length) status = `${list(s.picked.map((id) => e(game.name(id))))} ${s.picked.length > 1 ? 'haben' : 'hat'} schon gewählt. Jetzt du.`;
    else if (!last) status = 'Wähle geheim. Aufgedeckt wird, sobald alle gewählt haben.';
    else status = 'Nächste Runde. Wähle geheim.';
  }

  // Bildschirm: eine Karte pro Spieler, verdeckt, sobald gewählt ist
  const before = game.prev?.picked ?? [];
  const hands = tv && !game.result
    ? `<ul class="ssp-hands" aria-label="Wer gewählt hat">${ids
        .map((id, k) => {
          const done = s.picked.includes(id);
          return `<li class="ssp-hand ${done ? 'done' : ''} ${done && !before.includes(id) ? 'enter' : ''}" style="--c:${game.color(id)};--k:${k}">
            <span class="ssp-hand-label">${e(game.name(id))}</span>
            <span class="ssp-sr">${done ? 'hat gewählt' : 'wählt noch'}</span>
          </li>`;
        })
        .join('')}</ul>`
    : '';

  // Reihenfolge: Was dazukommt (Ergebnis der Runde), steht unter den Knöpfen; der Status hat immer zwei Zeilen Platz.
  el.innerHTML = `<div class="ssp ${tv ? 'ssp-tv' : ''}">
    <ul class="tafel ssp-score ${ids.length > 4 || ids.length === 3 ? 'drei' : ''} ${game.first ? 'intro' : ''}">
      ${order
        .map(
          (id, k) => `
        <li style="--c:${game.color(id)};--k:${k}"><span class="name">${id === me ? 'Du' : e(game.name(id))}</span><b class="num">${s.score[id]}</b></li>`,
        )
        .join('')}
    </ul>
    <p class="muted ssp-goal">Wer zuerst drei Runden hat, gewinnt.</p>
    ${tv ? hands : ''}
    <p class="status ssp-status">${status}</p>
    ${tv ? '' : `
      <div class="ssp-moves ${game.first ? 'intro' : ''}">
        ${Object.entries(MOVES)
          .map(([move, label], k) => `
            <button class="ssp-move ssp-${move} ${s.myPick === move ? 'chosen' : ''}" style="--k:${k}" data-action="waehlen" data-value="${move}"
                    ${s.myPick || game.result ? 'disabled' : ''} aria-pressed="${s.myPick === move}" aria-label="${label}">${STRIP[move]}</button>`)
          .join('')}
      </div>`}
    ${lastRound}
    </div>`;
}

export const style = `
  .ssp { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
  .ssp-goal { font-size: var(--t-sm); margin-top: -6px; }
  .ssp-status { margin: 0; }
  .ssp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  /* Drei Streifen Kante an Kante, jeder ein Knopf */
  .ssp-moves { display: grid; margin-inline: -16px; }
  .ssp-move {
    display: block; width: 100%; margin: 0; padding: 0; border: 0; border-radius: 0; cursor: pointer; overflow: hidden;
    background: var(--grund); color: var(--wort); transition: opacity 200ms ease-out, transform 160ms cubic-bezier(.2,.8,.2,1);
  }
  .ssp-schere { --grund: var(--p2); --wort: #fff; }
  .ssp-stein { --grund: #fff; --wort: var(--p2); box-shadow: inset 0 -3px var(--p2); }
  .ssp-papier { --grund: var(--p1); --wort: #fff; }
  .ssp-move svg { display: block; width: 100%; height: auto; fill: currentColor; pointer-events: none; }
  .ssp-schnitt { fill: none; stroke: var(--p1); stroke-width: 3.5; }
  .ssp-hell { fill: #fff; }
  .ssp-ecke { fill: var(--p2); }
  .ssp-oben, .ssp-unten, .ssp-bogen, .ssp-fels { transition: transform 200ms cubic-bezier(.2,.8,.2,1); transform-box: fill-box; transform-origin: 50% 100%; }
  .ssp-unten { transform: translate(5px, 4px); }
  .ssp-move:not(:disabled):hover .ssp-oben { transform: translate(-7px, -3px); }
  .ssp-move:not(:disabled):hover .ssp-unten { transform: translate(12px, 7px); }
  .ssp-move:not(:disabled):hover .ssp-bogen { transform: rotate(-2deg); }
  .ssp-move:not(:disabled):hover .ssp-fels { transform: scale(1.05); }
  .ssp-move:active:not(:disabled) { transform: scale(.97); }
  .ssp-move:disabled { cursor: default; }
  .ssp-move:disabled:not(.chosen) { opacity: .16; }
  .ssp-move:focus-visible { position: relative; z-index: 1; }
  @media (min-width: 700px) { .ssp-moves { margin-inline: 0; } }

  /* Was alle hatten: eine Farbfläche pro Person, wer verliert, wird blass */
  .ssp-last { display: grid; gap: 10px; }
  .ssp-picks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; }
  .ssp-pick { min-width: 0; padding: 8px 12px 10px; background: var(--c); color: #fff; }
  .ssp-who { display: block; font-size: var(--t-sm); font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ssp-sign { display: block; font: var(--fett) var(--t-3xl) / 1.05 var(--font-display); text-transform: uppercase; }
  @media (max-width: 359px) { .ssp-sign { font-size: var(--t-2xl); } }
  .ssp-picks.many .ssp-sign { font-size: var(--t-xl); }
  .ssp-pick.lost { background: var(--wash); color: var(--c); }
  .ssp-verdict { font-weight: 700; }

  /* Auftakt: Punktestand und Knöpfe bauen sich nacheinander auf */
  .ssp-score.intro > li { animation: ssp-rise 360ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 60ms); }
  .ssp-moves.intro .ssp-move { animation: ssp-wipe 460ms cubic-bezier(.6,0,.2,1) both; animation-delay: calc(120ms + var(--k) * 110ms); }
  .ssp-moves.intro .ssp-schnitt { stroke-dasharray: 1; animation: ssp-cut 380ms cubic-bezier(.6,0,.2,1) 640ms both; }
  .ssp-moves.intro .ssp-unten { animation: ssp-slip 240ms cubic-bezier(.2,.8,.2,1) 940ms backwards; }
  @keyframes ssp-wipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
  @keyframes ssp-cut { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  @keyframes ssp-slip { from { transform: none; } }
  /* Aufdecken: die Flächen klappen nacheinander auf, wer verliert, tritt danach zurück */
  .ssp-last.enter .ssp-pick { animation: ssp-flip 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 90ms); }
  .ssp-last.enter .ssp-pick.lost { animation: ssp-flip 380ms cubic-bezier(.2,.8,.2,1) both, ssp-recede 300ms ease-out both; animation-delay: calc(var(--k) * 90ms), 800ms; }
  .ssp-last.enter .ssp-verdict { animation: ssp-rise 300ms cubic-bezier(.2,.8,.2,1) 700ms both; }
  @keyframes ssp-rise { from { opacity: 0; transform: translateY(6px); } }
  @keyframes ssp-flip { from { opacity: 0; transform: perspective(500px) rotateX(-85deg); } }
  @keyframes ssp-recede { from { background: var(--c); color: #fff; } }

  /* Bildschirm: links die Punkte untereinander, rechts wer gewählt hat und das Aufdecken über die ganze Breite */
  .ssp-hands { display: grid; grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr)); gap: 3px; }
  .ssp-hand {
    display: grid; align-content: end; min-width: 0; height: 11vh; padding: .2em .6em; background: var(--wash); color: var(--c);
    font: var(--fett) var(--t-lg) / 1.5 var(--font-display); text-transform: uppercase; transition: background-color 200ms ease-out, color 200ms ease-out;
  }
  .ssp-hand.done { background: var(--c); color: #fff; }
  .ssp-hand.enter { animation: ssp-flip 360ms cubic-bezier(.2,.8,.2,1) both; }
  .ssp-hand-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ssp-tv { gap: 2.4vh; }
  .ssp-tv .ssp-picks.many { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ssp-tv .ssp-who { font-size: var(--t-md); }
  .ssp-tv .ssp-sign { font-size: 6rem; }
  .ssp-tv .ssp-picks.many .ssp-sign { font-size: 3.4rem; }
  .ssp-tv .ssp-verdict { font-size: var(--t-lg); }
  @media (min-width: 880px) and (orientation: landscape) {
    .ssp-tv {
      grid-template-columns: minmax(13rem, 20rem) minmax(0, 1fr); grid-template-areas: "score hands" "score status" "score last" "goal last";
      grid-template-rows: auto auto 1fr auto; align-items: start; column-gap: 4vw;
    }
    .ssp-tv > .ssp-score { grid-area: score; --spalten: 1; }
    .ssp-tv > .ssp-score > li { min-height: 3.4rem; font-size: var(--t-lg); }
    .ssp-tv > .ssp-score .num { font-size: var(--t-2xl); }
    .ssp-tv > .ssp-goal { grid-area: goal; margin: 0; }
    .ssp-tv > .ssp-hands { grid-area: hands; }
    .ssp-tv > .ssp-status { grid-area: status; }
    .ssp-tv > .ssp-last { grid-area: last; }
  }

  @media (prefers-reduced-motion: reduce) {
    .ssp * { animation: none !important; transition: none !important; }
  }
`;
