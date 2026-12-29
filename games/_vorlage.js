// VORLAGE für ein neues Spiel.
// Kopiere diese Datei, z.B. nach games/mein-spiel.js (ohne _ am Anfang),
// dann taucht das Spiel automatisch in der Lobby auf (lokal: `npm run dev` neu starten).
//
// Beispiel-Spiel "Bis 10": Reihum zählt jeder 1 oder 2 weiter.
// Wer die 10 erreicht, gewinnt.

// 1) Name, Beschreibung und erlaubte Spielerzahl [min, max]
//    Wo es sinnvoll ist, bis zu sechs (so groß werden Gruppen): Wer dran ist, geht reihum, und die Anzeige
//    muss für alle passen. Nur zu zweit, wenn das Spiel davon lebt (z.B. Tic-Tac-Toe, Schiffe versenken).
export const meta = {
  name: 'Bis 10',
  description: 'Zählt reihum 1 oder 2 weiter. Wer die 10 sagt, gewinnt.',
  players: [2, 6],
  // zahlen: [4, 6],   nur diese Spielerzahlen erlauben (z.B. Zweierteams)
  // zusammen: true,   alle gewinnen gemeinsam (kommt nicht in den Gewinnbaum)
  // Optional: Einstellungen, die man in der Lobby vor dem Start wählt (erste Wahl = Vorgabe).
  // „Nochmal“ startet mit denselben Einstellungen. Beispiel: qwixx.js
  // options: [
  //   { id: 'ziel', label: 'Ziel', choices: [{ value: 10, label: 'Bis zehn' }, { value: 20, label: 'Bis zwanzig' }] },
  // ],
};

// 2) Startzustand. players = [{ id, name }, ...]
//    options = die in der Lobby gewählten Einstellungen, z.B. { ziel: 10 } ({} ohne meta.options).
//    Der Zustand muss aus einfachen Daten bestehen (Zahlen, Texte, Listen, Objekte).
export function setup(players) {
  return {
    players,
    count: 0,
    turn: players[0].id,
  };
}

// 3) Ein Spielzug. Läuft auf dem Server (kann bei gleichzeitigen Zügen wiederholt werden).
//    - Zustand einfach direkt ändern.
//    - Ungültiger Zug? → throw new Error('Text für den Spieler')
//    - Spiel vorbei? → state.result = { winners: [id, ...], text: 'Wer gewonnen hat' }
export function action(state, { player, type, data }) {
  if (type !== 'zaehlen') return;
  if (player !== state.turn) throw new Error('Du bist nicht dran.');
  if (data !== 1 && data !== 2) throw new Error('Nur 1 oder 2!');

  state.count = Math.min(10, state.count + data);
  if (state.count === 10) {
    const name = state.players.find((p) => p.id === player).name;
    state.result = { winners: [player], text: `${name} hat die 10.` };
  } else {
    // Reihum: der Nächste in der Reihenfolge der Spieler, nach dem Letzten wieder der Erste
    const i = state.players.findIndex((p) => p.id === player);
    state.turn = state.players[(i + 1) % state.players.length].id;
  }
}

// 4) Optional: Was darf welcher Spieler sehen? (für Geheimnisse wie Handkarten)
//    Ohne view() sieht jeder den ganzen Zustand.
// export function view(state, me) {
//   return { ...state, geheim: undefined };
// }

// 4b) Optional: Auf wen wartet das Spiel gerade? (Liste von Spieler-IDs)
//     Diese Spieler bekommen eine Benachrichtigung "Du bist dran", wenn sie die App nicht offen haben.
//     Ohne waitingFor() werden bei jedem Zug alle anderen benachrichtigt.
export function waitingFor(state) {
  return [state.turn];
}

// 4c) Optional: Zeitlimit. Läuft auf dem Server vor jeder Anfrage im Raum (auch beim bloßen Nachschauen),
//     now = Serverzeit in ms. Zustand ändern, wenn eine Frist abgelaufen ist (z.B. Phase weiterschalten).
//     Die Frist selbst in action() mit Date.now() setzen; im Browser zeigt game.now() die passende Zeit,
//     und game.refresh() fragt nach, sobald der Countdown abgelaufen ist. Beispiel: racker-jagd.js
// export function tick(state, now) {
//   if (state.phase === 'suchen' && now >= state.deadline) state.phase = 'bewerten';
// }

// 4d) Optional: eigene Benachrichtigungen statt „Du bist dran“ (z.B. nicht bei jedem Zug, andere Texte).
//     before = Zustand vor der Änderung, player = wer sie ausgelöst hat. Wer selbst gezogen hat, bekommt nichts.
//     Beim Spielende verschickt die Plattform das Ergebnis selbst.
// export function notices(state, before, player) {
//   return [{ to: playerId, text: 'Die Zeit ist um.' }];
// }

// 4e) Optional: Bildschirm. In einer Gruppe kann ein Mitglied der Bildschirm sein (z.B. ein Fernseher mit
//     eigenem Konto, gewählt in der Lobby). Er spielt nicht mit und zeigt alles groß.
//     points(state) → { [id]: Zahl }: Punkte der laufenden Partie für die Tafel des Bildschirms (öffentlich!).
//     screen(state) → was der Bildschirm sehen darf (wie view() für jemanden, der nicht mitspielt), und
//     present(el, screenView, game) zeichnet es (meist render() mit { ...game, tv: true }, ohne Eingaben).
//     Ohne present() zeigt die Plattform eine Tafel: wer dran ist, points() und die gewonnenen Spiele.
//     epilogue(state, { player, type, data }): Züge nach dem Spielende, die nur die Anzeige ändern (Ergebnis
//     und Punkte bleiben). Beispiele: kunstkritik.js (Vorstellung der Bilder), montagsmaler.js
// export function points(state) {
//   return Object.fromEntries(state.players.map((p) => [p.id, state.count]));
// }

// 5) Anzeige. Läuft im Browser und wird bei jeder Änderung neu aufgerufen.
//    game.me = eigene id, game.players, game.name(id), game.color(id) (Spielerfarbe),
//    game.send(type, data), game.esc(text) (für Texte von Spielern!), game.result
//    Für Animationen: game.prev (Stand vor der Änderung), game.first, game.signal, game.reducedMotion.
//    Bilder: await game.upload(datei oder canvas) → { id, width, height }, anzeigen mit game.imageUrl(id). Ton: WAV-Blob
//    (lib/aufnahme.js), abspielen über game.fileUrl(id). Verschwindet die id aus dem state, wird die Datei gelöscht.
//    Zeit: game.now() (Serverzeit in ms), game.refresh() (Stand neu laden).
//    game.screen = { id, name } des Bildschirms im Raum oder null (z.B. für Knöpfe, die ihn steuern).
//    Live: game.live.send(data) / game.live.on((data, von) => …) für schnelle Vorschauen ohne Speichern
//    (z.B. Striche beim Zeichnen). Beispiel: montagsmaler.js
//    Jedes Spiel soll hochwertige Animationen haben, siehe CLAUDE.md, Abschnitt „Motion und Optik“.
//
//    Abkürzung: <button data-action="zaehlen" data-value="2"> sendet den Zug automatisch.
//    Formulare: <form data-action="x"><label for="t">…</label><input id="t" name="text"></form>
//    sendet { text: '...' }.
export function render(el, s, game) {
  const myTurn = s.turn === game.me && !game.result;
  // .status mit .marker = Balken in der Farbe dessen, der dran ist. .buehne = volle schwarze Fläche (auch .rot, .weiss).
  el.innerHTML = `
    <div class="bis10">
      ${game.result ? '' : `<p class="status"><span class="marker" style="color:${game.color(s.turn)}"></span>
        ${myTurn ? 'Du bist dran.' : `${game.esc(game.name(s.turn))} ist dran.`}</p>`}
      <div class="buehne">
        <p class="bis10-count ${game.prev && game.prev.count !== s.count ? 'bump' : ''}">${s.count}</p>
        <div class="bis10-bar">
          <button class="btn primary" data-action="zaehlen" data-value="1" ${myTurn ? '' : 'disabled'}>1 weiter</button>
          <button class="btn" data-action="zaehlen" data-value="2" ${myTurn ? '' : 'disabled'}>2 weiter</button>
        </div>
      </div>
    </div>`;
}

// 6) Optional: eigenes CSS für dieses Spiel (Klassen mit dem Spielnamen beginnen).
//    Gestaltungsregeln und vorhandene Klassen stehen in CLAUDE.md.
//    Die Zahl springt beim Weiterzählen kurz von unten herein (nur wenn sie sich geändert hat).
export const style = `
  .bis10 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; max-width: 560px; }
  .bis10-count { font: var(--fett) 12rem / 1.15 var(--font-display); }
  .bis10-count.bump { animation: bis10-bump 320ms cubic-bezier(.2,.8,.2,1); }
  .bis10-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
  .bis10-bar .btn { min-height: 60px; font: var(--fett) var(--t-xl) / 1.15 var(--font-display); text-transform: uppercase; }
  @keyframes bis10-bump { from { opacity: 0; transform: translateY(24px) scale(.9); } }
  @media (prefers-reduced-motion: reduce) { .bis10-count.bump { animation: none; } }
`;
