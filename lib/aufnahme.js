// Ton im Browser: aufnehmen, umdrehen, als WAV verschicken und abspielen („Sträwkcür“). Reines Modul ohne Importe.
//
// Jeder Browser nimmt in einem anderen Format auf (Safari MP4, Chrome WebM), und nicht jeder spielt alles ab. Deshalb
// wird die Aufnahme gleich in Einzelwerte zerlegt (decodeAudioData) und als WAV verschickt: 16 kHz, ein Kanal, acht
// Sekunden sind rund 250 KB. Umdrehen heißt dann nur: die Werte von hinten lesen.
// Abgespielt wird mit einem <audio>-Element: Web Audio bleibt auf dem iPhone stumm, wenn der Lautlos-Schalter an ist.

export const RATE = 16_000;

/** Aufnehmen. Rückgabe: { stop(), done: Promise<Float32Array> }; onLevel(0…1) etwa zwanzigmal pro Sekunde */
export async function record({ maxMs, onLevel, signal }) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Dieser Browser kann keinen Ton aufnehmen.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (err) {
    throw new Error(
      err?.name === 'NotAllowedError'
        ? 'Der Browser darf das Mikrofon nicht benutzen. Erlaube es in den Einstellungen der Seite.'
        : 'Hier ist kein Mikrofon zu finden.',
    );
  }
  const ctx = new (window.AudioContext ?? window.webkitAudioContext)();
  ctx.resume?.().catch(() => {});
  const node = ctx.createAnalyser();
  node.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(node);
  const buf = new Uint8Array(node.fftSize);
  const meter = setInterval(() => {
    node.getByteTimeDomainData(buf);
    let max = 0;
    for (const v of buf) max = Math.max(max, Math.abs(v - 128));
    onLevel?.(Math.min(1, max / 90));
  }, 50);
  const recorder = new MediaRecorder(stream);
  const parts = [];
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stop = () => recorder.state !== 'inactive' && recorder.stop();
  const timer = setTimeout(stop, maxMs);
  signal?.addEventListener('abort', stop);
  const done = new Promise((resolve, reject) => {
    recorder.onstop = async () => {
      clearInterval(meter);
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      try {
        const bytes = await new Blob(parts, { type: recorder.mimeType }).arrayBuffer();
        resolve(trim(await resample(await ctx.decodeAudioData(bytes))));
      } catch {
        reject(new Error('Die Aufnahme ist nichts geworden. Bitte nochmal.'));
      } finally {
        ctx.close();
      }
    };
  });
  recorder.start();
  return { stop, done };
}

async function resample(audio) {
  const length = Math.max(1, Math.ceil(audio.duration * RATE));
  const off = new (window.OfflineAudioContext ?? window.webkitOfflineAudioContext)(1, length, RATE);
  const src = off.createBufferSource();
  src.buffer = audio;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

/** Stille an den Enden weg (ein Rest bleibt) und auf gleiche Lautstärke bringen. Leer, wenn nichts zu hören ist. */
export function trim(samples) {
  const step = RATE / 50; // zwanzig Millisekunden
  const loud = [];
  let peak = 0;
  for (let i = 0; i < samples.length; i += step) {
    let max = 0;
    for (let j = i; j < Math.min(samples.length, i + step); j++) max = Math.max(max, Math.abs(samples[j]));
    loud.push(max);
    peak = Math.max(peak, max);
  }
  if (peak < 0.01) return new Float32Array(0);
  const limit = peak * 0.08;
  const first = loud.findIndex((v) => v >= limit);
  const last = loud.findLastIndex((v) => v >= limit);
  const cut = samples.slice(Math.max(0, first - 6) * step, (last + 8) * step);
  const gain = Math.min(20, 0.92 / peak);
  for (let i = 0; i < cut.length; i++) cut[i] *= gain;
  return cut;
}

export const reversed = (samples) => Float32Array.from(samples).reverse();

/** Einzelwerte → WAV-Datei (Blob) */
export function toWav(samples) {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, t) => [...t].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // ein Kanal
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([v], { type: 'audio/wav' });
}

/** WAV von toWav() → Einzelwerte */
export function fromWav(buffer) {
  const v = new DataView(buffer);
  return Float32Array.from({ length: Math.floor((buffer.byteLength - 44) / 2) }, (_, i) => v.getInt16(44 + i * 2, true) / 0x7fff);
}

/** n Balkenhöhen (0…1) für das Bild der Aufnahme */
export function peaks(samples, n) {
  const step = samples.length / n;
  const out = Array.from({ length: n }, (_, i) => {
    let sum = 0;
    const from = Math.floor(i * step);
    const to = Math.max(from + 1, Math.floor((i + 1) * step));
    for (let j = from; j < to; j++) sum += (samples[j] ?? 0) ** 2;
    return Math.sqrt(sum / (to - from));
  });
  const max = Math.max(...out, 1e-6);
  return out.map((v) => v / max);
}

/**
 * Lädt eine Aufnahme und spielt sie ab, wie sie verschickt wurde ('ton') oder wieder umgedreht ('original').
 * onState({ playing, which, at }) mit at = 0…1 während des Abspielens
 */
export function createPlayer({ url, signal, onState }) {
  const audio = new Audio();
  audio.preload = 'auto';
  let urls = null;
  let which = null;
  let raf = 0;
  const report = (playing) => onState?.({ playing, which, at: audio.duration ? Math.min(1, audio.currentTime / audio.duration) : 0 });
  const loop = () => {
    report(!audio.paused);
    if (!audio.paused) raf = requestAnimationFrame(loop);
  };
  audio.onplay = () => {
    cancelAnimationFrame(raf);
    loop();
  };
  audio.onended = () => {
    cancelAnimationFrame(raf);
    onState?.({ playing: false, which, at: 0 });
  };
  const ready = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Die Aufnahme ist nicht mehr da.');
    const samples = fromWav(await res.arrayBuffer());
    urls = { ton: URL.createObjectURL(toWav(samples)), original: URL.createObjectURL(toWav(reversed(samples))) };
    return samples;
  })();
  ready.catch(() => {});
  const stop = () => {
    audio.pause();
    cancelAnimationFrame(raf);
    onState?.({ playing: false, which, at: 0 });
  };
  signal?.addEventListener('abort', () => {
    audio.pause();
    cancelAnimationFrame(raf);
    ready.then(() => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)), () => {});
  });
  return {
    ready,
    stop,
    get playing() {
      return !audio.paused && !audio.ended;
    },
    get which() {
      return which;
    },
    /** Muss direkt im Tipp laufen (Browser erlauben Ton nur nach einer Eingabe); wirft NotAllowedError, wenn nicht */
    async play(kind = 'ton', speed = 1) {
      if (!urls) await ready;
      which = kind;
      if (audio.src !== urls[kind]) audio.src = urls[kind];
      audio.currentTime = 0;
      audio.preservesPitch = true;
      audio.playbackRate = speed;
      await audio.play();
    },
  };
}
