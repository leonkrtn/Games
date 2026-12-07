// Die Minispiele des Hais (Spielzimmer auf ?seite=hai). Ohne React: playGame() baut ein Spiel in `host` und meldet
// am Ende die Punkte (onEnd). Die Seite (components/Hai.js) schickt sie an den Server (t: 'minispiel').
//
//   futter   Futterregen: Der Hai schnappt fallendes Essen, Krempel kostet ein Leben (Canvas)
//   blubber  Blubberturm: Er hüpft von Qualle zu Qualle nach oben, wer runterfällt, ist raus (Canvas)
//   memory   Muschelpaare: acht Paare Meerestiere aufdecken, Punkte für wenige Züge und Tempo
//   koralle  Korallenkonzert: Folgen nachtippen, die jede Runde länger werden
//
// Viele bewegte Dinge zeichnet ein <canvas> mit requestAnimationFrame (CLAUDE.md, Motion), die Zeichnungen kommen
// als SVG-Bilder aus hai-art.js und hai-spiele-art.js.

import { shark, FOOD_ART } from './hai-art';
import { SEA, SEA_COLORS, CARD_BACK, JUNK, GOLDFISH, LIFE, JELLY, JELLY_BLUE, BUBBLE_PAD, SEAWEED } from './hai-spiele-art';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#141414';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** SVG-Zeichnung als Bild für das Canvas (doppelt so groß gerastert wie gezeichnet, damit es scharf bleibt). */
function sprite(body, box, w, h) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="${NS}" viewBox="${box}" width="${w * 2}" height="${h * 2}">${body}</svg>`)}`;
  return img.decode().then(
    () => img,
    () => img,
  );
}
const sharkSprite = (face, outfit, w) => sprite(shark({ ...face, outfit }), '0 -26 165 134', w, (w * 134) / 165);

function el(tag, cls, html = '') {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.innerHTML = html;
  return e;
}

/** Canvas in host: so breit wie der Platz (höchstens 480), Höhe nach ratio, aber nie höher als das Fenster. */
function canvasIn(host, ratio) {
  const wrap = el('div', 'hs-canvas-wrap');
  const c = el('canvas', 'hs-canvas');
  wrap.append(c);
  host.append(wrap);
  const W = Math.floor(Math.min(host.clientWidth || 360, 480));
  const H = Math.floor(clamp(W * ratio, 300, Math.max(300, innerHeight - 170)));
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = W * dpr;
  c.height = H * dpr;
  c.style.width = `${W}px`;
  c.style.height = `${H}px`;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  return { wrap, c, ctx, W, H, u: W / 360 };
}

function loop(signal, fn) {
  let last = performance.now();
  let id = 0;
  const step = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (signal.aborted) return;
    if (fn(dt, t) !== false) id = requestAnimationFrame(step);
  };
  id = requestAnimationFrame(step);
  signal.addEventListener('abort', () => cancelAnimationFrame(id));
}

const font = () => getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif';

/** Großer Knopf über dem Spielfeld zum Starten (Tastatur: Fokus liegt darauf). */
function startButton(wrap, text, onStart, signal) {
  const b = el('button', 'btn primary hs-start', text);
  b.type = 'button';
  wrap.append(b);
  requestAnimationFrame(() => b.focus({ preventScroll: true }));
  b.addEventListener(
    'click',
    () => {
      b.remove();
      onStart();
    },
    { signal, once: true },
  );
  return b;
}

// Steuerung für die Canvas-Spiele: Finger oder Maus geben das Ziel vor, Pfeiltasten schieben es
function steer(c, signal, W, get, set) {
  const at = (e) => {
    const r = c.getBoundingClientRect();
    set(clamp(((e.clientX - r.left) / r.width) * W, 0, W));
  };
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture?.(e.pointerId);
    at(e);
  }, { signal });
  c.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || e.buttons) && at(e), { signal });
  const keys = new Set();
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      keys.add(e.key);
      e.preventDefault();
    }
  }, { signal });
  addEventListener('keyup', (e) => keys.delete(e.key), { signal });
  return (dt, speed) => {
    if (keys.has('ArrowLeft')) set(clamp(get() - speed * dt, 0, W));
    if (keys.has('ArrowRight')) set(clamp(get() + speed * dt, 0, W));
  };
}

function bubbles(n, W, H, u) {
  return Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (2 + Math.random() * 4) * u, v: (14 + Math.random() * 20) * u }));
}
function drawBubbles(ctx, list, dt, H, W) {
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(20,20,20,.35)';
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  for (const b of list) {
    b.y -= b.v * dt;
    if (b.y < -10) {
      b.y = H + 10;
      b.x = Math.random() * W;
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// --- Futterregen ---

async function futter(host, { outfit, onEnd, signal }) {
  const { wrap, c, ctx, W, H, u } = canvasIn(host, 1.3);
  const SW = 118 * u;
  const SH = (SW * 134) / 165;
  const goods = ['fischstaebchen', 'apfel', 'banane', 'pizza', 'croissant', 'onigiri', 'melone', 'taco', 'pancakes'];
  const [open, happy, sad, gold, life, weed, ...rest] = await Promise.all([
    sharkSprite({ eye: 'auf', mouth: 'auf' }, outfit, SW),
    sharkSprite({ eye: 'froh', mouth: 'froh' }, outfit, SW),
    sharkSprite({ eye: 'muede', mouth: 'traurig' }, outfit, SW),
    sprite(GOLDFISH, '0 0 40 40', 40 * u, 40 * u),
    sprite(LIFE, '0 0 40 40', 24 * u, 24 * u),
    sprite(SEAWEED(56), '-10 -60 30 62', 30 * u, 62 * u),
    ...goods.map((id) => sprite(FOOD_ART[id], '0 0 40 40', 36 * u, 36 * u)),
    ...Object.values(JUNK).map((b) => sprite(b, '0 0 40 40', 36 * u, 36 * u)),
  ]);
  if (signal.aborted) return;
  const foods = rest.slice(0, goods.length);
  const junk = rest.slice(goods.length);
  const F = font();
  const floorY = H - 30 * u;
  const s = { x: W / 2, target: W / 2, dir: -1, lives: 3, score: 0, items: [], parts: [], texts: [], spawn: 0.6, t: 0, shake: 0, over: false, started: false };
  const deco = bubbles(10, W, H, u);
  const move = steer(c, signal, W, () => s.target, (v) => (s.target = v));
  const mouth = () => {
    const top = floorY - SH + 14 * u;
    const x = s.x - SW / 2 + (s.dir < 0 ? 0.19 : 0.81) * SW;
    return { x, y: top + 0.69 * SH };
  };
  const burst = (x, y, color, n = 6) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      s.parts.push({ x, y, vx: Math.cos(a) * 90 * u, vy: Math.sin(a) * 90 * u - 60 * u, life: 0.6, color });
    }
  };

  const draw = (dt) => {
    ctx.fillStyle = '#dceef5';
    ctx.fillRect(0, 0, W, H);
    drawBubbles(ctx, deco, dt, H, W);
    for (const [i, x] of [24, 300, 340].entries()) ctx.drawImage(weed, x * u, floorY - (50 + i * 8) * u, 26 * u, (52 + i * 8) * u);
    // Sand
    ctx.fillStyle = '#ecd08f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, floorY);
    ctx.quadraticCurveTo(W / 2, floorY - 10 * u, W + 2, floorY);
    ctx.lineTo(W + 2, H + 2);
    ctx.lineTo(-2, H + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dinge
    for (const it of s.items) {
      ctx.save();
      ctx.globalAlpha = it.fade ?? 1;
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);
      const size = it.kind === 'gold' ? 40 * u : 36 * u;
      ctx.drawImage(it.img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    // Hai
    const m = mouth();
    const near = s.items.some((it) => !it.done && it.kind !== 'junk' && it.y > m.y - 90 * u && it.y < m.y && Math.abs(it.x - m.x) < 60 * u);
    const img = s.over ? sad : near ? open : happy;
    const bob = Math.sin(s.t * 3) * 2 * u;
    const shake = s.shake > 0 ? Math.sin(s.shake * 60) * 6 * u * (s.shake / 0.4) : 0;
    ctx.save();
    ctx.translate(s.x + shake, floorY - SH / 2 + 14 * u + bob);
    if (s.dir > 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -SW / 2, -SH / 2, SW, SH);
    ctx.restore();
    // Funken und Zahlen
    for (const p of s.parts) {
      ctx.globalAlpha = clamp(p.life / 0.6, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const t of s.texts) {
      ctx.globalAlpha = clamp(t.life / 0.5, 0, 1);
      ctx.font = `800 ${22 * u}px ${F}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fbf9f4';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    // Anzeige
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i < s.lives ? 1 : 0.18;
      ctx.drawImage(life, (10 + i * 26) * u, 10 * u, 24 * u, 24 * u);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'right';
    ctx.font = `800 ${34 * u}px ${F}`;
    ctx.fillStyle = INK;
    ctx.fillText(String(s.score), W - 14 * u, 40 * u);
  };

  const step = (dt) => {
    s.t += dt;
    if (!s.over && s.started) {
      move(dt, 420 * u);
      const delta = clamp(s.target - s.x, -760 * u * dt, 760 * u * dt);
      s.x = clamp(s.x + delta, SW * 0.35, W - SW * 0.35);
      if (Math.abs(s.target - s.x) > 6 * u) s.dir = Math.sign(s.target - s.x);
      s.spawn -= dt;
      if (s.spawn <= 0) {
        s.spawn = clamp(0.95 - s.score * 0.012, 0.36, 0.95) * (0.8 + Math.random() * 0.4);
        const r = Math.random();
        const kind = r < 0.24 ? 'junk' : r < 0.31 && s.score > 4 ? 'gold' : 'food';
        s.items.push({
          kind,
          img: kind === 'junk' ? pick(junk) : kind === 'gold' ? gold : pick(foods),
          x: (24 + Math.random() * 312) * u,
          y: -24 * u,
          vy: (130 + Math.min(260, s.score * 4)) * u * (kind === 'gold' ? 1.25 : 1),
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 3,
        });
      }
      const m = mouth();
      for (const it of s.items) {
        if (it.done) {
          it.fade = (it.fade ?? 1) - dt * 3;
          it.y += it.vy * dt * 0.2;
          continue;
        }
        it.y += it.vy * dt;
        it.rot += it.vr * dt;
        if (Math.abs(it.x - m.x) < 28 * u && it.y > m.y - 24 * u && it.y < m.y + 16 * u) {
          it.done = true;
          it.fade = 0;
          if (it.kind === 'junk') {
            s.lives--;
            s.shake = 0.4;
            s.texts.push({ text: 'Bäh', x: m.x, y: m.y - 40 * u, life: 0.8, color: '#c0392b' });
            burst(m.x, m.y, '#8a6340');
          } else {
            const n = it.kind === 'gold' ? 5 : 1;
            s.score += n;
            s.texts.push({ text: `+${n}`, x: m.x, y: m.y - 34 * u, life: 0.7, color: n > 1 ? '#c9a52c' : INK });
            burst(m.x, m.y, it.kind === 'gold' ? '#e8c547' : '#f0d07a');
          }
        } else if (it.y > floorY + 4 * u) {
          it.done = true;
          if (it.kind !== 'junk') {
            s.lives--;
            s.texts.push({ text: 'Daneben', x: it.x, y: floorY - 16 * u, life: 0.8, color: '#c0392b' });
          }
        }
      }
      s.items = s.items.filter((it) => !it.done || it.fade > 0);
      if (s.lives <= 0) {
        s.over = true;
        setTimeout(() => !signal.aborted && onEnd(s.score), reducedMotion() ? 300 : 1200);
      }
    }
    for (const p of s.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * u * dt;
      p.life -= dt;
    }
    s.parts = s.parts.filter((p) => p.life > 0);
    for (const t of s.texts) {
      t.y -= 40 * u * dt;
      t.life -= dt;
    }
    s.texts = s.texts.filter((t) => t.life > 0);
    s.shake = Math.max(0, s.shake - dt);
    draw(dt);
  };
  loop(signal, step);
  startButton(wrap, 'Los', () => (s.started = true), signal);
}

// --- Blubberturm ---

async function blubber(host, { outfit, onEnd, signal }) {
  const { wrap, c, ctx, W, H, u } = canvasIn(host, 1.5);
  const SW = 78 * u;
  const SH = (SW * 134) / 165;
  const [up, down, sad, pink, blue, bubble, weed] = await Promise.all([
    sharkSprite({ eye: 'froh', mouth: 'froh' }, outfit, SW),
    sharkSprite({ eye: 'auf', mouth: 'auf' }, outfit, SW),
    sharkSprite({ eye: 'muede', mouth: 'traurig' }, outfit, SW),
    sprite(JELLY, '0 0 80 32', 84 * u, 34 * u),
    sprite(JELLY_BLUE, '0 0 80 32', 84 * u, 34 * u),
    sprite(BUBBLE_PAD, '0 0 80 32', 84 * u, 34 * u),
    sprite(SEAWEED(56), '-10 -60 30 62', 30 * u, 62 * u),
  ]);
  if (signal.aborted) return;
  const F = font();
  const G = 1500 * u;
  const JUMP = 830 * u;
  const ground = H - 40 * u;
  const s = { x: W / 2, y: ground - 30 * u, vy: 0, target: W / 2, cam: 0, best: 0, over: false, started: false, t: 0, plats: [], pops: [] };
  const deco = bubbles(12, W, H, u);
  const move = steer(c, signal, W, () => s.target, (v) => (s.target = v));
  const score = () => Math.floor(s.best / (10 * u));
  let top = ground;
  const addPlatform = () => {
    const sc = score();
    const gap = (58 + Math.random() * (46 + Math.min(70, sc * 0.18))) * u;
    top -= gap;
    const r = Math.random();
    const type = r < Math.min(0.3, sc / 900) ? 'bubble' : r < Math.min(0.62, 0.08 + sc / 700) ? 'move' : 'jelly';
    s.plats.push({ x: (50 + Math.random() * 260) * u, y: top, type, vx: (40 + Math.random() * 50) * u * (Math.random() < 0.5 ? -1 : 1), gone: false });
  };
  while (top > -H) addPlatform();

  const draw = (dt) => {
    ctx.fillStyle = '#d6eaf2';
    ctx.fillRect(0, 0, W, H);
    drawBubbles(ctx, deco, dt, H, W);
    // Boden am Anfang
    const gy = ground - s.cam;
    if (gy < H + 20) {
      for (const [i, x] of [20, 120, 310].entries()) ctx.drawImage(weed, x * u, gy - (48 + i * 6) * u, 26 * u, (52 + i * 6) * u);
      ctx.fillStyle = '#ecd08f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-2, gy, W + 4, H);
      ctx.beginPath();
      ctx.moveTo(-2, gy);
      ctx.lineTo(W + 2, gy);
      ctx.stroke();
    }
    for (const p of s.plats) {
      if (p.gone) continue;
      const y = p.y - s.cam;
      if (y < -40 || y > H + 40) continue;
      ctx.drawImage(p.type === 'bubble' ? bubble : p.type === 'move' ? blue : pink, p.x - 42 * u, y - 10 * u, 84 * u, 34 * u);
    }
    ctx.strokeStyle = INK;
    for (const b of s.pops) {
      ctx.globalAlpha = clamp(b.life / 0.4, 0, 1);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = (1 - b.life / 0.4) * 30 * u + 10 * u;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * r, b.y - s.cam + Math.sin(a) * r * 0.5, 3 * u, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Hai, Nase nach oben
    ctx.save();
    ctx.translate(s.x, s.y - s.cam);
    const tilt = clamp((s.target - s.x) / (200 * u), -0.35, 0.35);
    ctx.rotate(Math.PI / 2 + tilt);
    const squash = s.squash > 0 ? 1 - s.squash * 0.5 : 1;
    ctx.scale(squash, 1 / squash);
    ctx.drawImage(s.over ? sad : s.vy < 0 ? up : down, -SW / 2, -SH / 2, SW, SH);
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.font = `800 ${34 * u}px ${F}`;
    ctx.fillStyle = INK;
    ctx.fillText(String(score()), W - 14 * u, 40 * u);
    ctx.font = `700 ${14 * u}px ${F}`;
    ctx.fillText('Meter', W - 14 * u, 58 * u);
  };

  const step = (dt) => {
    s.t += dt;
    s.squash = Math.max(0, (s.squash ?? 0) - dt * 4);
    if (s.started && !s.over) {
      move(dt, 380 * u);
      s.x = clamp(s.x + clamp(s.target - s.x, -520 * u * dt, 520 * u * dt), 22 * u, W - 22 * u);
      const before = s.y;
      s.vy += G * dt;
      s.y += s.vy * dt;
      const foot = 30 * u;
      if (s.vy > 0) {
        if (before + foot <= ground && s.y + foot >= ground && s.best < 200 * u) {
          s.y = ground - foot;
          s.vy = -JUMP;
          s.squash = 0.3;
        }
        for (const p of s.plats) {
          if (p.gone) continue;
          if (before + foot <= p.y + 2 * u && s.y + foot >= p.y && Math.abs(s.x - p.x) < 50 * u) {
            s.y = p.y - foot;
            s.vy = -JUMP * (p.type === 'bubble' ? 1.08 : 1);
            s.squash = 0.3;
            if (p.type === 'bubble') {
              p.gone = true;
              s.pops.push({ x: p.x, y: p.y, life: 0.4 });
            }
            break;
          }
        }
      }
      for (const p of s.plats)
        if (p.type === 'move') {
          p.x += p.vx * dt;
          if (p.x < 46 * u || p.x > W - 46 * u) p.vx *= -1;
        }
      const climbed = ground - 30 * u - s.y;
      s.best = Math.max(s.best, climbed);
      s.cam = Math.min(s.cam, s.y - H * 0.4);
      while (top > s.cam - 60 * u) addPlatform();
      s.plats = s.plats.filter((p) => p.y - s.cam < H + 80 * u);
      if (s.y - s.cam > H + 70 * u) {
        s.over = true;
        setTimeout(() => !signal.aborted && onEnd(score()), reducedMotion() ? 300 : 900);
      }
    } else if (!s.started) {
      s.y = ground - 30 * u + Math.sin(s.t * 3) * 3 * u;
    }
    for (const b of s.pops) b.life -= dt;
    s.pops = s.pops.filter((b) => b.life > 0);
    draw(dt);
  };
  loop(signal, step);
  startButton(wrap, 'Los', () => {
    s.started = true;
    s.vy = -JUMP;
  }, signal);
}

// --- Muschelpaare ---

function memory(host, { onEnd, signal }) {
  const kinds = Object.keys(SEA);
  const deck = [...kinds, ...kinds].sort(() => Math.random() - 0.5);
  const root = el(
    'div',
    'hs-memory',
    `<p class="hs-bar"><span>Züge <b class="num" data-moves>0</b></span><span>Paare <b class="num" data-pairs>0</b></span><span>Zeit <b class="num" data-time>0</b></span></p>
<div class="hs-mem-grid">${deck
      .map(
        (k, i) =>
          `<button type="button" class="hs-card" data-i="${i}" aria-label="Verdeckte Karte" style="--d:${(i % 4) * 45 + Math.floor(i / 4) * 45}ms"><span class="hs-card-in"><span class="hs-card-back"><svg viewBox="0 0 40 40" aria-hidden="true">${CARD_BACK}</svg></span><span class="hs-card-front" style="--c:${SEA_COLORS[k]}"><svg viewBox="0 0 40 40" aria-hidden="true">${SEA[k]}</svg></span></span></button>`,
      )
      .join('')}</div>`,
  );
  host.append(root);
  const cards = [...root.querySelectorAll('.hs-card')];
  const label = { krabbe: 'Krabbe', seestern: 'Seestern', qualle: 'Qualle', fisch: 'Fisch', schildkroete: 'Schildkröte', muschel: 'Muschel', seepferdchen: 'Seepferdchen', krake: 'Krake' };
  let open = [];
  let moves = 0;
  let pairs = 0;
  let t0 = 0;
  let lock = false;
  const timer = setInterval(() => {
    if (t0) root.querySelector('[data-time]').textContent = String(Math.floor((performance.now() - t0) / 1000));
  }, 250);
  signal.addEventListener('abort', () => clearInterval(timer));
  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('.hs-card');
      if (!b || lock || b.classList.contains('up')) return;
      t0 ||= performance.now();
      const i = Number(b.dataset.i);
      b.classList.add('up');
      b.setAttribute('aria-label', label[deck[i]]);
      open.push(i);
      if (open.length < 2) return;
      moves++;
      root.querySelector('[data-moves]').textContent = String(moves);
      const [a, c] = open;
      open = [];
      if (deck[a] === deck[c]) {
        pairs++;
        root.querySelector('[data-pairs]').textContent = String(pairs);
        for (const k of [a, c]) cards[k].classList.add('found');
        if (pairs === kinds.length) {
          clearInterval(timer);
          const secs = Math.floor((performance.now() - t0) / 1000);
          const points = clamp(200 - 8 * Math.max(0, moves - kinds.length) - secs, 10, 200);
          root.classList.add('done');
          setTimeout(() => !signal.aborted && onEnd(points), reducedMotion() ? 200 : 1100);
        }
      } else {
        lock = true;
        setTimeout(() => {
          for (const k of [a, c]) {
            cards[k].classList.remove('up');
            cards[k].classList.add('miss');
            cards[k].setAttribute('aria-label', 'Verdeckte Karte');
            setTimeout(() => cards[k].classList.remove('miss'), 300);
          }
          lock = false;
        }, 850);
      }
    },
    { signal },
  );
}

// --- Korallenkonzert ---

function koralle(host, { onEnd, signal }) {
  const pads = ['krabbe', 'seestern', 'fisch', 'schildkroete'];
  const names = ['Krabbe', 'Seestern', 'Fisch', 'Schildkröte'];
  const root = el(
    'div',
    'hs-koralle',
    `<p class="hs-bar"><span class="hs-k-status" aria-live="polite">Hör zu und tipp nach.</span><span>Runde <b class="num" data-round>1</b></span></p>
<div class="hs-k-pads">${pads
      .map((k, i) => `<button type="button" class="hs-pad" data-pad="${i}" aria-label="${names[i]}" disabled style="--c:${SEA_COLORS[k]};--d:${i * 70}ms"><svg viewBox="0 0 40 40" aria-hidden="true">${SEA[k]}</svg></button>`)
      .join('')}</div>`,
  );
  host.append(root);
  const buttons = [...root.querySelectorAll('.hs-pad')];
  const status = root.querySelector('.hs-k-status');
  const seq = [];
  let pos = 0;
  let audio = null;
  const tone = (i, ms) => {
    if (!audio) return;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = [262, 330, 392, 523][i];
    g.gain.setValueAtTime(0, audio.currentTime);
    g.gain.linearRampToValueAtTime(0.07, audio.currentTime + 0.02);
    g.gain.linearRampToValueAtTime(0, audio.currentTime + ms / 1000);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + ms / 1000 + 0.05);
  };
  const flash = (i, ms) => {
    buttons[i].classList.add('lit');
    tone(i, ms);
    setTimeout(() => buttons[i].classList.remove('lit'), ms);
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const lock = (on) => buttons.forEach((b) => (b.disabled = on));
  signal.addEventListener('abort', () => audio?.close?.());
  const play = async () => {
    lock(true);
    root.dataset.phase = 'hoeren';
    status.textContent = 'Hör zu.';
    root.querySelector('[data-round]').textContent = String(seq.length + 1);
    seq.push(Math.floor(Math.random() * 4));
    await wait(600);
    const ms = Math.max(260, 520 - seq.length * 18);
    for (const i of seq) {
      if (signal.aborted) return;
      flash(i, ms);
      await wait(ms + 160);
    }
    pos = 0;
    root.dataset.phase = 'tippen';
    status.textContent = 'Jetzt du.';
    lock(false);
  };
  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('.hs-pad');
      if (!b || b.disabled) return;
      const i = Number(b.dataset.pad);
      flash(i, 260);
      if (i !== seq[pos]) {
        lock(true);
        b.classList.add('wrong');
        root.dataset.phase = 'aus';
        status.textContent = 'Daneben.';
        setTimeout(() => !signal.aborted && onEnd(seq.length - 1), reducedMotion() ? 300 : 1100);
        return;
      }
      pos++;
      if (pos === seq.length) {
        lock(true);
        status.textContent = 'Richtig.';
        root.classList.remove('good');
        void root.offsetWidth;
        root.classList.add('good');
        setTimeout(play, 500);
      }
    },
    { signal },
  );
  startButton(
    root,
    'Los',
    () => {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        audio = null;
      }
      play();
    },
    signal,
  );
}

const GAMES = { futter, blubber, memory, koralle };

/** Startet ein Minispiel in host. onEnd(punkte) kommt einmal am Ende. Aufräumen über signal. */
export function playGame(id, host, opts) {
  host.innerHTML = '';
  host.dataset.game = id;
  GAMES[id](host, opts);
}
