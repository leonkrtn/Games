// Flotte auf einem Raster: Regeln fürs Aufstellen, die Schiffe als Zeichnung und das Aufstellen im Browser
// (setzen, drehen, ziehen, Hafen). Reines Modul, läuft auf Server und im Browser; alles mit `el`, `board` oder `e`
// nur im Browser. Genutzt vom Duell (games/schiffe-versenken.js) und vom gemeinsamen Meer (lib/meer.js).
//
//   const F = flotte(10, [{ id, name, size, art }]);   // Felder pro Seite, Schiffe (art = Schlüssel in ART)
//
// Eine Aufstellung ist { [schiff]: { x, y, v } }, v = senkrecht. Felder sind Zahlen, zeilenweise ab null.
// Die Styles (.sv-…) stehen im Spiel; das Meer, auf dem aufgestellt wird, hat data-board="defense".

const LETTERS = 'ABCDEFGHIJKLMNOP';

// Eigene Illustrationen (Skill „zeichnen“): Schiffe von oben, Bug nach links, ein Feld = 100 Einheiten. Flach in zwei
// Tönen: .h Rumpf (weiß), .d Aufbauten (schwarz), .dl Rohre. Ein versenktes Schiff tauscht die Töne (CSS .sunk).

// Rumpf mit spitzem Bug links, beam = halbe Breite (Schlachtschiff breit, Zerstörer schlank)
const hull = (L, beam) => {
  const t = 50 - beam;
  const b = 50 + beam;
  return `<path class="h" d="M4 50 C18 ${t + 8} 52 ${t} 92 ${t} L${L - 22} ${t} C${L - 10} ${t} ${L - 5} ${t + 8} ${L - 5} ${t + 18} L${L - 5} ${b - 18} C${L - 5} ${b - 8} ${L - 10} ${b} ${L - 22} ${b} L92 ${b} C52 ${b} 18 ${b - 8} 4 50 Z"/>
  <g class="d"><circle cx="34" cy="${50 - beam * 0.3}" r="3.4"/><circle cx="34" cy="${50 + beam * 0.3}" r="3.4"/></g>`;
};
// Geschützturm: Rohre zeigen zum Bug (dir -1) oder nach achtern (dir 1); überhöhte Türme haben kurze Rohre
const turret = (x, dir = -1, r = 15, len = 26) => `<g class="turm">
  <path class="dl" d="M${x} 44 h${dir * (r + len)} M${x} 56 h${dir * (r + len)}" stroke-width="7"/>
  <circle class="d" cx="${x}" cy="50" r="${r}"/>
</g>`;
const bridge = (x, w) => `<g class="bruecke">
  <rect class="d" x="${x}" y="29" width="${w}" height="42"/>
  <rect class="h" x="${x + 7}" y="36" width="8" height="28"/>
</g>`;
const funnel = (x) => `<g class="schornstein"><circle class="d" cx="${x}" cy="50" r="14"/><circle class="h" cx="${x}" cy="50" r="6"/></g>`;
const art = (L, inner) => `<svg viewBox="0 0 ${L} 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;

export const ART = {
  schlachtschiff: art(500, `${hull(500, 36)}${turret(112)}${turret(170, -1, 17, 4)}${bridge(208, 78)}${funnel(318)}${funnel(354)}${turret(414, 1)}`),
  kreuzer: art(400, `${hull(400, 32)}${turret(110)}${bridge(148, 64)}${funnel(240)}${funnel(276)}${turret(330, 1, 14)}`),
  zerstoerer: art(300, `${hull(300, 28)}${turret(100, -1, 13)}${bridge(132, 52)}${funnel(212)}<rect class="d" x="238" y="38" width="36" height="24"/>`),
  uboot: art(200, `
    <path class="h" d="M6 50 C6 31 36 23 70 23 L150 23 C178 23 195 35 195 50 C195 65 178 77 150 77 L70 77 C36 77 6 69 6 50 Z"/>
    <path class="d" d="M80 50 C80 38 98 34 116 35 C134 36 146 42 146 50 C146 58 134 64 116 65 C98 66 80 62 80 50 Z"/>
    <circle class="h" cx="108" cy="50" r="6"/><path class="dl" d="M150 50 H186" stroke-width="5"/>`),
};

// Treffer: weißes Feld mit Kreuz in der Farbe des Meeres, so wächst aus Treffern das weiße Schiff. Auf einem
// versenkten Schiff nur noch das Kreuz (CSS .down). Wasser: ein weißer Punkt.
export const HIT = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect class="f" width="100" height="100"/><path class="x" d="M24 24 L76 76 M76 24 L24 76"/></svg>`;
export const SPLASH = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="17" fill="#fff"/></svg>`;

export function flotte(N, FLEET) {
  const SHIP = Object.fromEntries(FLEET.map((f) => [f.id, f]));
  const coord = (i) => `${LETTERS[i % N]}${Math.floor(i / N) + 1}`;
  const cellsOf = (id, p) => Array.from({ length: SHIP[id].size }, (_, k) => (p.v ? (p.y + k) * N + p.x : p.y * N + p.x + k));
  function around(i) {
    const x = i % N;
    const y = Math.floor(i / N);
    const out = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N) out.push((y + dy) * N + x + dx);
      }
    }
    return out;
  }

  // Nur die bekannten Schiffe mit sauberen Zahlen übernehmen.
  function clean(layout) {
    const out = {};
    for (const f of FLEET) {
      const p = layout?.[f.id];
      if (p) out[f.id] = { x: Number(p.x), y: Number(p.y), v: p.v === true };
    }
    return out;
  }

  // Fehler einer Aufstellung als Satz, oder null, wenn alles passt.
  function problem(layout, complete = true) {
    const taken = new Map();
    for (const f of FLEET) {
      const p = layout[f.id];
      if (!p) {
        if (complete) return `${f.name} fehlt noch.`;
        continue;
      }
      if (![p.x, p.y].every((n) => Number.isInteger(n) && n >= 0 && n < N)) return `${f.name} liegt außerhalb.`;
      if ((p.v ? p.y : p.x) + f.size > N) return `${f.name} ragt über den Rand.`;
      for (const c of cellsOf(f.id, p)) {
        if (taken.has(c)) return 'Schiffe dürfen nicht übereinander liegen.';
        taken.set(c, f.id);
      }
    }
    for (const [c, id] of taken) {
      if (around(c).some((n) => taken.has(n) && taken.get(n) !== id)) return 'Schiffe dürfen sich nicht berühren, auch nicht über Eck.';
    }
    return null;
  }

  function randomLayout() {
    const rand = (n) => Math.floor(Math.random() * n);
    for (;;) {
      const layout = {};
      const blocked = new Set();
      let ok = true;
      for (const f of FLEET) {
        let placed = false;
        for (let a = 0; a < 300 && !placed; a++) {
          const v = Math.random() < 0.5;
          const p = { x: rand(v ? N : N - f.size + 1), y: rand(v ? N - f.size + 1 : N), v };
          const cells = cellsOf(f.id, p);
          if (cells.some((c) => blocked.has(c))) continue;
          layout[f.id] = p;
          for (const c of cells) [c, ...around(c)].forEach((n) => blocked.add(n));
          placed = true;
        }
        if (!placed) {
          ok = false;
          break;
        }
      }
      if (ok) return layout;
    }
  }

  const shipAt = (fleet, i) => FLEET.find((f) => fleet[f.id] && cellsOf(f.id, fleet[f.id]).includes(i))?.id ?? null;
  const sunkBy = (fleet, id, shots) => cellsOf(id, fleet[id]).every((c) => shots.includes(c));

  // ---------- Anzeige (nur im Browser) ----------

  function boardShell(kind) {
    const letters = LETTERS.slice(0, N).split('');
    return `<section class="sv-board buehne" data-board="${kind}" style="--felder:${N};--spalten:${N + 1}">
      <header class="sv-head"><span class="sv-title"></span><span class="sv-fleet"></span></header>
      <div class="sv-grid">
        <span></span>${letters.map((l) => `<span class="sv-lab">${l}</span>`).join('')}
        ${Array.from({ length: N }, (_, r) => `<span class="sv-lab" style="grid-row:${r + 2};grid-column:1">${r + 1}</span>`).join('')}
        <div class="sv-sea">
          <div class="sv-cells">${Array.from({ length: N * N }, (_, i) => `<button type="button" class="sv-cell ${i % N === N - 1 ? 'sv-rechts' : ''} ${i >= N * (N - 1) ? 'sv-unten' : ''}" data-i="${i}" style="--x:${i % N};--y:${Math.floor(i / N)}" aria-label="${coord(i)}" disabled></button>`).join('')}</div>
          <div class="sv-calm"></div>
          <div class="sv-ships"></div>
          <div class="sv-marks"></div>
          <div class="sv-fx"></div>
        </div>
      </div>
    </section>`;
  }

  function occupiedBy(layout) {
    const map = new Map();
    for (const f of FLEET) if (layout[f.id]) for (const c of cellsOf(f.id, layout[f.id])) map.set(c, f.id);
    return map;
  }

  // `warten`: was die anderen gerade tun (HTML), steht unter den Knöpfen
  function dockHTML(u, game, { bereit, warten }) {
    if (bereit) return `<div class="sv-dock-row"><button class="link" data-action="aendern" data-value="1">Flotte ändern</button></div>`;
    const harbor = FLEET.filter((f) => !u.layout[f.id]);
    const err = problem(u.layout);
    const value = game.esc(JSON.stringify({ layout: u.layout }));
    const hint = u.sel
      ? u.layout[u.sel]
        ? `${SHIP[u.sel].name}: Nochmal antippen dreht es, Ziehen verschiebt es.`
        : `${SHIP[u.sel].name}: Tippe auf das Feld für den Bug oder zieh es ins Meer.`
      : harbor.length
        ? 'Zieh ein Schiff aus dem Hafen ins Meer oder tippe es an und dann ein Feld.'
        : 'Alle Schiffe stehen. Zum Ändern ein Schiff ziehen oder antippen.';
    return `${harbor.length ? `<div class="sv-harbor" aria-label="Hafen">
        ${harbor.map((f) => `<button type="button" class="sv-dockship ${u.sel === f.id ? 'sel' : ''}" data-dock="${f.id}" style="--n:${f.size}" aria-label="${f.name} setzen">${ART[f.art]}</button>`).join('')}
      </div>` : ''}
      <p class="sv-hint">${hint}</p>
      <div class="sv-dock-row">
        <button class="btn" data-action="zufall" data-value="1">Zufällig</button>
        <button class="btn primary" data-action="bereit" data-value="${value}" ${err ? 'disabled' : ''}>Bereit</button>
        <span class="muted">${warten}</span>
      </div>`;
  }

  function onPlaceClick(e, root, game, u, paint) {
    if (performance.now() - u.dragEnd < 400) return; // das war ein Ziehen, kein Tippen
    const dock = e.target.closest('[data-dock]');
    if (dock) {
      u.sel = u.sel === dock.dataset.dock ? null : dock.dataset.dock;
      paint();
      return;
    }
    const shipEl = e.target.closest('[data-board="defense"] .sv-ships [data-ship]');
    const cell = shipEl ? null : e.target.closest('[data-board="defense"] .sv-cell');
    if (!shipEl && !cell) return;
    const i = cell ? Number(cell.dataset.i) : null;
    const owner = shipEl ? shipEl.dataset.ship : occupiedBy(u.layout).get(i);
    const board = root.querySelector('[data-board="defense"]');
    let from = null;
    if (owner && owner === u.sel) {
      // Nochmal antippen: drehen (um den Bug), wenn es passt
      const p = u.layout[owner];
      const next = { ...u.layout, [owner]: { ...p, v: !p.v } };
      if (problem(next, false)) return nope(board, owner, game);
      u.layout = next;
    } else if (owner) {
      u.sel = owner; // ein gesetztes Schiff aufnehmen
    } else if (u.sel) {
      // Bug auf das Feld; passt es so nicht, dann andersherum gedreht
      const v = u.layout[u.sel]?.v ?? false;
      const at = (vv) => ({ ...u.layout, [u.sel]: { x: i % N, y: Math.floor(i / N), v: vv } });
      const next = [at(v), at(!v)].find((l) => !problem(l, false));
      if (!next) return nope(board, u.sel, game, i);
      if (!u.layout[u.sel]) from = root.querySelector(`[data-dock="${u.sel}"] svg`)?.getBoundingClientRect();
      u.layout = next;
    } else return;
    paint();
    ghost(board, u);
    if (from && !game.reducedMotion) sail(board, u.sel, from, u.layout[u.sel].v);
  }

  // Ziehen mit Finger oder Maus: ein Schiff im Hafen oder auf dem Meer greifen und auf ein Feld legen.
  // Nur die Schiffe selbst haben touch-action: none (CSS), daneben scrollt die Seite wie gewohnt.
  // Erst ab ein paar Pixeln Weg ist es Ziehen; sonst bleibt es ein Tippen (onPlaceClick).
  // Bewegung und Loslassen hören am window mit, damit das Ziehen auch übersteht, dass render() neu zeichnet.
  function startDrag(e, root, game, u, paint) {
    if (e.button > 0 || u.drag) return;
    const board = root.querySelector('[data-board="defense"]');
    const shipEl = e.target.closest('[data-board="defense"] .sv-ships [data-ship]');
    const dockEl = shipEl ? null : e.target.closest('[data-dock]');
    if (!shipEl && !dockEl) return;
    const id = shipEl ? shipEl.dataset.ship : dockEl.dataset.dock;
    const sea = board.querySelector('.sv-sea');
    const g = seaGeo(sea);
    const onSea = Boolean(shipEl);
    const v = onSea ? u.layout[id].v : false;
    // Griff: wo der Finger relativ zur linken oberen Ecke des Bugfelds sitzt (Meer-Pixel)
    let grab;
    if (onSea) {
      const pt = g.at(e);
      grab = { x: pt.x - u.layout[id].x * g.c, y: pt.y - u.layout[id].y * g.c };
    } else {
      const r = dockEl.getBoundingClientRect();
      const k = Math.min(SHIP[id].size - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * SHIP[id].size)));
      grab = { x: (k + 0.5) * g.c, y: g.c / 2 };
    }
    const d = { id, pointer: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, node: null, target: null, ctrl: new AbortController() };
    u.drag = d;
    const stop = () => d.ctrl.abort();
    game.signal.addEventListener('abort', stop, { once: true });
    const opts = { signal: d.ctrl.signal };
    const base = () => (onSea ? u.layout[id] : { x: 0, y: 0 });

    const follow = (ev) => {
      const geo = seaGeo(sea);
      const pt = geo.at(ev);
      const left = pt.x - grab.x;
      const top = pt.y - grab.y;
      d.node.style.setProperty('--dx', `${left - base().x * geo.c}px`);
      d.node.style.setProperty('--dy', `${top - base().y * geo.c}px`);
      const over = pt.x > -geo.c && pt.y > -geo.c && pt.x < geo.w + geo.c && pt.y < geo.w + geo.c;
      d.target = over ? { x: Math.round(left / geo.c), y: Math.round(top / geo.c), v } : null;
      target(board, id, d.target, d.target && problem({ ...u.layout, [id]: d.target }, false));
    };
    const begin = () => {
      d.moved = true;
      u.hover = null;
      ghost(board, u);
      if (onSea) {
        d.node = board.querySelector(`.sv-ships [data-ship="${id}"]`);
      } else {
        // Aus dem Hafen: ein Schiff in Spielgröße folgt dem Finger, der Platz im Hafen bleibt blass zurück
        d.node = document.createElement('div');
        d.node.className = 'sv-ship sv-float';
        d.node.style.cssText = `--x:0;--y:0;--n:${SHIP[id].size};--r:0deg`;
        d.node.innerHTML = ART[SHIP[id].art];
        board.querySelector('.sv-fx').append(d.node);
        root.querySelector(`[data-dock="${id}"]`)?.classList.add('lifted');
      }
      d.node.classList.add('dragging');
    };
    const end = (ev, cancel) => {
      if (ev.pointerId !== d.pointer) return;
      stop();
      game.signal.removeEventListener('abort', stop);
      u.drag = null;
      target(board, id, null);
      if (!d.moved) return; // nur getippt
      u.dragEnd = performance.now();
      const geo = seaGeo(sea);
      const node = board.querySelector(`.sv-ships [data-ship="${id}"]`) ?? d.node; // falls neu gezeichnet wurde
      const dx = parseFloat(d.node.style.getPropertyValue('--dx')) || 0;
      const dy = parseFloat(d.node.style.getPropertyValue('--dy')) || 0;
      const now = { left: base().x * geo.c + dx, top: base().y * geo.c + dy }; // wo es gerade schwebt
      const ok = !cancel && d.target && !problem({ ...u.layout, [id]: d.target }, false);
      if (!onSea) d.node.remove();
      if (ok) {
        u.layout = { ...u.layout, [id]: d.target };
        u.sel = id;
        paint();
        settle(board.querySelector(`.sv-ships [data-ship="${id}"]`), now.left - d.target.x * geo.c, now.top - d.target.y * geo.c);
      } else if (onSea && !cancel && !d.target) {
        // Neben dem Meer losgelassen: zurück in den Hafen
        const { [id]: _, ...rest } = u.layout;
        u.layout = rest;
        u.sel = null;
        paint();
      } else {
        if (onSea) settle(node, dx, dy); // gleitet zurück an seinen Platz
        else paint();
        if (d.target) nope(board, id, game);
      }
    };
    window.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== d.pointer) return;
      if (!d.moved) {
        if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 6) return;
        begin();
      }
      ev.preventDefault();
      follow(ev);
    }, opts);
    window.addEventListener('pointerup', (ev) => end(ev, false), opts);
    window.addEventListener('pointercancel', (ev) => end(ev, true), opts);
  }

  // Meer-Koordinaten: Pixel ab der Innenkante des Meeres, c = Feldgröße
  function seaGeo(sea) {
    const r = sea.getBoundingClientRect();
    const w = sea.clientWidth;
    return { c: w / N, w, at: (ev) => ({ x: ev.clientX - r.left - sea.clientLeft, y: ev.clientY - r.top - sea.clientTop }) };
  }

  // Schiff von einer Verschiebung (px) aus an seinen Platz gleiten lassen
  function settle(node, dx, dy) {
    if (!node) return;
    node.classList.add('dragging'); // ohne Übergang auf den Startpunkt setzen
    node.style.setProperty('--dx', `${dx}px`);
    node.style.setProperty('--dy', `${dy}px`);
    node.getBoundingClientRect();
    node.classList.remove('dragging', 'drop');
    node.style.setProperty('--dx', '0px');
    node.style.setProperty('--dy', '0px');
  }

  // Beim Ziehen: die Felder, auf denen das Schiff landen würde (unter dem Schiff, damit der Finger nichts verdeckt)
  function target(board, id, p, bad) {
    const layer = board.querySelector('.sv-calm');
    let n = layer.querySelector('.sv-target');
    if (!p) return n?.remove();
    if (!n) {
      n = document.createElement('div');
      layer.append(n);
    }
    n.className = `sv-target ${bad ? 'bad' : ''}`;
    n.style.cssText = `--x:${p.x};--y:${p.y};--n:${SHIP[id].size};--r:${p.v ? '90deg' : '0deg'}`;
  }

  // Ein Schiff gleitet aus dem Hafen auf sein Feld (FLIP am inneren SVG, das Schiff selbst ist gedreht).
  function sail(board, id, from, v) {
    const node = board.querySelector(`[data-ship="${id}"]`);
    const svg = node?.firstElementChild;
    if (!svg) return;
    node.classList.remove('drop');
    const to = svg.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const k = from.width / (v ? to.height : to.width);
    const [lx, ly] = v ? [dy, -dx] : [dx, dy];
    svg.animate([{ transform: `translate(${lx}px, ${ly}px) scale(${k})` }, { transform: 'none' }], {
      duration: 380,
      easing: 'cubic-bezier(.6,0,.2,1)',
    });
  }

  // Passt nicht: kurz rot aufblinken lassen
  function nope(board, id, game, at) {
    const layer = board.querySelector('.sv-fx');
    const x = at !== undefined ? at % N : null;
    const y = at !== undefined ? Math.floor(at / N) : null;
    const target = at !== undefined ? null : board.querySelector(`[data-ship="${id}"]`);
    if (target && !game.reducedMotion) {
      target.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 300 });
    }
    if (x !== null) {
      const n = document.createElement('span');
      n.className = 'sv-nope';
      n.style.setProperty('--x', x);
      n.style.setProperty('--y', y);
      layer.append(n);
      setTimeout(() => n.remove(), 600);
    }
  }

  // Vorschau beim Darüberfahren: wo das gewählte Schiff landen würde
  function ghost(board, u) {
    const layer = board.querySelector('.sv-fx');
    layer.querySelector('.sv-ghost')?.remove();
    if (u.sel === null || u.hover === null || occupiedBy(u.layout).has(u.hover)) return;
    const p = { x: u.hover % N, y: Math.floor(u.hover / N), v: u.layout[u.sel]?.v ?? false };
    const bad = Boolean(problem({ ...u.layout, [u.sel]: p }, false));
    const n = document.createElement('div');
    n.className = `sv-ship sv-ghost ${bad ? 'bad' : ''}`;
    n.style.cssText = `--x:${p.x};--y:${p.y};--n:${SHIP[u.sel].size};--r:${p.v ? '90deg' : '0deg'}`;
    n.innerHTML = ART[SHIP[u.sel].art];
    layer.append(n);
  }

  return {
    n: N, fleet: FLEET, ship: SHIP, coord, cellsOf, around, clean, problem, randomLayout, shipAt, sunkBy,
    boardShell, occupiedBy, dockHTML, onPlaceClick, startDrag, ghost,
  };
}
