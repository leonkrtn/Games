// Das gemeinsame Meer: „Abgetaucht“ für drei bis sechs (Zustand `modus: 'meer'`, das Duell zu zweit steht in
// games/schiffe-versenken.js und gibt hierher ab).
//
// Alle Flotten (drei Schiffe pro Person) liegen in einem Meer, jeder sieht nur seine eigene. Jede Runde zielen alle
// gleichzeitig und geheim auf ein Feld, dann schlagen alle Schüsse zusammen ein. Ein Treffer zeigt allen, wessen
// Schiff dort liegt. Flotten verschiedener Leute dürfen sich berühren und sogar übereinander liegen (niemand weiß
// beim Aufstellen, wo die anderen sind): Dann trifft ein Schuss beide.
// Punkte: jedes getroffene Schiff einer, versenkt zwei dazu (allen, die in dieser Runde das Schiff getroffen haben).
// Wer versenkt ist, schießt weiter. Schluss ist, wenn höchstens noch eine Flotte schwimmt; sie bekommt drei Punkte.
// Zeitlimit (Einstellung): Die Uhr läuft erst ab dem ersten Schuss einer Runde. So bleibt eine Partie stehen, wenn
// niemand da ist, statt von selbst weiterzulaufen.
//
// Geheim: Aufstellungen, und wohin jemand gezielt hat, bis alle geschossen haben. view(s, null) ist der Bildschirm.

import { flotte, ART } from './flotte.js';
import { list, zahl, cap, ids, nameOf, standingsResult, put } from './bausteine.js';

const SCHIFFE = [
  { id: 'k', name: 'Kreuzer', size: 4, art: 'kreuzer' },
  { id: 'z', name: 'Zerstörer', size: 3, art: 'zerstoerer' },
  { id: 'u', name: 'U-Boot', size: 2, art: 'uboot' },
];
const SEITE = { 3: 10, 4: 11, 5: 12, 6: 13 }; // Felder pro Seite: knapp ein Drittel ist belegt, passt auf 320 px
const BONUS = 3;
const NACHFRIST = 1500; // Schüsse, die beim Ablauf noch unterwegs sind, zählen

const MEERE = Object.fromEntries(Object.entries(SEITE).map(([n, seite]) => [n, flotte(seite, SCHIFFE)]));
const meer = (s) => MEERE[s.players.length];
const zuOrdnung = (s, wert) => Object.fromEntries(s.map((p) => [p.id, wert]));

export function setup(players, { zeit = 0 } = {}) {
  return {
    modus: 'meer',
    players,
    phase: 'aufstellen', // aufstellen → schiessen → ende
    zeit, // Sekunden ab dem ersten Schuss einer Runde, 0 = ohne
    fleets: zuOrdnung(players, null),
    layoutSeq: zuOrdnung(players, 0),
    ready: zuOrdnung(players, false),
    runde: 1,
    ziele: zuOrdnung(players, null), // wohin in dieser Runde (geheim)
    schuesse: [], // beschossene Felder
    totals: zuOrdnung(players, 0),
    frist: null,
    last: null, // letzte Runde: { runde, shots: [{ by, i, hits: [{ owner, sunk }] }], gewinn, raus, bonus }
  };
}

const weg = (s, id, ship) => meer(s).sunkBy(s.fleets[id], ship, s.schuesse);
const schwimmt = (s, id) => SCHIFFE.some((f) => !weg(s, id, f.id));
// Wer noch irgendwohin schießen kann: auf jedes Feld, das frei ist und wo kein eigenes Schiff liegt
function schuetzen(s) {
  const M = meer(s);
  const frei = M.n * M.n - s.schuesse.length;
  return ids(s).filter((id) => frei > SCHIFFE.flatMap((f) => M.cellsOf(f.id, s.fleets[id][f.id])).filter((c) => !s.schuesse.includes(c)).length);
}

export function action(s, { player, type, data }) {
  if (!(player in s.ready)) throw new Error('Du spielst nicht mit.');
  const M = meer(s);
  if (s.phase === 'aufstellen') {
    if (type === 'aendern') s.ready[player] = false;
    if (s.ready[player] || !['zufall', 'bereit'].includes(type)) return;
    const layout = type === 'zufall' ? M.randomLayout() : M.clean(data?.layout);
    const fehler = M.problem(layout);
    if (fehler) throw new Error(fehler);
    s.fleets[player] = layout;
    s.layoutSeq[player]++;
    if (type === 'zufall') return;
    s.ready[player] = true;
    if (ids(s).every((id) => s.ready[id])) s.phase = 'schiessen';
    return;
  }
  if (type !== 'schuss' || s.phase !== 'schiessen' || data?.r !== s.runde) return; // veraltet: die Runde ist vorbei
  const i = data.i;
  if (!Number.isInteger(i) || i < 0 || i >= M.n * M.n) throw new Error('Dieses Feld gibt es nicht.');
  if (s.schuesse.includes(i)) throw new Error('Dorthin wurde schon geschossen.');
  if (M.shipAt(s.fleets[player], i)) throw new Error('Dort liegt dein eigenes Schiff.');
  s.ziele[player] = i; // bis alle geschossen haben, darf man umlenken
  if (s.zeit && !s.frist) s.frist = Date.now() + s.zeit * 1000;
  if (schuetzen(s).every((id) => s.ziele[id] !== null)) einschlag(s);
}

export function tick(s, now) {
  if (s.phase === 'schiessen' && s.frist && now >= s.frist + NACHFRIST) einschlag(s);
}

// Alle Schüsse der Runde landen gleichzeitig.
function einschlag(s) {
  const M = meer(s);
  const alle = ids(s);
  const vorher = alle.filter((id) => schwimmt(s, id));
  const heil = alle.flatMap((id) => SCHIFFE.filter((f) => !weg(s, id, f.id)).map((f) => `${id} ${f.id}`));
  const wer = alle.filter((id) => s.ziele[id] !== null);
  s.schuesse.push(...new Set(wer.map((id) => s.ziele[id])));
  const gewinn = {};
  const shots = wer.map((by) => {
    const i = s.ziele[by];
    const hits = alle.flatMap((owner) => {
      const ship = M.shipAt(s.fleets[owner], i);
      return ship ? [{ owner, sunk: heil.includes(`${owner} ${ship}`) && weg(s, owner, ship) ? ship : null }] : [];
    });
    gewinn[by] = hits.reduce((sum, h) => sum + (h.sunk ? 3 : 1), 0);
    return { by, i, hits };
  });
  const jetzt = alle.filter((id) => schwimmt(s, id));
  const raus = vorher.filter((id) => !jetzt.includes(id));
  s.last = { runde: s.runde, shots, gewinn, raus, bonus: [] };
  s.ziele = zuOrdnung(s.players, null);
  s.frist = null;
  s.runde++;
  if (jetzt.length <= 1 || !schuetzen(s).length) {
    s.last.bonus = jetzt.length ? jetzt : raus; // die letzten beiden im selben Moment versenkt: beide
    for (const id of s.last.bonus) gewinn[id] = (gewinn[id] ?? 0) + BONUS;
    s.phase = 'ende';
  }
  for (const [id, n] of Object.entries(gewinn)) s.totals[id] += n;
  if (s.phase === 'ende') s.result = standingsResult(s, { words: punkte, nothing: '' });
}
const punkte = (n, kasus) => `${n === 1 ? 'einem' : zahl(n)} ${n === 1 ? 'Punkt' : kasus === 'mit' ? 'Punkten' : 'Punkte'}`;

export function view(s, me) {
  const M = meer(s);
  const schiessen = s.phase !== 'aufstellen';
  const flotten = schiessen ? ids(s).flatMap((owner) => SCHIFFE.map((f) => ({ owner, id: f.id, ...s.fleets[owner][f.id], sunk: weg(s, owner, f.id) }))) : [];
  return {
    modus: 'meer',
    players: s.players,
    phase: s.phase,
    zeit: s.zeit,
    runde: s.runde,
    ready: s.ready,
    layoutSeq: me ? s.layoutSeq[me] : 0,
    mine: me ? s.fleets[me] : null,
    ziel: me ? s.ziele[me] : null,
    fertig: ids(s).filter((id) => s.ziele[id] !== null),
    offen: waitingFor(s),
    felder: s.schuesse.map((i) => ({ i, von: schiessen ? ids(s).filter((id) => M.shipAt(s.fleets[id], i)) : [] })),
    schiffe: flotten.filter((f) => f.sunk || s.result), // versenkte, am Ende alle
    totals: s.totals,
    frist: s.frist,
    last: s.last,
    result: s.result,
  };
}

export function waitingFor(s) {
  if (s.phase === 'aufstellen') return ids(s).filter((id) => !s.ready[id]);
  if (s.phase === 'schiessen') return schuetzen(s).filter((id) => s.ziele[id] === null);
  return [];
}

export function notices(s, before, player) {
  const andere = ids(s).filter((id) => id !== player);
  if (before.phase === 'aufstellen' && s.phase === 'schiessen') return andere.map((to) => ({ to, text: 'Alle Flotten stehen. Such dir ein Feld.' }));
  if (s.runde !== before.runde) {
    return andere.map((to) => {
      const treffer = s.last.shots.flatMap((x) => x.hits).filter((h) => h.owner === to);
      const sunk = treffer.find((h) => h.sunk)?.sunk;
      const text = s.last.raus.includes(to) ? 'Deine Flotte ist versenkt. Du schießt weiter mit.'
        : sunk ? `Dein ${meer(s).ship[sunk].name} ist versenkt. Schieß zurück.`
          : treffer.length ? 'Du wurdest getroffen. Schieß zurück.' : `Runde ${zahl(s.runde)}: Such dir ein Feld.`;
      return { to, text };
    });
  }
  const [letzte, ...mehr] = waitingFor(s);
  if (mehr.length || !letzte || letzte === player || waitingFor(before).length < 2) return [];
  return [{ to: letzte, text: s.phase === 'aufstellen' ? 'Alle anderen sind bereit. Stell deine Flotte auf.' : 'Alle anderen haben geschossen. Du fehlst noch.' }];
}

// ---------- Anzeige (nur im Browser) ----------

const marke = (game, id) => `<span class="marker" style="color:${game.color(id)}"></span>`;
const HAKEN = '<svg class="mr-da" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10.5 L8 15 L16.5 5" pathLength="1"/></svg>';
const KREUZ = '<path class="x" d="M24 24 L76 76 M76 24 L24 76"/>';
const WASSER = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="15"/></svg>';
const STAFFEL = 130; // ms zwischen den Schüssen einer Runde

const ui = new WeakMap();
function lokal(el, game) {
  let u = ui.get(el);
  if (!u || u.signal !== game.signal) {
    u = { signal: game.signal, ctrl: null, layout: {}, layoutSeq: -1, sel: null, hover: null, drag: null, dragEnd: 0, wahl: null, runde: 0, kette: Promise.resolve() };
    ui.set(el, u);
    game.signal.addEventListener('abort', () => u.ctrl?.abort());
  }
  return u;
}

export const present = (el, s, game) => render(el, s, { ...game, tv: true });

export function render(el, s, game) {
  const u = lokal(el, game);
  u.ctrl?.abort();
  u.ctrl = new AbortController();
  const signal = u.ctrl.signal;
  const M = meer(s);
  const me = game.tv ? null : game.me;
  const root = el.querySelector(':scope > .mr') ?? geruest(el, s, game, M);
  const q = (sel) => root.querySelector(sel);
  const board = q('.sv-board');
  const stellt = s.phase === 'aufstellen';
  const baut = Boolean(stellt && me && !s.ready[me]); // stellt gerade selbst auf
  const neu = game.prev && s.last && s.last.runde !== game.prev.last?.runde ? s.last : null;

  if (me && u.layoutSeq !== s.layoutSeq) {
    u.layoutSeq = s.layoutSeq;
    u.layout = s.mine ? structuredClone(s.mine) : {};
    u.sel = null;
  }
  if (u.runde !== s.runde) Object.assign(u, { runde: s.runde, wahl: null, unterwegs: null });

  root.classList.toggle('placing', stellt);
  root.classList.toggle('editing', baut);
  root.classList.toggle('over', Boolean(s.result));
  board.classList.toggle('weiss', !stellt || !me);
  board.style.setProperty('--oc', stellt && me ? game.color(me) : '#fff');
  q('.sv-dock').style.setProperty('--oc', me ? game.color(me) : '#fff');
  put(q('.sv-title'), stellt && me ? 'Deine Flotte' : 'Das gemeinsame Meer');

  // Punkte und Flotten erst zeigen, wenn die Schüsse eingeschlagen sind
  const spaeter = neu && !game.reducedMotion ? 700 + neu.shots.length * STAFFEL : 0;
  stand(root, s, game, spaeter ? game.prev : s);
  if (spaeter) {
    const t = setTimeout(() => stand(root, s, game, s, neu), spaeter);
    signal.addEventListener('abort', () => clearTimeout(t));
  }
  put(q('.sv-status'), statusText(s, game, me, M));

  const paint = () => {
    zeichne(board, s, game, M, u, { me, baut, neu });
    put(q('.sv-dock'), stellt && me ? M.dockHTML(u, game, { bereit: s.ready[me], warten: '' }) : '');
    ziel(root, s, game, M, u, me);
  };
  u.paint = paint; // das Ziehen kann länger dauern als dieser render()-Aufruf
  paint();
  runde(root, s, game, M, neu);
  uhr(root, s, game, u, signal, () => u.wahl !== null && feuer());

  if (!game.reducedMotion) {
    if (game.first || (game.prev?.phase === 'aufstellen' && !stellt)) auftakt(board, M);
    if (neu) einschlaege(board, s, game, M, neu);
  }

  // Schuss: Feld wählen, dann feuern. Bis alle geschossen haben, lässt er sich umlenken.
  function feuer() {
    const i = u.wahl;
    if (i === null || s.result) return;
    u.unterwegs = i;
    u.wahl = null;
    paint();
    u.kette = u.kette.then(async () => {
      const ok = await game.send('schuss', { r: s.runde, i });
      if (ok === false && u.unterwegs === i) {
        u.unterwegs = null;
        u.paint();
      }
    });
  }
  if (me && s.phase === 'schiessen') {
    board.querySelector('.sv-cells').addEventListener('click', (e) => {
      const cell = e.target.closest('.sv-cell.aim');
      if (!cell) return;
      const i = Number(cell.dataset.i);
      u.wahl = i === u.wahl || i === (u.unterwegs ?? s.ziel) ? null : i;
      paint();
    }, { signal });
    q('.mr-knopf').addEventListener('click', feuer, { signal });
  }
  if (baut) {
    root.addEventListener('click', (e) => M.onPlaceClick(e, root, game, u, paint), { signal });
    root.addEventListener('pointerdown', (e) => M.startDrag(e, root, game, u, () => u.paint()), { signal });
    const cells = board.querySelector('.sv-cells');
    cells.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || u.drag) return;
      const cell = e.target.closest('[data-i]');
      u.hover = cell ? Number(cell.dataset.i) : null;
      M.ghost(board, u);
    }, { signal });
    cells.addEventListener('pointerleave', () => {
      u.hover = null;
      M.ghost(board, u);
    }, { signal });
  }
}

// Ansicht einmal bauen, danach ändern sich nur Klassen, Texte und Marken
function geruest(el, s, game, M) {
  const n = s.players.length;
  el.innerHTML = `<div class="sv mr ${game.tv ? 'mr-tv' : ''}" style="--leute:${n};--felder:${M.n};--spalten:${M.n + 1}"><div class="mr-grid">
    <ul class="mr-stand" aria-label="Punkte">${s.players
      .map((p) => `<li data-id="${game.esc(p.id)}" style="--c:${game.color(p.id)}">
        <span class="mr-name">${game.esc(p.name)}</span>${HAKEN}
        <span class="mr-flotte">${SCHIFFE.map((f) => `<span class="sv-mini" data-ship="${f.id}" style="--n:${f.size}">${ART[f.art]}</span>`).join('')}<em>Versenkt</em></span>
        <b class="num">0</b><i class="mr-plus num" aria-hidden="true"></i></li>`)
      .join('')}</ul>
    <p class="status sv-status" aria-live="polite"></p>
    <div class="sv-stage">${M.boardShell('defense')}<div class="sv-dock buehne"></div></div>
    ${game.tv && !s.zeit ? '' : `<div class="mr-feuer ${s.zeit ? 'mit-uhr' : ''}">
      ${game.tv ? '' : '<button type="button" class="btn primary mr-knopf" disabled>Wähl ein Feld</button>'}
      ${s.zeit ? '<p class="mr-uhr num" aria-hidden="true"></p>' : ''}
    </div>`}
    <section class="mr-runde"><h3></h3><ol>${s.players.map(() => '<li></li>').join('')}</ol></section>
    ${game.tv ? '' : regeln(s)}
  </div></div>`;
  el.querySelector('.sv-board').classList.add('big');
  return el.firstElementChild;
}

// Kacheln: Name, Punkte, Flotte. `wie` liefert Punkte und Flotten (kurz noch der Stand vor den Einschlägen).
function stand(root, s, game, wie, neu) {
  for (const li of root.querySelectorAll('.mr-stand > li')) {
    const id = li.dataset.id;
    li.classList.toggle('da', !s.result && (s.phase === 'aufstellen' ? s.ready[id] : s.fertig.includes(id)));
    const unten = wie.schiffe.filter((f) => f.owner === id && f.sunk).map((f) => f.id);
    for (const mini of li.querySelectorAll('.sv-mini')) mini.classList.toggle('gone', unten.includes(mini.dataset.ship));
    li.classList.toggle('raus', unten.length === SCHIFFE.length);
    li.classList.toggle('sieger', Boolean(wie.result?.winners.includes(id)));
    put(li.querySelector('b'), String(wie.totals[id]));
    const plus = neu?.gewinn[id];
    if (!plus) continue;
    const i = li.querySelector('.mr-plus');
    i.textContent = `+${plus}`;
    i.animate([{ opacity: 0, transform: 'translateY(60%)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'translateY(-40%)' }], { duration: 1500, easing: 'cubic-bezier(.2,.8,.2,1)' });
    li.querySelector('b').animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

function statusText(s, game, me, M) {
  if (s.result) return '';
  const rest = s.offen.filter((id) => id !== me);
  const namen = list(rest.map((id) => game.esc(game.name(id))));
  const wartet = rest.length > 2 ? `Warte auf ${zahl(rest.length)} andere.` : `Warte auf ${namen}.`;
  if (s.phase === 'aufstellen') {
    if (!me) return rest.length > 2 ? `Noch ${zahl(rest.length)} stellen ihre Flotte auf.` : `${namen} ${rest.length > 1 ? 'stellen' : 'stellt'} noch auf.`;
    return `${marke(game, me)}${s.ready[me] ? `Deine Flotte steht. ${wartet}` : 'Versteck deine drei Schiffe.'}`;
  }
  const kopf = `Runde ${zahl(s.runde)}`;
  if (!me) return `${kopf}. ${rest.length > 2 ? `Noch ${zahl(rest.length)} zielen.` : `${namen} ${rest.length > 1 ? 'zielen' : 'zielt'} noch.`}`;
  if (s.ziel !== null) return `${marke(game, me)}Dein Schuss auf ${M.coord(s.ziel)} steht. ${wartet}`;
  if (!s.offen.includes(me)) return `${marke(game, me)}Für dich ist kein Feld mehr frei. ${wartet}`;
  return `${marke(game, me)}${kopf}: Wohin schießt du?`;
}

function zeichne(board, s, game, M, u, { me, baut, neu }) {
  const N = M.n;
  const stellt = s.phase === 'aufstellen';
  const felder = new Map(s.felder.map((f) => [f.i, f]));
  const eigene = me ? M.occupiedBy((stellt ? u.layout : s.mine) ?? {}) : new Map();
  const zielt = Boolean(me && s.phase === 'schiessen');
  for (const cell of board.querySelectorAll('.sv-cell')) {
    const i = Number(cell.dataset.i);
    const f = felder.get(i);
    const aim = zielt && !f && !eigene.has(i);
    if (cell.disabled === (aim || baut)) cell.disabled = !(aim || baut);
    cell.classList.toggle('aim', aim);
    cell.classList.toggle('place', baut);
    const was = f ? (f.von.length ? `, Treffer bei ${list(f.von.map((id) => game.name(id)))}` : ', Wasser') : eigene.has(i) ? ', dein Schiff' : '';
    const label = M.coord(i) + was;
    if (cell.getAttribute('aria-label') !== label) cell.setAttribute('aria-label', label);
  }

  // Schiffe: die eigenen immer, fremde ab dem Versenken, am Ende alle
  const schiffe = [
    ...SCHIFFE.filter((f) => me && (stellt ? u.layout : s.mine)?.[f.id]).map((f) => ({ key: f.id, id: f.id, owner: me, ...(stellt ? u.layout : s.mine)[f.id], sunk: s.schiffe.some((x) => x.owner === me && x.id === f.id && x.sunk) })),
    ...s.schiffe.filter((f) => f.owner !== me).map((f) => ({ ...f, key: `${f.owner}-${f.id}` })),
  ];
  const ebene = board.querySelector('.sv-ships');
  const da = new Map([...ebene.children].map((n) => [n.dataset.ship, n]));
  let taucht = 0;
  for (const sh of schiffe) {
    let node = da.get(sh.key);
    da.delete(sh.key);
    if (!node) {
      node = document.createElement('div');
      node.className = 'sv-ship';
      node.dataset.ship = sh.key;
      node.innerHTML = ART[M.ship[sh.id].art];
      ebene.append(node);
      if (!game.first && !game.reducedMotion) {
        if (baut) node.classList.add('drop');
        else if (neu) {
          node.classList.add('reveal');
          node.style.animationDelay = `${620 + neu.shots.length * STAFFEL + (sh.sunk ? 0 : 500 + taucht++ * 90)}ms`;
        }
      }
    }
    const st = node.style;
    st.setProperty('--x', sh.x);
    st.setProperty('--y', sh.y);
    st.setProperty('--n', M.ship[sh.id].size);
    st.setProperty('--r', sh.v ? '90deg' : '0deg');
    st.setProperty('--sc', stellt ? '#fff' : game.color(sh.owner));
    node.classList.toggle('mr-unten', Boolean(sh.sunk));
    node.classList.toggle('sel', baut && u.sel === sh.id);
  }
  for (const n of da.values()) n.remove();

  // Treffer: volles Feld in der Farbe des Getroffenen (liegen zwei übereinander: geteilt). Ist das Schiff versenkt,
  // liegt dort seine Zeichnung und nur noch das Kreuz.
  const unten = new Map();
  for (const f of s.schiffe) if (f.sunk) for (const c of M.cellsOf(f.id, f)) unten.set(c, (unten.get(c) ?? new Set()).add(f.owner));
  const schuss = new Map((neu?.shots ?? []).map((x, k) => [x.i, k]).reverse());
  put(board.querySelector('.sv-marks'), s.felder
    .map(({ i, von }) => {
      const k = schuss.get(i);
      const tief = von.length > 0 && (Boolean(s.result) || von.every((id) => unten.get(i)?.has(id)));
      const cls = `${von.length ? 'hit' : 'miss'} ${tief ? 'mr-tief' : ''} ${k !== undefined ? 'new' : ''}`;
      const voll = tief ? '' : von.map((id, j) => `<rect x="${(j * 100) / von.length}" width="${100 / von.length}" height="100" style="fill:${game.color(id)}"/>`).join('');
      return `<span class="sv-mark ${cls}" style="--x:${i % N};--y:${Math.floor(i / N)};--d:${(k ?? 0) * STAFFEL}ms">${von.length ? `<svg viewBox="0 0 100 100" aria-hidden="true">${voll}${KREUZ}</svg>` : WASSER}</span>`;
    })
    .join(''));

  // Wer in der letzten Runde wohin geschossen hat: Rahmen in seiner Farbe, mehrere ineinander
  const tiefe = {};
  put(board.querySelector('.sv-calm'), stellt || s.result ? '' : (s.last?.shots ?? [])
    .map(({ by, i }, k) => {
      tiefe[i] = (tiefe[i] ?? -1) + 1;
      return `<span class="mr-rand ${neu ? 'new' : ''}" style="--x:${i % N};--y:${Math.floor(i / N)};--t:${tiefe[i]};--sc:${game.color(by)};--d:${k * STAFFEL}ms"></span>`;
    })
    .join(''));
}

// Das eigene Fadenkreuz und der Knopf
function ziel(root, s, game, M, u, me) {
  const ebene = root.querySelector('.sv-fx');
  const fest = u.unterwegs ?? s.ziel; // abgeschickt
  const zeigen = s.phase === 'schiessen' && me ? [[fest, 'fest'], [u.wahl, 'wahl']] : [];
  for (const cls of ['fest', 'wahl']) {
    const i = zeigen.find((z) => z[1] === cls)?.[0] ?? null;
    let n = ebene.querySelector(`.mr-ziel.${cls}`);
    if (i === null) {
      n?.remove();
      continue;
    }
    if (n?.dataset.i !== String(i)) {
      n?.remove();
      ebene.insertAdjacentHTML('beforeend', `<span class="mr-ziel ${cls}" data-i="${i}" style="--x:${i % M.n};--y:${Math.floor(i / M.n)};--sc:${game.color(me)}"></span>`);
    }
  }
  const btn = root.querySelector('.mr-knopf');
  if (!btn) return;
  const text = u.wahl !== null
    ? `${fest === null ? 'Feuer auf' : 'Umlenken auf'} ${M.coord(u.wahl)}`
    : s.result ? 'Schluss' : fest !== null ? 'Schuss steht' : s.offen.includes(me) ? 'Wähl ein Feld' : 'Kein Feld frei';
  if (btn.textContent !== text) btn.textContent = text;
  const aus = u.wahl === null;
  if (btn.disabled !== aus) btn.disabled = aus;
}

// Letzte Runde: eine Zeile pro Schuss
function runde(root, s, game, M, neu) {
  const box = root.querySelector('.mr-runde');
  put(box.querySelector('h3'), s.last ? (s.result ? 'Letzte Runde' : `Runde ${zahl(s.last.runde)}`) : 'Noch kein Schuss');
  const zeilen = box.querySelectorAll('li');
  s.players.forEach((p, k) => {
    const x = s.last?.shots.find((y) => y.by === p.id);
    const wie = !s.last ? '' : !x ? 'Kein Schuss' : x.hits.length
      ? x.hits.map((h) => `<span class="mr-wer" style="--c:${game.color(h.owner)}">${game.esc(game.name(h.owner))}</span>${h.sunk ? ` <span class="mr-weg">${M.ship[h.sunk].name} versenkt</span>` : ''}`).join(' ')
      : 'Wasser';
    const html = `<span class="mr-wer" style="--c:${game.color(p.id)}">${game.esc(p.name)}</span><b class="num">${x ? M.coord(x.i) : '–'}</b><span class="mr-was">${wie}</span>`;
    if (put(zeilen[k], html) && neu && !game.reducedMotion) {
      zeilen[k].lastElementChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 640 + Math.max(0, neu.shots.indexOf(x)) * STAFFEL, fill: 'backwards' });
    }
  });
}

// Zeitlimit: läuft ab dem ersten Schuss der Runde. Bei null geht das gewählte Feld noch mit.
function uhr(root, s, game, u, signal, ablauf) {
  const el = root.querySelector('.mr-uhr');
  if (!el) return;
  el.classList.toggle('laeuft', Boolean(s.frist));
  if (!s.frist || s.result) {
    el.textContent = String(s.zeit); // steht bereit, läuft ab dem ersten Schuss
    return;
  }
  let gefragt = 0;
  const zeigen = () => {
    const rest = Math.ceil((s.frist - game.now()) / 1000);
    const text = String(Math.min(s.zeit, Math.max(0, rest)));
    if (el.textContent !== text) el.textContent = text;
    if (rest > 0) return;
    ablauf();
    if (Date.now() - gefragt > 1200 && game.now() > s.frist + NACHFRIST) {
      gefragt = Date.now();
      game.refresh();
    }
  };
  zeigen();
  const t = setInterval(zeigen, 250);
  signal.addEventListener('abort', () => clearInterval(t));
}

function auftakt(board, M) {
  for (const c of board.querySelectorAll('.sv-cell')) {
    const i = Number(c.dataset.i);
    c.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: ((i % M.n) + Math.floor(i / M.n)) * 18, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }
}

// Alle Schüsse einer Runde kurz nacheinander: Fadenkreuz in der Farbe des Schützen, Granate, Wellen im Wasser.
function einschlaege(board, s, game, M, last) {
  const ebene = board.querySelector('.sv-fx');
  const html = last.shots.map((x, k) => {
    const pos = `--x:${x.i % M.n};--y:${Math.floor(x.i / M.n)};--sc:${game.color(x.by)};--d:${k * STAFFEL}ms`;
    return `<span class="sv-shell mr-fx" style="${pos}"></span>${x.hits.length ? '' : `<span class="sv-ripple mr-fx" style="${pos}"></span>`}`;
  }).join('');
  ebene.insertAdjacentHTML('beforeend', html);
  const weg = [...ebene.querySelectorAll('.mr-fx')];
  setTimeout(() => weg.forEach((n) => n.remove()), 1400 + last.shots.length * STAFFEL);
  const k = last.shots.findIndex((x) => x.hits.length);
  if (k < 0) return;
  board.querySelector('.sv-sea').animate([{ transform: 'none' }, { transform: 'translate(2px, -1px)' }, { transform: 'translate(-2px, 1px)' }, { transform: 'none' }], { duration: 240, delay: 420 + k * STAFFEL, easing: 'ease-out' });
}

const regeln = (s) => `<details class="sv-rules">
  <summary>Regeln</summary>
  <ol>
    <li>Alle Flotten liegen im selben Meer. Jeder versteckt drei Schiffe: einen Kreuzer mit vier Feldern, einen Zerstörer mit drei und ein U-Boot mit zwei. Du siehst nur deine.</li>
    <li>Deine Schiffe dürfen sich nicht berühren. Fremde können direkt daneben oder sogar auf deinen liegen, dann trifft ein Schuss beide.</li>
    <li>Jede Runde wählen alle gleichzeitig ein Feld. Haben alle geschossen, schlägt alles auf einmal ein, und jeder sieht, wen es getroffen hat.</li>
    <li>Ein Treffer bringt einen Punkt. Wird das Schiff dabei versenkt, bekommen alle, die es in dieser Runde getroffen haben, zwei dazu.</li>
    <li>Sind deine Schiffe versenkt, schießt du trotzdem weiter und kannst noch gewinnen.</li>
    <li>Schluss ist, wenn höchstens noch eine Flotte schwimmt. Sie bekommt drei Punkte extra. Wer die meisten Punkte hat, gewinnt.</li>
    ${s.zeit ? `<li>Nach dem ersten Schuss einer Runde haben die anderen ${zahl(s.zeit)} Sekunden.</li>` : ''}
  </ol>
</details>`;

// Baut auf den Styles des Duells auf (.sv-…, games/schiffe-versenken.js)
export const MEER_STYLE = `
  .sv.mr { max-width: 940px; }
  .mr-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; min-width: 0; }
  .mr .sv-rules, .mr .mr-runde { margin-top: 12px; }

  /* Stand: eine Kachel pro Person, darin die Flotte */
  .mr-stand { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; margin: 0 -16px; padding: 0; list-style: none; }
  .mr-stand > li {
    position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 18px auto; align-items: center; gap: 0 6px; min-width: 0; padding: 4px 9px 9px;
    background: var(--c); color: #fff;
  }
  .mr[style*="--leute:4;"] .mr-stand { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mr[style*="--leute:5;"] .mr-stand { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .mr[style*="--leute:5;"] .mr-stand > li { grid-column: span 2; }
  .mr[style*="--leute:5;"] .mr-stand > li:nth-child(n + 4) { grid-column: span 3; }
  .mr-name { grid-column: 1 / 3; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; }
  .mr-da { grid-area: 2 / 2; width: 18px; height: 18px; padding: 2px; background: #fff; visibility: hidden; }
  .mr-da path { fill: none; stroke: #0c0c0c; stroke-width: 4; stroke-dasharray: 1; stroke-dashoffset: 1; }
  .mr-stand .da .mr-da { visibility: visible; }
  .mr-stand .da .mr-da path { stroke-dashoffset: 0; transition: stroke-dashoffset 240ms ease-out; }
  .mr-flotte { position: relative; grid-area: 2 / 1; display: flex; align-items: center; gap: 4px; min-width: 0; min-height: 1.2rem; }
  .mr-flotte .sv-mini { flex: 0 1 calc(var(--n) * 8px); width: auto; min-width: 0; height: 10px; transition: opacity 400ms ease-out; }
  .mr-flotte .sv-mini.gone { opacity: .28; }
  .mr-flotte em { position: absolute; left: 0; top: 50%; transform: translateY(-50%); visibility: hidden; font: 700 .8rem / 1.2 var(--font-body); }
  .mr-stand .raus .sv-mini { visibility: hidden; }
  .mr-stand .raus em { visibility: visible; }
  .mr-stand b { grid-area: 1 / 3 / 3 / 4; min-width: 1.1em; text-align: right; font: var(--fett) var(--t-lg) / 1.1 var(--font-display); }
  .mr-plus { position: absolute; right: 2.9rem; top: 50%; margin-top: -.68em; padding: 0 6px; background: #fff; color: #0c0c0c; font: var(--fett) var(--t-md) / 1.35 var(--font-display); opacity: 0; pointer-events: none; }
  .mr-stand .sieger { box-shadow: inset 0 0 0 4px var(--c), inset 0 0 0 7px #fff; }

  /* Das Meer ist weiß, sobald es allen gehört. Die Schiffe tragen die Farbe ihres Besitzers. */
  .sv.mr .sv-stage { min-width: 0; }
  .sv.mr .sv-board.big { --cell: min(44px, calc((100cqw + 26px) / var(--spalten))); padding-inline: 0; }
  .sv.mr .sv-head { padding-inline: 16px; }
  .sv.mr .sv-fleet, .sv.mr:not(.placing) .sv-head { display: none; }
  .sv.mr:not(.placing) .sv-board.big { padding-block: 6px 10px; }
  .sv.mr .sv-board.weiss { --paper: #fff; --muted: #595959; }
  .mr .weiss .sv-sea { border-color: #0c0c0c; }
  .mr .weiss .sv-cell { border-color: #c9c9c9; }
  .mr .weiss .sv-cell.aim:hover { background: #e4e4e4; }
  .mr .weiss .sv-cell.aim:active { background: #d0d0d0; }
  .mr .weiss .sv-cell.aim::before, .mr .weiss .sv-cell.aim::after { background: #0c0c0c; }
  .sv.mr .weiss .sv-ship svg .h { fill: var(--sc); }
  .sv.mr .weiss .sv-ship svg .d { fill: #fff; }
  .sv.mr .weiss .sv-ship svg .dl { stroke: #fff; }
  .sv.mr .weiss .sv-ship.mr-unten svg g, .sv.mr .weiss .sv-ship.mr-unten svg .d, .sv.mr .weiss .sv-ship.mr-unten svg .dl, .sv.mr .weiss .sv-ship.mr-unten svg circle { display: none; }
  .mr .weiss .sv-mark .x { stroke: #fff; stroke-width: 17; }
  .mr .weiss .sv-mark.mr-tief .x { stroke-width: 26; transform: scale(.58); transform-origin: 50px 50px; }
  .sv.mr.over [data-board="defense"] .sv-grid { opacity: 1; }
  .mr .weiss .sv-mark.miss circle { fill: #8f8f8f; }
  .mr .sv-mark.new.hit svg { animation-delay: calc(380ms + var(--d)); }
  .mr .sv-mark.new.miss svg { animation-delay: calc(380ms + var(--d)); }
  .mr-rand, .mr-ziel { position: absolute; left: 0; top: 0; width: var(--c); height: var(--c); transform: translate(calc(var(--x) * var(--c)), calc(var(--y) * var(--c))); }
  .mr .sv-calm { z-index: 2; } /* Rahmen über Schiffen und Treffern */
  .mr-rand::before { content: ''; position: absolute; inset: calc(var(--t) * 4px); border: 3px solid var(--sc); box-shadow: inset 0 0 0 1.5px #fff; }
  .mr-rand.new::before { animation: sv-lock 260ms cubic-bezier(.2,.8,.2,1) var(--d) backwards; }
  .mr-ziel::before, .mr-ziel::after { content: ''; position: absolute; }
  .mr-ziel::before { inset: -3px; border: 4px solid var(--sc); background: #fff; animation: sv-lock 200ms cubic-bezier(.2,.8,.2,1) backwards; }
  .mr-ziel::after { left: 50%; top: 50%; width: 46%; height: 46%; border-radius: 50%; transform: translate(-50%, -50%); border: 3px solid var(--sc); }
  .mr-ziel.fest::before { background: var(--sc); }
  .mr-ziel.fest::after { background: #fff; border-color: #fff; }
  .mr .weiss .sv-shell::before { background: var(--sc); animation-delay: calc(120ms + var(--d)); }
  .mr .weiss .sv-ripple::before { border-color: #8f8f8f; animation-delay: calc(420ms + var(--d)); }

  /* Schießen */
  .mr-feuer { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; margin-inline: -16px; }
  .mr-feuer.mit-uhr { grid-template-columns: minmax(0, 1fr) 5.2rem; }
  .mr-knopf { min-height: 64px; font: var(--fett) var(--t-lg) / 1.15 var(--font-display); text-transform: uppercase; }
  .mr-uhr { display: grid; place-items: center; min-height: 64px; background: var(--wash); font: var(--fett) var(--t-xl) / 1 var(--font-display); }
  .mr-uhr:not(.laeuft) { color: var(--muted); }
  .mr-uhr.laeuft { background: #dc1f0f; color: #fff; }
  .mr.placing .mr-feuer, .mr.placing .mr-runde { display: none; }
  .mr.over .mr-knopf, .mr.over .mr-uhr { visibility: hidden; }

  /* Was in der letzten Runde geschah */
  .mr-runde h3 { margin: 0 0 6px; font: var(--fett) var(--t-md) / 1.4 var(--font-display); text-transform: uppercase; }
  .mr-runde ol { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; }
  .mr-runde li { display: grid; grid-template-columns: minmax(0, 6.6em) 2.4em minmax(0, 1fr); align-items: center; gap: 10px; min-height: 2.3rem; border-top: 1px solid var(--hairline); font-size: var(--t-sm); }
  .mr-runde b { font: var(--fett) var(--t-base) / 1.3 var(--font-display); }
  .mr-wer { display: inline-block; max-width: 100%; justify-self: start; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; vertical-align: middle; padding: 2px 7px; background: var(--c); color: #fff; font-weight: 700; }
  .mr-was { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; min-width: 0; }
  .mr-weg { font-weight: 700; }

  @media (min-width: 700px) {
    .mr-stand, .mr-feuer { margin-inline: 0; }
  }
  @container (min-width: 860px) {
    .mr .mr-stand, .mr[style*="--leute:4;"] .mr-stand, .mr[style*="--leute:5;"] .mr-stand { grid-template-columns: repeat(var(--leute), minmax(0, 1fr)); }
    .mr .mr-stand > li:nth-child(n) { grid-column: auto; }
  }
  @container (min-width: 600px) {
    .mr:not(.placing):not(.mr-tv) .mr-grid { grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto auto auto 1fr auto; column-gap: 20px; }
    .mr:not(.placing) .mr-stand, .mr:not(.placing) .sv-status, .mr:not(.placing) .sv-rules { grid-column: 1 / -1; }
    .mr:not(.placing):not(.mr-tv) .sv-stage { grid-row: 3 / 5; }
    .sv.mr.mr:not(.sv-tv):not(.placing) .sv-stage { grid-template-columns: minmax(0, 1fr); }
    .sv.mr.mr:not(.sv-tv):not(.placing) .sv-board.big { --cell: min(38px, calc((100cqw - 230px) / var(--spalten))); padding: 6px 0 10px; }
    .sv.mr.placing .sv-board.big { --cell: min(36px, calc((100cqw - 290px) / var(--spalten))); padding-inline: 16px; }
    .sv.mr.placing .sv-stage { grid-template-columns: auto minmax(0, 1fr); }
    .mr:not(.mr-tv) .mr-runde li { display: flex; flex-wrap: wrap; align-content: center; gap: 2px 8px; min-height: 3.5rem; }
    .mr:not(.mr-tv) .mr-runde .mr-wer { max-width: 9em; }
    .sv.mr .sv-head { padding-inline: 0; }
    .mr:not(.placing) .mr-feuer { align-self: start; padding-top: 12px; }
  }

  /* Bildschirm: links Stand, Runde und Schüsse, rechts das Meer so groß es geht */
  .sv.mr-tv { max-width: none; }
  .sv.mr.mr-tv .mr-grid { grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto auto 1fr; gap: .5rem 1.6rem; }
  .sv.mr.mr-tv .mr-grid > * { grid-column: 1; margin: 0; }
  .sv.mr.mr-tv .mr-grid > .sv-stage { grid-column: 2; grid-row: 1 / -1; }
  .sv.mr.mr-tv .mr-stand { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sv.mr.mr-tv .mr-stand > li:nth-child(n) { grid-column: auto; padding: .35rem .7rem .45rem; }
  .sv.mr-tv .mr-flotte { min-height: 1.35rem; }
  .sv.mr-tv .mr-da { width: 1.2rem; height: 1.2rem; }
  .sv.mr-tv .mr-flotte .sv-mini { flex-basis: calc(var(--n) * .8rem); height: .9rem; }
  .sv.mr.mr-tv.mr-tv .sv-stage .sv-board.big { --cell: min(calc((100vh - 8rem) / var(--spalten)), calc(56cqw / var(--spalten))); padding: 0; }
  .sv.mr-tv .mr-flotte em { font-size: 1.05rem; line-height: 1.1; }
  .sv.mr-tv .sv-head, .sv.mr-tv .sv-dock { display: none; }
  .sv.mr.mr-tv .mr-feuer { display: block; }
  .sv.mr-tv .mr-uhr { min-height: 2.6rem; justify-content: start; padding-inline: 1.1rem; }
  .sv.mr-tv .mr-runde li { min-height: 1.9rem; grid-template-columns: minmax(0, 8em) 2.4em minmax(0, 1fr); }
  .sv.mr-tv .mr-runde b { font-size: var(--t-md); }

  @media (prefers-reduced-motion: reduce) { .mr-fx { display: none; } }
`;
