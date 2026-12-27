// Tic-Tac-Toe (Beispiel für abwechselnde Züge und für Animationen).
//
// Motion: Das Spielfeld zeichnet sich zu Beginn wie mit dem Stift, jedes neue X oder O wird
// Strich für Strich gezogen, und die Gewinnreihe wird am Ende durchgestrichen. Welche Elemente
// neu sind, ergibt sich aus dem Vergleich mit game.prev (dem Stand vor dem letzten Zug).
//
// Bildschirm (present): Wer gegen wen spielt, wer dran ist, und das Spielfeld so groß wie möglich.

export const meta = {
  name: 'Tic-Tac-Toe',
  description: 'Drei in einer Reihe gewinnt.',
  players: [2, 2],
};

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function setup(players) {
  // Zufällig auslosen, wer anfängt.
  const [first, second] = Math.random() < 0.5 ? players : [players[1], players[0]];
  return {
    players,
    marks: { [first.id]: 'X', [second.id]: 'O' },
    board: Array(9).fill(null),
    turn: first.id,
    line: null,
  };
}

export function action(state, { player, type, data }) {
  if (type !== 'setzen') return;
  if (player !== state.turn) throw new Error('Du bist nicht dran.');
  const i = Number(data);
  if (!(i >= 0 && i < 9) || state.board[i]) throw new Error('Das Feld ist schon belegt.');

  state.board[i] = player;
  const line = LINES.find((l) => l.every((j) => state.board[j] === player));
  if (line) {
    state.line = line;
    const name = state.players.find((p) => p.id === player).name;
    state.result = { winners: [player], text: `${name} gewinnt.` };
  } else if (state.board.every(Boolean)) {
    state.result = { winners: [], text: 'Unentschieden.' };
  } else {
    state.turn = state.players.find((p) => p.id !== player).id;
  }
}

// Für Benachrichtigungen: auf wen wartet das Spiel gerade?
export function waitingFor(state) {
  return [state.turn];
}

// Zeichen als SVG, damit sie sich Strich für Strich zeichnen lassen (pathLength=1 macht das einfach).
const MARK = {
  X: '<svg viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M22 22 L78 78"/><path pathLength="1" d="M78 22 L22 78"/></svg>',
  O: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle pathLength="1" cx="50" cy="50" r="29" transform="rotate(-90 50 50)"/></svg>',
};

// Mittelpunkte der Felder im 300×300-Raster, für die Gewinnlinie
const center = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];

// Bildschirm: Hier ist nichts geheim.
export function screen(state) {
  return state;
}

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

export function render(el, s, game) {
  const tv = Boolean(game.tv);
  const myTurn = s.turn === game.me && !game.result;
  const before = game.prev?.board ?? [];
  const status = myTurn
    ? `Du bist dran. Du setzt ${s.marks[game.me]}.`
    : `${game.esc(game.name(s.turn))} ist dran${tv ? ` und setzt ${s.marks[s.turn]}` : ''}.`;

  const cells = s.board
    .map((owner, i) => {
      const fresh = owner && !before[i]; // gerade gesetzt → einzeichnen
      const content = owner ? `<span class="ttt-fill"></span>${MARK[s.marks[owner]]}` : myTurn ? `<span class="ttt-ghost">${MARK[s.marks[game.me]]}</span>` : '';
      return `<button class="ttt-cell ${owner ? 'own' : ''} ${fresh ? 'enter' : ''} ${s.line?.includes(i) ? 'win' : ''}"
                style="--mark:${owner ? game.color(owner) : game.color(game.me)};--col:${i % 3};--row:${Math.floor(i / 3)}"
                data-action="setzen" data-value="${i}" ${owner || !myTurn ? 'disabled' : ''}
                aria-label="Feld ${i + 1}${owner ? `, ${s.marks[owner]}` : ''}">${content}</button>`;
    })
    .join('');

  let winLine = '';
  if (s.line) {
    const [x1, y1] = center(s.line[0]);
    const [x2, y2] = center(s.line[2]);
    const winner = s.board[s.line[0]];
    // Linie über die äußeren Felder hinaus verlängern, damit sie wie ein Durchstreichen wirkt
    const dx = (x2 - x1) * 0.18;
    const dy = (y2 - y1) * 0.18;
    const coords = `x1="${x1 - dx}" y1="${y1 - dy}" x2="${x2 + dx}" y2="${y2 + dy}"`;
    // Weiße Linie auf den Farbflächen des Gewinners; der Rand in seiner Farbe schneidet sie aus den weißen Zeichen frei.
    winLine = `<svg class="ttt-win ${game.prev?.line ? '' : 'draw'}" viewBox="0 0 300 300" aria-hidden="true">
      <line class="ttt-win-halo" pathLength="1" ${coords} style="stroke:${game.color(winner)}"/>
      <line pathLength="1" ${coords}/>
    </svg>`;
  }

  // Bildschirm: die beiden Spieler mit ihren Zeichen, wer dran ist, ist hervorgehoben
  const duel = tv
    ? `<ul class="ttt-duel ${game.first ? 'intro' : ''}">${s.players
        .map(
          (p, k) => `<li class="${s.turn === p.id && !game.result ? 'is-turn' : ''} ${s.line && s.board[s.line[0]] === p.id ? 'won' : ''}" style="--c:${game.color(p.id)};--k:${k}">
            <span class="ttt-duel-mark">${MARK[s.marks[p.id]]}</span><span class="ttt-duel-name">${game.esc(p.name)}</span></li>`,
        )
        .join('')}</ul>`
    : '';

  el.innerHTML = `
    ${duel}
    ${tv && game.result ? '' : `<p class="status ttt-status ${game.result ? 'leer' : ''}" ${game.prev?.turn !== s.turn ? 'data-new' : ''}><span class="marker" style="color:${game.color(s.turn)}"></span> ${status}</p>`}
    <div class="ttt ${tv ? 'ttt-tv' : ''}">
      <svg class="ttt-grid ${game.first ? 'draw' : ''}" viewBox="0 0 300 300" aria-hidden="true">
        <line pathLength="1" x1="100" y1="0" x2="100" y2="300"/>
        <line pathLength="1" x1="200" y1="0" x2="200" y2="300"/>
        <line pathLength="1" x1="0" y1="100" x2="300" y2="100"/>
        <line pathLength="1" x1="0" y1="200" x2="300" y2="200"/>
      </svg>
      ${cells}
      ${winLine}
    </div>`;
}

export const style = `
  /* Felder absolut statt per Grid: Safari hat Spalten mit Zeichen sonst breiter gemacht,
     und die Zeichen lagen neben den Linien. So teilen Linien und Felder dasselbe Raster. */
  .ttt {
    position: relative;
    width: min(100%, 520px, 70vh);
    aspect-ratio: 1;
  }
  .ttt-grid, .ttt-win {
    position: absolute; inset: 0; width: 100%; height: 100%;
    pointer-events: none; overflow: visible;
  }
  /* Strichstärken in viewBox-Einheiten: mit non-scaling-stroke rechnet Chrome pathLength falsch,
     und die Linien blieben nach dem Einzeichnen zu kurz. */
  .ttt-grid line { stroke: var(--ink); stroke-width: 8; }
  .ttt-win line { stroke: var(--paper); stroke-width: 9; stroke-linecap: square; }
  .ttt-win .ttt-win-halo { stroke-width: 23; }

  .ttt-cell {
    position: absolute;
    left: calc(var(--col) * 100% / 3); top: calc(var(--row) * 100% / 3);
    width: calc(100% / 3); height: calc(100% / 3);
    margin: 0; padding: 0;
    -webkit-appearance: none; appearance: none;
    border: 0; border-radius: 0; background: none;
    color: var(--mark);
    cursor: pointer;
  }
  .ttt-cell:disabled { cursor: default; }
  /* Ein gesetztes Feld gehört ganz dem Spieler: volle Fläche in seiner Farbe, das Zeichen weiß darin */
  .ttt-fill { position: absolute; inset: 0; background: var(--mark); }
  .ttt-cell.own { color: var(--paper); }
  .ttt-cell > svg, .ttt-ghost { position: absolute; left: 7%; top: 7%; width: 86%; height: 86%; }
  .ttt-cell svg { display: block; overflow: visible; }
  .ttt-ghost svg { width: 100%; height: 100%; }
  .ttt-cell path, .ttt-cell circle { fill: none; stroke: currentColor; stroke-width: 19; stroke-linecap: butt; }

  /* Vorschau des eigenen Zeichens beim Darüberfahren */
  .ttt-ghost { opacity: 0; transform: scale(.86);
    transition: opacity 140ms ease-out, transform 180ms cubic-bezier(.2,.8,.2,1); }
  .ttt-cell:hover .ttt-ghost, .ttt-cell:focus-visible .ttt-ghost { opacity: .16; transform: scale(1); }
  .ttt-cell:active .ttt-ghost { opacity: .4; transform: scale(.94); }

  /* Die Fläche schlägt auf, dann zeichnet sich das Zeichen hinein */
  .ttt-cell.enter .ttt-fill { animation: ttt-fill 260ms cubic-bezier(.2,.8,.2,1) both; }
  @keyframes ttt-fill { from { transform: scale(0); } }
  .ttt-cell.enter path, .ttt-cell.enter circle,
  .ttt-grid.draw line, .ttt-win.draw line {
    stroke-dasharray: 1; stroke-dashoffset: 1;
    animation: ttt-draw var(--d, 220ms) cubic-bezier(.3,.7,.2,1) var(--delay, 140ms) forwards;
  }
  .ttt-cell.enter path:nth-child(2) { --delay: 280ms; }
  .ttt-cell.enter circle { --d: 400ms; }
  .ttt-grid.draw line { --d: 460ms; --delay: 0ms; }
  .ttt-grid.draw line:nth-child(2) { --delay: 90ms; }
  .ttt-grid.draw line:nth-child(3) { --delay: 180ms; }
  .ttt-grid.draw line:nth-child(4) { --delay: 270ms; }
  .ttt-win.draw line { --d: 520ms; --delay: 560ms; }
  @keyframes ttt-draw { to { stroke-dashoffset: 0; } }

  /* Die Gewinnreihe bleibt stehen, der Rest tritt zurück */
  .ttt:has(.ttt-win) .ttt-cell:not(.win) > * { opacity: .16; }
  .ttt:has(.ttt-win.draw) .ttt-cell:not(.win) > * { animation: ttt-dim 420ms ease-out 480ms both; }
  @keyframes ttt-dim { from { opacity: 1; } to { opacity: .16; } }

  .ttt-status[data-new] { animation: ttt-status 260ms cubic-bezier(.2,.8,.2,1); }
  @keyframes ttt-status { from { opacity: 0; transform: translateY(4px); } }
  /* gleich viel Platz, wenn der Balken am Ende wegfällt */
  .ttt-status.leer { visibility: hidden; }

  /* Bildschirm: links und rechts die beiden als Farbflächen, in der Mitte das Feld */
  .ttt-tv { width: min(100%, 72vh); }
  .ttt-duel { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.6vh; width: 100%; }
  .ttt-duel li { display: flex; align-items: center; gap: .6em; min-width: 0; padding: .3em .6em; background: var(--c); color: var(--paper); transition: opacity 250ms ease-out; }
  .ttt-duel-mark { flex: none; width: 3.4rem; height: 3.4rem; display: block; }
  .ttt-duel-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .ttt-duel-mark path, .ttt-duel-mark circle { fill: none; stroke: currentColor; stroke-width: 19; }
  .ttt-duel-name { min-width: 0; font: var(--fett) var(--t-3xl) / 1.5 var(--font-display); text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ttt-duel li:not(.is-turn):not(.won) { opacity: .3; }
  .ttt-duel.intro li { animation: ttt-status 360ms cubic-bezier(.2,.8,.2,1) calc(var(--k, 1) * 100ms) backwards; }
  @media (min-width: 880px) and (orientation: landscape) {
    #game:has(.ttt-tv) { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 2.4vh 4vw; }
    .ttt-tv { grid-column: 2; grid-row: 1 / span 3; width: 76vh; }
    .ttt-duel { grid-template-columns: minmax(0, 1fr); gap: 3px; }
    .ttt-duel li { padding: .4em .8em; }
    .ttt-duel-mark { width: 6.4rem; height: 6.4rem; }
    .ttt-duel-name { font-size: var(--t-4xl); }
  }

  @media (prefers-reduced-motion: reduce) {
    .ttt *, .ttt-status, .ttt-duel * { animation: none !important; transition: none !important; stroke-dashoffset: 0 !important; }
  }
`;
