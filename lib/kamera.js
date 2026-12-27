// Kamera im Browser für Spiele mit Fotos: eigenes Fenster über der Seite (<dialog>) mit Live-Bild, Selbstauslöser,
// Zeitlimit und „Nochmal“. Geht die Kamera nicht (keine Erlaubnis, keine Kamera, altes Gerät), springt die
// Kamera-App des Handys bzw. die Dateiauswahl ein. Reines Modul ohne Importe, alles nur im Browser.
//
//   const cam = openCamera({ game, facing: 'user', title: 'Gleich kommt die Situation.', onShot: async (canvas) => {…} });
//   await cam.ready;                       // Kamera läuft oder ist abgelehnt: erst jetzt die Uhr starten
//   cam.set({ title: '…', deadline: ms }); // Serverzeit; bei null löst sie selbst aus und schickt ab
//
// onShot bekommt ein <canvas> (für game.upload) oder null (Zeit um, kein Bild). Wirft es, bleibt das Fenster offen
// und zeigt den Fehler. Das Live-Bild verlässt das Gerät nie, nur das abgeschickte Foto.

const MAX = 1200; // längste Kante des Fotos in Pixeln

const SHUTTER = `<svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="33" fill="#fff" stroke="#141414" stroke-width="3"/><circle class="cam-dot" cx="36" cy="36" r="25" fill="#c0622b" stroke="#141414" stroke-width="2.4"/><path d="M22 30 A16 16 0 0 1 32 21" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
const FLIP = `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14 A11.5 11.5 0 0 1 25 9 M27 18 A11.5 11.5 0 0 1 7 23"/><path d="M25.5 3.5 V9.5 H19.5 M6.5 28.5 V22.5 H12.5"/><circle cx="16" cy="16" r="3.4" fill="#fff"/></g></svg>`;
const CORNERS = `<svg class="cam-corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14 V4 H16 M84 4 H96 V14 M96 86 V96 H84 M16 96 H4 V86" fill="none" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;

/** Bild (img, video, canvas) in ein neues Canvas: höchstens MAX, bei aspect passend beschnitten, auf Wunsch gespiegelt */
export function toCanvas(source, { aspect = null, mirror = false } = {}) {
  let w = source.videoWidth || source.naturalWidth || source.width;
  let h = source.videoHeight || source.naturalHeight || source.height;
  let [x, y] = [0, 0];
  if (aspect && w / h > aspect) {
    x = (w - h * aspect) / 2;
    w = h * aspect;
  } else if (aspect) {
    y = (h - w / aspect) / 2;
    h = w / aspect;
  }
  const k = Math.min(1, MAX / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // durchsichtige PNGs bekommen Papier statt Schwarz
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Datei aus <input type="file"> → Canvas. Aufnahmeort und andere Angaben in der Datei bleiben auf dem Gerät. */
export async function fileToCanvas(file, options) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return toCanvas(img, options);
  } catch {
    throw new Error('Das Bild konnte nicht gelesen werden. Bitte ein anderes nehmen.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function openCamera({ game, facing = 'user', aspect = null, title = '', send = 'Nehmen', countdown = 3, onShot, onClose }) {
  const d = document.createElement('dialog');
  d.className = 'cam';
  d.setAttribute('aria-label', 'Kamera');
  d.innerHTML = `<div class="cam-in">
    <div class="cam-top"><p class="cam-title"></p><b class="cam-clock num" role="timer"></b></div>
    <div class="cam-mid"><div class="cam-frame" style="--ar:${aspect ?? 0.75}">
      <video playsinline muted autoplay></video><div class="cam-still"></div>${CORNERS}
      <p class="cam-count num" aria-live="assertive"></p><i class="cam-flash"></i>
      <div class="cam-none"><p></p><label class="btn">Kamera-App öffnen<input type="file" accept="image/*" capture="${facing}"></label></div>
    </div></div>
    <p class="cam-msg" role="alert"></p>
    <div class="cam-bar">
      <button type="button" class="link cam-close">Schließen</button>
      <button type="button" class="cam-shoot" aria-label="Auslösen" disabled>${SHUTTER}</button>
      <button type="button" class="cam-flip" aria-label="Kamera wechseln">${FLIP}</button>
      <button type="button" class="btn cam-again">Nochmal</button>
      <button type="button" class="btn primary cam-send">${send}</button>
    </div></div>`;
  document.body.append(d);
  const $ = (q) => d.querySelector(q);
  const video = $('video');
  let stream = null;
  let shot = null;
  let mode = facing;
  let deadline = null;
  let counting = 0;
  let sending = false;
  let closed = false;
  let expired = false;
  const state = (s) => {
    d.dataset.state = s; // start | live | count | shot | none
    $('.cam-shoot').disabled = s !== 'live';
  };
  const say = (text) => ($('.cam-msg').textContent = text);

  function stop() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  function close(why) {
    if (closed) return;
    closed = true;
    clearInterval(counting);
    clearInterval(clock);
    stop();
    video.srcObject = null;
    d.close();
    d.remove();
    onClose?.(why);
  }

  async function run() {
    stop();
    state('start');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('keine Kamera');
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 1280 } } });
      if (closed) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      video.srcObject = s;
      d.classList.toggle('mirror', mode === 'user');
      await video.play();
      if (!aspect) $('.cam-frame').style.setProperty('--ar', video.videoWidth / video.videoHeight || 0.75);
      state('live');
    } catch (err) {
      if (closed) return;
      state('none');
      $('.cam-none p').textContent = err?.name === 'NotAllowedError'
        ? 'Der Browser darf die Kamera nicht benutzen. Erlaube sie in den Einstellungen der Seite oder nimm die Kamera-App.'
        : 'Hier läuft keine Kamera. Nimm die Kamera-App oder ein Bild.';
    }
  }

  function freeze(canvas) {
    shot = canvas;
    if (!aspect) $('.cam-frame').style.setProperty('--ar', canvas.width / canvas.height);
    $('.cam-still').replaceChildren(canvas);
    state('shot');
  }
  function snap() {
    clearInterval(counting);
    $('.cam-count').textContent = '';
    freeze(toCanvas(video, { aspect, mirror: mode === 'user' }));
    if (!game.reducedMotion) $('.cam-flash').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  }
  function shoot() {
    if (d.dataset.state !== 'live') return;
    say('');
    const left = deadline ? deadline - game.now() : Infinity;
    if (!countdown || left < countdown * 1000 + 800) return snap();
    state('count');
    let n = countdown;
    const tick = () => {
      if (!n) return snap();
      const el = $('.cam-count');
      el.textContent = String(n--);
      if (!game.reducedMotion) el.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    tick();
    counting = setInterval(tick, 800);
  }
  async function deliver() {
    if (sending || closed) return;
    sending = true;
    $('.cam-send').disabled = $('.cam-again').disabled = true;
    say('');
    try {
      await onShot(shot);
      close('shot');
    } catch (err) {
      say(err?.message ?? 'Das hat nicht geklappt. Bitte nochmal.');
      sending = false;
      $('.cam-send').disabled = false;
      $('.cam-again').disabled = false;
    }
  }

  const clock = setInterval(() => {
    const el = $('.cam-clock');
    if (!deadline) return;
    const left = Math.max(0, Math.ceil((deadline - game.now()) / 1000));
    if (el.textContent !== String(left)) el.textContent = String(left);
    el.classList.toggle('hot', left <= 10);
    if (left > 0 || expired) return;
    expired = true; // Zeit um: nehmen, was gerade zu sehen ist
    if (!shot && stream && video.videoWidth) snap();
    deliver();
  }, 200);

  $('.cam-shoot').onclick = shoot;
  $('.cam-again').onclick = () => {
    shot = null;
    say('');
    if (stream) {
      if (!aspect) $('.cam-frame').style.setProperty('--ar', video.videoWidth / video.videoHeight || 0.75);
      state('live');
    } else run();
  };
  $('.cam-send').onclick = deliver;
  $('.cam-close').onclick = () => !sending && close('cancel');
  $('.cam-flip').onclick = () => {
    if (d.dataset.state !== 'live') return;
    mode = mode === 'user' ? 'environment' : 'user';
    run();
  };
  $('.cam-none input').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      freeze(await fileToCanvas(file, { aspect }));
    } catch (err) {
      say(err.message);
    }
  };
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!sending) close('cancel');
  });
  game.signal.addEventListener('abort', () => close('abort'));

  const api = {
    ready: null,
    get open() {
      return !closed;
    },
    set({ title: t, deadline: end }) {
      if (t !== undefined && $('.cam-title').textContent !== t) {
        const p = $('.cam-title');
        p.textContent = t;
        if (!game.reducedMotion) p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      if (end !== undefined) deadline = end;
    },
    close: () => close('done'),
  };
  $('.cam-title').textContent = title;
  d.showModal();
  api.ready = run();
  return api;
}

export const CAM_STYLE = `
  dialog.cam { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: var(--paper); color: var(--ink); overscroll-behavior: contain; }
  html:has(dialog.cam[open]) { overflow: hidden; }
  .cam-in { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto auto; gap: 10px; height: 100%; max-width: 640px; margin: 0 auto;
    padding: max(14px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
  .cam-top { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 14px; align-items: start; }
  .cam-title { min-height: 3.15em; font: 800 var(--t-lg) / 1.05 var(--font-display); overflow-wrap: break-word; }
  .cam-clock { min-width: 1.6em; text-align: right; font-size: var(--t-2xl); line-height: 1; }
  .cam-clock.hot { color: var(--p1); }
  .cam-mid { container-type: size; display: grid; place-items: center; min-height: 0; }
  .cam-frame { position: relative; width: min(100cqw, calc(100cqh * var(--ar))); aspect-ratio: var(--ar); border: 2px solid var(--ink); border-radius: var(--radius-m); background: #26282a; overflow: hidden; }
  .cam-frame video, .cam-still, .cam-still canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .cam.mirror video { transform: scaleX(-1); }
  .cam-still { visibility: hidden; }
  .cam[data-state="shot"] .cam-still { visibility: visible; }
  .cam-corners { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .cam[data-state="shot"] .cam-corners, .cam[data-state="none"] .cam-corners { visibility: hidden; }
  .cam-count { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-size: 9rem; line-height: 1; -webkit-text-stroke: 4px #141414; paint-order: stroke; pointer-events: none; }
  .cam-flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
  .cam-none { position: absolute; inset: 0; display: none; align-content: center; justify-items: center; gap: 16px; padding: 20px; background: var(--wash); text-align: center; }
  .cam[data-state="none"] .cam-none { display: grid; }
  .cam-none input { position: absolute; width: 1px; height: 1px; min-height: 0; opacity: 0; }
  .cam-none .btn { margin: 0; }
  .cam-none .btn:focus-within { box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--ink); }
  .cam-msg { min-height: 1.3em; line-height: 1.3; color: var(--bad); font-weight: 700; text-align: center; }
  .cam-bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 76px; gap: 12px; }
  .cam-close { justify-self: start; grid-area: 1 / 1; }
  .cam-shoot { grid-area: 1 / 2; width: 76px; height: 76px; padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer; }
  .cam-shoot svg { display: block; width: 100%; height: 100%; }
  .cam-dot { transform-box: fill-box; transform-origin: center; transition: transform 140ms cubic-bezier(.2,.8,.2,1); }
  .cam-shoot:active .cam-dot, .cam[data-state="count"] .cam-dot { transform: scale(.84); }
  .cam-shoot:disabled { opacity: .45; cursor: default; }
  .cam-flip { grid-area: 1 / 3; justify-self: end; width: 48px; height: 48px; padding: 8px; border: 0; background: none; cursor: pointer; }
  .cam-again, .cam-send { display: none; }
  .cam[data-state="shot"] :is(.cam-shoot, .cam-flip, .cam-close), .cam[data-state="none"] :is(.cam-shoot, .cam-flip) { visibility: hidden; }
  .cam[data-state="shot"] .cam-again { display: inline-flex; grid-area: 1 / 1; justify-self: stretch; }
  .cam[data-state="shot"] .cam-send { display: inline-flex; grid-area: 1 / 2 / 1 / 4; }
  @media (prefers-reduced-motion: reduce) { .cam * { animation: none !important; transition: none !important; } }
`;
