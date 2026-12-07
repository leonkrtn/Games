'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { post, storage } from './api';
import { getSupabase } from '@/lib/supabase-browser';
import {
  FOOD,
  FOODS,
  FULL,
  GAME_COINS,
  GAME_MILES,
  ITEM,
  MINIGAME,
  MINIGAMES,
  PLACE,
  PLACES,
  ROOMS,
  SCHATZ,
  SHOP,
  SLOTS,
  TIRED,
  current,
  isNight,
  level,
  mood,
  pantry,
  placeAt,
  placeTo,
  schatzMay,
  stainCount,
  stainOrder,
  statusText,
  trips,
} from '@/lib/hai';
import { HANGER, LAMP_OFF, LAMP_ON, ROLL, SPOTS, coinSvg, foodSvg, heart, iconSvg, mapIconSvg, shark, sharkSvg, spongeSvg, starSvg, wearSvg } from './hai-art';
import { MAP_H, MAP_W, project, scene, worldMap } from './hai-orte';
import { wallpaperSvg } from './hai-zimmer';
import { CARD_BACK, CHEST, CHEST_OPEN, JELLY, SEA, art } from './hai-spiele-art';
import { createStage } from './hai-stage';
import { playGame } from './hai-spiele';
import './hai.css';

/*
  Der gemeinsame Hai (?seite=hai): ein Kuscheltier, das sich zwei Freunde teilen, ungefähr wie ein Tamagotchi.
  Zuhause mit vier Räumen (Küche: essen und trinken, Bad: putzen, Schlafzimmer: Licht aus und anziehen,
  Spielzimmer: Minispiele und Schatztauchen zu zweit), Laden (Leckereien, Kleidung, Tapeten) und Weltkarte.
  Regeln in lib/hai.js, Server in lib/hai-server.js, Zeichnungen in hai-art.js, hai-zimmer.js, hai-orte.js und
  hai-spiele-art.js, Bühne in hai-stage.js, Minispiele in hai-spiele.js.
*/

const haiApi = (msg) => post('/api/hai', msg);
const WORDS = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const word = (n) => (n >= 0 && n <= 12 ? WORDS[n] : String(n));
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
// Zahl im Text: bis zwölf als Wort, darüber in der Zahlenschrift (die Textschrift hat eine durchgestrichene Null)
const Num = ({ n }) => (n >= 0 && n <= 12 ? WORDS[n] : <span className="num">{n}</span>);
const reducedMotion = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const Svg = ({ html, className = '' }) => <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
const ROOM_KEY = 'spielzimmer.hai.raum';
const roomName = (id) => ROOMS.find((r) => r.id === id)?.name ?? '';
const roomIn = (id) => ({ kueche: 'in der Küche', bad: 'im Bad', schlaf: 'im Schlafzimmer', spiel: 'im Spielzimmer' })[id];

/** Hai-Daten vom Server, live aktuell gehalten. Während einer eigenen Animation wird nichts ersetzt. */
function useHai(user, showToast, onUnauthorized) {
  const [data, setData] = useState(null);
  const skew = useRef(0);
  const busy = useRef(0);
  const pending = useRef(false);

  const take = useCallback((r) => {
    skew.current = r.now ? r.now - Date.now() : skew.current;
    setData(r);
  }, []);

  const load = useCallback(async () => {
    if (busy.current) {
      pending.current = true;
      return;
    }
    try {
      take(await haiApi({ t: 'get' }));
    } catch (err) {
      if (err.status === 401) onUnauthorized();
      else if (!err.offline) showToast(err.message);
    }
  }, [take, onUnauthorized, showToast]);

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    const supabase = getSupabase();
    let cleanup;
    if (supabase) {
      const channel = supabase.channel(`user:${user.id}`).on('broadcast', { event: 'update' }, load).subscribe();
      // Falls eine Nachricht verloren geht (Schatztauchen wartet sonst ewig auf den Zug der anderen Person)
      const timer = setInterval(() => document.visibilityState === 'visible' && load(), 20_000);
      cleanup = () => {
        supabase.removeChannel(channel);
        clearInterval(timer);
      };
    } else {
      const timer = setInterval(load, 2500); // lokaler Testmodus
      cleanup = () => clearInterval(timer);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      cleanup();
    };
  }, [load, user.id]);

  // Anfrage mit Animation: busy hält Neuladen zurück, bis apply() die Antwort zeigt.
  const begin = useCallback(() => {
    busy.current++;
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      busy.current--;
      if (!busy.current && pending.current) {
        pending.current = false;
        load();
      }
    };
  }, [load]);

  const now = useCallback(() => Date.now() + skew.current, []);
  return { data, take, load, begin, now };
}

export default function Hai({ user, goHome, showToast, onUnauthorized }) {
  const { data, take, load, begin, now } = useHai(user, showToast, onUnauthorized);
  const [tab, setTab] = useState('hai');
  const [room, setRoomState] = useState('kueche');
  const [, setTick] = useState(0);

  useEffect(() => {
    const saved = storage.get(ROOM_KEY);
    if (ROOMS.some((r) => r.id === saved)) setRoomState(saved);
  }, []);
  const setRoom = useCallback((id) => {
    setRoomState(id);
    storage.set(ROOM_KEY, id);
  }, []);

  // Die Werte sinken langsam: alle halbe Minute neu zeichnen
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const head = (title) => (
    <header>
      <button className="link back" onClick={goHome}>
        Startseite
      </button>
      <h1 className="page-title">{title}</h1>
    </header>
  );

  if (!data)
    return (
      <div className="page hai-page" id="hai-page">
        {head('Hai')}
        <p className="muted">Lädt …</p>
      </div>
    );

  if (!data.hai)
    return (
      <div className="page hai-page" id="hai-page">
        {head('Hai adoptieren')}
        <Adopt friends={data.friends ?? []} take={take} showToast={showToast} />
      </div>
    );

  const send = (msg) => haiApi({ ...msg, room: data.room });
  const props = { data, user, now, send, take, load, begin, showToast };
  const h = current(data.hai, now());
  const tabs = [
    ['hai', 'Zuhause', 'hai-tab-care'],
    ['laden', 'Laden', 'hai-tab-shop'],
    ['welt', 'Weltkarte', 'hai-tab-world'],
  ];
  return (
    <div className="page hai-page" id="hai-page">
      {head(data.hai.name)}
      <Hud h={h} />
      <div className="tabs hai-tabs" role="tablist">
        {tabs.map(([id, label, dom]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)} id={dom}>
            {label}
            {id === 'welt' && trips(data.hai).free > 0 && <span className="hai-dot" role="img" aria-label="Eine Reise ist frei" />}
          </button>
        ))}
      </div>
      {tab === 'hai' && (
        <>
          <Zuhause {...props} room={room} setRoom={setRoom} onShop={() => setTab('laden')} />
          <Manage {...props} onReleased={() => load()} />
        </>
      )}
      {tab === 'laden' && <Shop {...props} room={room} />}
      {tab === 'welt' && <World {...props} onHai={() => setTab('hai')} />}
    </div>
  );
}

// --- Stufe und Münzen ---

/** Zahl, die zum neuen Wert hochzählt (bzw. runter). Schreibt selbst in das Element, React zeichnet nur einmal. */
function Count({ n, className = '', id }) {
  const ref = useRef(null);
  const shown = useRef(n);
  useLayoutEffect(() => {
    ref.current.textContent = String(shown.current);
  }, []);
  useEffect(() => {
    const el = ref.current;
    const from = shown.current;
    if (from === n) return;
    if (reducedMotion()) {
      shown.current = n;
      el.textContent = String(n);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 650);
      shown.current = Math.round(from + (n - from) * (1 - (1 - k) ** 3));
      el.textContent = String(shown.current);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    el.classList.remove('up', 'down');
    void el.offsetWidth;
    el.classList.add(n > from ? 'up' : 'down');
    return () => {
      cancelAnimationFrame(id);
      shown.current = n;
      el.textContent = String(n);
    };
  }, [n]);
  return <span ref={ref} className={className} id={id} />;
}

function Hud({ h }) {
  const l = level(h.xp);
  const frac = Math.min(1, (h.xp - l.from) / (l.to - l.from));
  const prev = useRef(l.level);
  const starRef = useRef(null);
  useEffect(() => {
    if (l.level > prev.current && !reducedMotion())
      starRef.current?.animate(
        [{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.7) rotate(-20deg)' }, { transform: 'scale(1) rotate(0deg)' }],
        { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    prev.current = l.level;
  }, [l.level]);
  return (
    <div className="hai-hud" id="hai-hud">
      <span className="hai-hud-level">
        <span ref={starRef} className="hai-hud-star">
          <Svg html={starSvg()} />
        </span>
        <span className="hai-hud-label">
          Stufe <span className="num hai-hud-num">{l.level}</span>
        </span>
        <span
          className="hai-xp"
          role="meter"
          aria-label="Bis zur nächsten Stufe"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(frac * 100)}
        >
          <span style={{ transform: `scaleX(${frac})` }} />
        </span>
      </span>
      <span className="hai-hud-coins" id="hai-coins" aria-label={`${h.muenzen} Münzen`}>
        <Svg className="hai-coin" html={coinSvg()} />
        <Count n={h.muenzen} className="num hai-hud-count" />
      </span>
    </div>
  );
}

// Münzen fliegen von einem Element zum anderen (Kaufen: vom Zähler zum Laden, Gewinn: zum Zähler)
function flyCoins(from, to, n = 5) {
  if (!from || !to || reducedMotion()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('span');
    c.className = 'hai-fly-coin';
    c.innerHTML = coinSvg();
    document.body.append(c);
    const x0 = a.left + a.width / 2 - 10 + (i - n / 2) * 4;
    const y0 = a.top + a.height / 2 - 10;
    const x1 = b.left + b.width / 2 - 10;
    const y1 = b.top + b.height / 2 - 10;
    const lift = Math.min(120, Math.abs(x1 - x0) * 0.3 + 40);
    const frames = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * lift;
      return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 - 0.3 * t).toFixed(2)})`, opacity: t > 0.92 ? 0 : 1 };
    });
    c.animate(frames, { duration: 620, delay: i * 70, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' }).finished.then(
      () => c.remove(),
      () => c.remove(),
    );
  }
}

// --- Adoptieren ---

function Adopt({ friends, take, showToast }) {
  const [name, setName] = useState('');
  const [friend, setFriend] = useState(null);
  const [busy, setBusy] = useState(false);
  const free = friends.filter((f) => !f.taken);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      take(await haiApi({ t: 'adopt', friend, name }));
    } catch (err) {
      showToast(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="hai-adopt-intro">
        <Svg className="hai-adopt-pic" html={sharkSvg('froh')} />
        <p className="page-intro">
          Ein Kuscheltier-Hai für dich und eine Person. Ihr füttert ihn, putzt ihn, bringt ihn ins Bett und spielt mit
          ihm. Mit den Münzen aus seinen Spielen kauft ihr ihm Leckereien, Kleidung und Tapeten, und mit jeder Partie,
          die ihr zusammen spielt, kommt er weiter in der Welt herum.
        </p>
      </div>
      {friends.length === 0 ? (
        <p className="empty">Dafür brauchst du zuerst einen Freund im Spielzimmer.</p>
      ) : (
        <form className="group-form" onSubmit={submit}>
          <div>
            <label htmlFor="hai-name">Name des Hais</label>
            <input id="hai-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} required autoComplete="off" />
          </div>
          <fieldset>
            <legend className="section-title">Mit wem?</legend>
            <div className="checks">
              {friends.map((f) => (
                <label key={f.id} className={`check ${f.taken ? 'disabled' : ''}`} htmlFor={`hai-friend-${f.id}`}>
                  <input
                    type="radio"
                    name="hai-friend"
                    id={`hai-friend-${f.id}`}
                    checked={friend === f.id}
                    disabled={f.taken}
                    onChange={() => setFriend(f.id)}
                  />
                  <span>
                    <span className="check-title">{f.name}</span>
                    {f.taken && <span className="check-hint">Hat schon einen Hai.</span>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <button className="btn primary" id="hai-adopt" disabled={busy || !friend || !name.trim() || !free.length}>
              Adoptieren
            </button>
          </div>
        </form>
      )}
    </>
  );
}

// --- Zuhause ---

const METERS = [
  ['essen', 'Essen'],
  ['trinken', 'Trinken'],
  ['sauber', 'Sauber'],
  ['energie', 'Energie'],
  ['spass', 'Laune'],
];

function Meter({ label, value, id }) {
  const n = Math.min(10, Math.ceil(value / 10));
  const prev = useRef(0);
  const before = prev.current;
  useEffect(() => {
    prev.current = n;
  });
  return (
    <div className={`hai-meter ${n <= 3 ? 'low' : ''}`} id={id} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span className="hai-meter-label">{label}</span>
      <span className="hai-meter-bar">
        {Array.from({ length: 10 }, (_, i) => {
          const on = i < n;
          const cls = on ? (i >= before ? 'on gain' : 'on') : i < before ? 'lose' : '';
          return <span key={i} className={cls} style={on && i >= before ? { '--d': `${(i - before) * 55}ms` } : undefined} />;
        })}
      </span>
    </div>
  );
}

const who = (id, user, data) => (id === user.id ? 'Du' : id === data.partner?.id ? data.partner.name : 'Jemand');
const has = (subject) => (subject === 'Du' ? 'hast' : 'hat');
const is = (subject) => (subject === 'Du' ? 'bist' : 'ist');
const itemName = (id) => (ITEM[id] ?? FOOD[id])?.name ?? '';

function logText(e, user, data) {
  const s = who(e.by, user, data);
  const name = data.hai.name;
  switch (e.t) {
    case 'adopt':
      return `${s} ${has(s)} ${name} adoptiert.`;
    case 'essen':
      return `${s} ${has(s)} ihn gefüttert: ${FOOD[e.item]?.name}.${e.r === 'mag' ? ' Sein Lieblingsessen.' : e.r === 'nicht' ? ' Mag er nicht.' : ''}`;
    case 'trinken':
      return `${s} ${has(s)} ihm zu trinken gegeben: ${FOOD[e.item]?.name}.${e.r === 'mag' ? ' Sein Lieblingsgetränk.' : e.r === 'nicht' ? ' Mag er nicht.' : ''}`;
    case 'putzen':
      return `${s} ${has(s)} ihn geputzt.`;
    case 'reise':
      return `${s} ${is(s)} mit ihm ${placeTo(PLACE[e.place])} gereist.${e.neu ? ' Neu entdeckt.' : ''}`;
    case 'spiel':
      return `Ihr habt ${e.game} gespielt. ${cap(word(GAME_MILES))} Meilen und ${word(GAME_COINS)} Münzen.`;
    case 'weg':
      return `${name} ist weggeschwommen.`;
    case 'zurueck':
      return `${name} ist zurückgekommen.`;
    case 'licht-aus':
      return `${s} ${has(s)} das Licht ausgemacht. ${name} macht ein Nickerchen.`;
    case 'licht-an':
      return `${s} ${has(s)} ${name} geweckt.`;
    case 'wach':
      return `${name} ist ausgeschlafen.`;
    case 'kauf':
      return `${s} ${has(s)} im Laden eingekauft: ${itemName(e.item)}.`;
    case 'rekord':
      return (
        <>
          {s} {has(s)} bei {MINIGAME[e.game]?.name} einen neuen Rekord: <Num n={e.score} /> Punkte.
        </>
      );
    case 'level':
      return (
        <>
          {name} ist gewachsen. Jetzt Stufe <Num n={e.level} />.
        </>
      );
    case 'schatz':
      return e.won ? (
        <>
          Ihr habt alle drei Schätze gefunden: <Num n={e.score} /> Punkte.
        </>
      ) : (
        `Beim Schatztauchen ist euch die Luft ausgegangen. ${cap(word(e.found))} von drei Schätzen.`
      );
    default:
      return '';
  }
}

function when(at, now) {
  const d = new Date(at);
  const today = new Date(now);
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  const day = (x) => x.toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
  const yesterday = new Date(now - 864e5);
  const label =
    day(d) === day(today)
      ? 'Heute'
      : day(d) === day(yesterday)
        ? 'Gestern'
        : d.toLocaleDateString('de-DE', { weekday: 'long', timeZone: 'Europe/Berlin' });
  return (
    <>
      {now - at > 6 * 864e5 ? <span className="num">{d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Berlin' })}</span> : label}{' '}
      <span className="num">{time}</span>
    </>
  );
}

const chevron = (dir) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${dir < 0 ? 'M12.5 4 L6.5 10 L12.5 16' : 'M7.5 4 L13.5 10 L7.5 16'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// Werkzeuge je Raum (Reihenfolge = Knöpfe unter der Bühne)
const TOOLS = {
  kueche: ['essen', 'trinken', 'tapete'],
  bad: ['putzen', 'tapete'],
  schlaf: ['licht', 'kleider', 'tapete'],
  spiel: ['tapete'],
};

function Zuhause({ data, user, now, send, take, begin, showToast, room, setRoom, onShop }) {
  const t = now();
  const h = current(data.hai, t);
  const m = mood(h, t);
  const night = isNight(t);
  const nap = Boolean(h.schlaf);
  const away = Boolean(h.away);
  const lvl = level(h.xp).level;
  const stains = away ? [] : stainOrder(h, SPOTS).slice(0, stainCount(h));
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const firstRef = useRef(true);
  const [mode, setMode] = useState(null); // essen | trinken | putzen | kleider | tapete
  const [say, setSay] = useState(null);
  const [game, setGame] = useState(null); // laufendes Minispiel
  const sayTimer = useRef(null);
  const scrubbed = useRef(null);
  const tapRef = useRef(null);
  const swipeRef = useRef(null);
  const seen = useRef(Math.max(0, ...data.hai.log.map((e) => e.at)));
  const seenLevel = useRef(lvl);
  const name = h.name;

  const tell = useCallback((text, ms = 4000) => {
    setSay(text);
    clearTimeout(sayTimer.current);
    if (text) sayTimer.current = setTimeout(() => setSay(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(sayTimer.current), []);

  useEffect(() => {
    const stage = createStage(hostRef.current, {
      onScrubbed: () => scrubbed.current?.(),
      onTap: (what) => tapRef.current?.(what),
      onSwipe: (dir) => swipeRef.current?.(dir),
    });
    stageRef.current = stage;
    return () => stage.destroy();
  }, []);

  const stainKey = stains.join();
  const outfitKey = JSON.stringify(h.outfit);
  const tapete = h.tapete[room];
  useEffect(() => {
    stageRef.current.update(
      { room, tapete: { [room]: tapete }, place: h.place, mood: m.mood, stains, away, night, nap, outfit: h.outfit, level: lvl },
      { first: firstRef.current },
    );
    firstRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, tapete, h.place, m.mood, stainKey, away, night, nap, outfitKey, lvl]);

  // Neue Stufe: er wächst sichtbar
  useEffect(() => {
    if (lvl > seenLevel.current) {
      stageRef.current.levelUp();
      tell(
        <>
          {name} ist gewachsen. Jetzt Stufe <Num n={lvl} />.
        </>,
        5000,
      );
    }
    seenLevel.current = lvl;
  }, [lvl, name, tell]);

  // Was die andere Person gerade gemacht hat, kurz auf der Bühne zeigen
  useEffect(() => {
    const fresh = data.hai.log.filter((e) => e.at > seen.current);
    seen.current = Math.max(seen.current, ...data.hai.log.map((e) => e.at));
    const e = fresh.filter((x) => x.by && x.by !== user.id).pop();
    if (!e) return;
    if (mode === 'putzen' && e.t === 'putzen') {
      stageRef.current.stopCleaning();
      setMode(null);
    }
    if (['essen', 'trinken', 'putzen'].includes(e.t)) stageRef.current.remote(e.t, e.item);
    else if (e.t === 'kauf' || e.t === 'rekord') stageRef.current.cheer();
    tell(logText(e, user, data));
  }, [data, user, mode, tell]);

  const closeMode = () => {
    if (mode === 'putzen') stageRef.current.stopCleaning();
    setMode(null);
  };

  const goRoom = (id) => {
    if (id === room) return;
    closeMode();
    tell(null);
    setRoom(id);
  };
  const step = (dir) => {
    const i = ROOMS.findIndex((r) => r.id === room);
    goRoom(ROOMS[(i + dir + ROOMS.length) % ROOMS.length].id);
  };
  swipeRef.current = step;

  // Schläft er gerade? Dann nichts, wofür er wach sein muss.
  const sleeping = () => {
    if (away) return true;
    if (nap) {
      stageRef.current.refuse();
      tell(`${name} macht ein Nickerchen. Mach im Schlafzimmer das Licht an, um ihn zu wecken.`, 5000);
      return true;
    }
    return false;
  };

  const open = (kind) => {
    if (away && kind !== 'tapete' && kind !== 'kleider') return;
    if (mode === kind) return closeMode();
    if (mode === 'putzen') stageRef.current.stopCleaning();
    if (kind === 'tapete' || kind === 'kleider') {
      setMode(kind);
      return;
    }
    if (sleeping()) return setMode(null);
    if (kind === 'putzen') {
      if (h.need.sauber >= FULL) {
        setMode(null);
        stageRef.current.refuse();
        return tell(`${name} ist schon sauber.`);
      }
      setMode('putzen');
      tell(null);
      stageRef.current.startCleaning();
      return;
    }
    const treats = pantry(h).some((f) => f.kind === kind && f.fx);
    if (h.need[kind] >= FULL && !treats) {
      setMode(null);
      stageRef.current.refuse();
      return tell(kind === 'essen' ? `${name} ist satt.` : `${name} hat keinen Durst.`);
    }
    setMode(kind);
  };

  const light = async () => {
    if (away) return;
    closeMode();
    if (!nap && h.need.energie >= 95) {
      stageRef.current.refuse();
      return tell(`${name} ist hellwach und will nicht schlafen.`);
    }
    const end = begin();
    try {
      const res = await send({ t: 'licht', an: nap });
      take(res);
      tell(nap ? `${name} reibt sich die Augen.` : night ? 'Gute Nacht.' : `${name} macht ein Nickerchen.`);
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
    }
  };

  tapRef.current = (what) => {
    if (what === 'hai') return tell(['Hihi.', 'Das kitzelt.', `${name} kichert.`][Math.floor(Math.random() * 3)], 2000);
    if (what === 'licht') return light();
    if (what === 'spiele') return document.getElementById('hai-games')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    if (mode !== what) open(what);
  };

  const give = async (food, e) => {
    if (sleeping()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    setMode(null);
    tell(null);
    const end = begin();
    const req = send({ t: food.kind, item: food.id });
    try {
      const res = await stageRef.current[food.kind === 'essen' ? 'feed' : 'drink'](food.id, from, req);
      take(res);
      const rr = res.event?.r;
      tell(
        food.fx
          ? `${food.name}. Das macht ihm gute Laune.`
          : rr === 'mag'
            ? food.kind === 'essen'
              ? `${food.name} ist sein Lieblingsessen.`
              : `${food.name} ist sein Lieblingsgetränk.`
            : rr === 'nicht'
              ? `${food.name} mag ${name} nicht.`
              : food.kind === 'essen'
                ? 'Lecker.'
                : 'Das tat gut.',
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
    }
  };

  scrubbed.current = async () => {
    const end = begin();
    try {
      const res = await send({ t: 'putzen' });
      stageRef.current.stopCleaning();
      setMode(null);
      take(res);
      tell('Blitzsauber.');
      stageRef.current.cheer();
    } catch (err) {
      stageRef.current.stopCleaning();
      setMode(null);
      showToast(err.message);
    } finally {
      end();
    }
  };

  // Anziehen und Tapete wechseln: sofort, ohne Animation auf der Seite (die Bühne zieht es an)
  const change = async (msg, text) => {
    const end = begin();
    try {
      const res = await send(msg);
      take(res);
      if (res.event && text) tell(text);
      if (res.event && msg.t === 'anziehen' && msg.item) stageRef.current.cheer();
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
    }
  };

  const startGame = (id) => {
    if (sleeping()) return;
    if (h.need.energie < TIRED) {
      stageRef.current.refuse();
      return tell(`${name} ist zu müde zum Spielen. Bring ihn ins Bett oder gib ihm einen Energietrank.`, 5000);
    }
    closeMode();
    setGame(id);
  };

  const foods = mode === 'essen' || mode === 'trinken' ? pantry(h).filter((f) => f.kind === mode) : [];
  const allFoods = FOODS.filter((f) => f.kind === mode && !f.price).length;
  const plainFoods = foods.filter((f) => !f.fx).length;
  const recent = [...data.hai.log].reverse().slice(0, 6);
  const roomIdx = ROOMS.findIndex((r) => r.id === room);
  const z = h.zusammen;
  const diving = z && !z.done;
  const myDive = diving && schatzMay(z, user.id, t);

  const tool = (kind) => {
    const spec = {
      essen: ['Essen', foodSvg('apfel'), h.need.essen < 30],
      trinken: ['Trinken', foodSvg('wasser'), h.need.trinken < 30],
      putzen: ['Putzen', spongeSvg(), h.need.sauber < 30],
      licht: [nap ? 'Licht an' : 'Licht aus', iconSvg(nap ? LAMP_OFF : LAMP_ON), h.need.energie < 30 && !nap && !night],
      kleider: ['Anziehen', iconSvg(HANGER), false],
      tapete: ['Tapete', iconSvg(ROLL), false],
    }[kind];
    const [label, pic, needed] = spec;
    const off = away && kind !== 'tapete' && kind !== 'kleider';
    return (
      <button
        key={kind}
        className={`hai-tool ${mode === kind ? 'active' : ''} ${!away && needed ? 'needed' : ''}`}
        data-tool={kind}
        aria-expanded={kind === 'putzen' || kind === 'licht' ? undefined : mode === kind}
        disabled={off}
        onClick={() => (kind === 'licht' ? light() : open(kind))}
      >
        <Svg className="hai-tool-pic" html={pic} />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <>
      {diving && room !== 'spiel' && (
        <button className="hai-notice" id="hai-dive-notice" onClick={() => goRoom('spiel')}>
          <Svg className="hai-notice-pic" html={art(CHEST)} />
          <span>{myDive ? 'Ihr taucht nach Schätzen. Du bist dran.' : `Ihr taucht nach Schätzen. ${data.partner?.name ?? 'Die andere Person'} ist dran.`}</span>
          <span className="hai-notice-go">Ins Spielzimmer</span>
        </button>
      )}
      <div className="hai-roombar" id="hai-roombar">
        <button className="hai-room-arrow" aria-label="Raum davor" onClick={() => step(-1)}>
          <Svg html={chevron(-1)} />
        </button>
        <div className="hai-room-title">
          <span className="hai-room-name" key={room}>
            {roomName(room)}
          </span>
          <span className="hai-room-dots" aria-hidden="true">
            {ROOMS.map((r, i) => (
              <span key={r.id} className={i === roomIdx ? 'on' : ''} />
            ))}
          </span>
        </div>
        <button className="hai-room-arrow" aria-label="Nächster Raum" onClick={() => step(1)}>
          <Svg html={chevron(1)} />
        </button>
      </div>
      <div className={`hai-stage-wrap ${mode === 'putzen' ? 'putzen' : ''}`} ref={hostRef} />
      <p className="hai-status" id="hai-status" aria-live="polite">
        {say ?? `${statusText(h, t)}${away ? '' : ` Gerade ${placeAt(PLACE[h.place])}.`}`}
      </p>

      <div className="hai-meters">
        {METERS.map(([k, label]) => (
          <Meter key={k} label={label} value={h.need[k]} id={`hai-meter-${k}`} />
        ))}
      </div>

      {mode === 'putzen' ? (
        <div className="hai-clean-bar" id="hai-clean">
          <p>Schrubb die Flecken weg.</p>
          <div className="row">
            <button className="btn" id="hai-auto-scrub" onClick={() => stageRef.current.autoScrub()}>
              Schrubben lassen
            </button>
            <button className="link" onClick={closeMode}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : (
        <div className="hai-tools" data-room={room}>
          {TOOLS[room].map(tool)}
        </div>
      )}

      {foods.length > 0 && (
        <div className="hai-drawer" id="hai-drawer" key={mode}>
          <p className="hai-drawer-title">{mode === 'essen' ? `Was soll ${name} essen?` : `Was soll ${name} trinken?`}</p>
          <div className="hai-tiles">
            {foods.map((f, i) => (
              <button key={f.id} className={`hai-tile ${f.fx ? 'treat' : ''}`} data-item={f.id} style={{ animationDelay: `${i * 35}ms` }} onClick={(e) => give(f, e)}>
                <Svg className="hai-tile-pic" html={foodSvg(f.id)} />
                <span className="hai-tile-name">{f.name}</span>
                {f.fx && (
                  <span className="hai-tile-count num" aria-label={`Noch ${h.vorrat[f.id]}`}>
                    {h.vorrat[f.id]}
                  </span>
                )}
                {h.taste?.[mode] === f.id && (
                  <span className="hai-tile-tag">
                    <Svg className="hai-heart" html={`<svg viewBox="-7 -7 14 14">${heart(0, 0, 1)}</svg>`} />
                    Liebling
                  </span>
                )}
                {h.taste?.nicht === f.id && <span className="hai-tile-tag muted">Mag er nicht</span>}
              </button>
            ))}
          </div>
          {plainFoods < allFoods && <p className="muted hai-drawer-hint">Neues bringt {name} von Reisen mit, Leckereien gibt es im Laden.</p>}
        </div>
      )}

      {mode === 'kleider' && <Wardrobe h={h} onWear={(slot, item) => change({ t: 'anziehen', slot, item })} onShop={onShop} />}
      {mode === 'tapete' && (
        <Papers
          h={h}
          room={room}
          onPick={(item) => change({ t: 'tapete', room, item }, `Neue Tapete ${roomIn(room)}.`)}
          onShop={onShop}
        />
      )}

      {room === 'spiel' && (
        <Games data={data} user={user} h={h} t={t} send={send} take={take} begin={begin} showToast={showToast} onPlay={startGame} awake={!away && !nap} />
      )}

      <section className="hai-log">
        <h2 className="section-title">Tagebuch</h2>
        <ul className="rows" id="hai-log">
          {recent.map((e, i) => (
            <li key={`${e.at}-${i}`}>
              <span className="hai-log-text">{logText(e, user, data)}</span>
              <span className="hai-log-time">{when(e.at, t)}</span>
            </li>
          ))}
        </ul>
      </section>

      {game && (
        <Play
          id={game}
          h={h}
          user={user}
          data={data}
          send={send}
          take={take}
          begin={begin}
          showToast={showToast}
          onClose={() => setGame(null)}
        />
      )}
    </>
  );
}

// Kleiderschrank (Schlafzimmer): pro Stelle „nichts“ und alles, was ihr gekauft habt
function Wardrobe({ h, onWear, onShop }) {
  const owned = SHOP.filter((x) => SLOTS.includes(x.kind) && h.besitz.includes(x.id));
  const label = { kopf: 'Auf dem Kopf', augen: 'Auf den Augen', hals: 'Um den Hals' };
  return (
    <div className="hai-drawer" id="hai-wardrobe">
      <p className="hai-drawer-title">Was soll {h.name} anziehen?</p>
      {!owned.length && (
        <p className="muted hai-drawer-hint">
          Noch hängt nichts im Schrank.{' '}
          <button className="link" onClick={onShop}>
            Zum Laden
          </button>
        </p>
      )}
      {SLOTS.filter((slot) => owned.some((x) => x.kind === slot)).map((slot) => (
        <div key={slot} className="hai-wear-row">
          <p className="hai-wear-slot">{label[slot]}</p>
          <div className="hai-tiles">
            <button className={`hai-tile ${!h.outfit[slot] ? 'chosen' : ''}`} aria-pressed={!h.outfit[slot]} onClick={() => onWear(slot, null)}>
              <Svg className="hai-tile-pic hai-tile-wear" html={wearSvg(null, slot)} />
              <span className="hai-tile-name">Nichts</span>
            </button>
            {owned
              .filter((x) => x.kind === slot)
              .map((x, i) => (
                <button
                  key={x.id}
                  className={`hai-tile ${h.outfit[slot] === x.id ? 'chosen' : ''}`}
                  data-item={x.id}
                  aria-pressed={h.outfit[slot] === x.id}
                  style={{ animationDelay: `${(i + 1) * 35}ms` }}
                  onClick={() => onWear(slot, x.id)}
                >
                  <Svg className="hai-tile-pic hai-tile-wear" html={wearSvg(x.id, slot)} />
                  <span className="hai-tile-name">{x.name}</span>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Tapeten: die eigene des Raums und alle gekauften
function Papers({ h, room, onPick, onShop }) {
  const owned = SHOP.filter((x) => x.kind === 'tapete' && h.besitz.includes(x.id));
  const chosen = h.tapete[room] ?? null;
  return (
    <div className="hai-drawer" id="hai-papers">
      <p className="hai-drawer-title">Tapete {roomIn(room)}</p>
      <div className="hai-tiles">
        <button className={`hai-tile ${!chosen ? 'chosen' : ''}`} aria-pressed={!chosen} onClick={() => onPick(null)}>
          <Svg className="hai-tile-pic hai-tile-paper" html={wallpaperSvg(room)} />
          <span className="hai-tile-name">Wie immer</span>
        </button>
        {owned.map((x, i) => (
          <button
            key={x.id}
            className={`hai-tile ${chosen === x.id ? 'chosen' : ''}`}
            data-item={x.id}
            aria-pressed={chosen === x.id}
            style={{ animationDelay: `${(i + 1) * 35}ms` }}
            onClick={() => onPick(x.id)}
          >
            <Svg className="hai-tile-pic hai-tile-paper" html={wallpaperSvg(x.id)} />
            <span className="hai-tile-name">{x.name}</span>
          </button>
        ))}
      </div>
      {!owned.length && (
        <p className="muted hai-drawer-hint">
          Neue Tapeten gibt es im Laden.{' '}
          <button className="link" onClick={onShop}>
            Zum Laden
          </button>
        </p>
      )}
    </div>
  );
}

// --- Spielzimmer ---

const GAME_INFO = {
  futter: { text: 'Schnapp das Essen, lass den Krempel fallen.', pic: () => foodSvg('fischstaebchen') },
  blubber: { text: 'Hüpf von Qualle zu Qualle immer höher.', pic: () => art(JELLY, '', '0 -6 80 44') },
  memory: { text: 'Finde die acht Paare mit wenigen Zügen.', pic: () => art(CARD_BACK) },
  koralle: { text: 'Hör dir die Folge an und tipp sie nach.', pic: () => art(SEA.seestern) },
};

function Records({ rec, user, data }) {
  const mine = rec?.[user.id] ?? 0;
  const theirs = rec?.[data.partner?.id] ?? 0;
  if (!mine && !theirs) return <span className="hai-game-rec muted">Noch kein Rekord.</span>;
  const lead = mine >= theirs ? 'me' : 'other';
  return (
    <span className="hai-game-rec">
      <span>Rekord:</span>
      <span>
        <span className={lead === 'me' ? 'lead' : ''}>Du</span> <span className="num">{mine}</span>,
      </span>
      <span>
        <span className={lead === 'other' ? 'lead' : ''}>{data.partner?.name ?? 'die andere Person'}</span> <span className="num">{theirs}</span>
      </span>
    </span>
  );
}

function Games({ data, user, h, t, send, take, begin, showToast, onPlay, awake }) {
  const tired = h.need.energie < TIRED;
  return (
    <section className="hai-games" id="hai-games">
      <h2 className="section-title">Spielen</h2>
      <p className="muted hai-games-hint">
        Jede Runde macht {h.name} Spaß und bringt Münzen, kostet aber etwas Energie.{tired && awake ? ` Gerade ist er zu müde.` : ''}
      </p>
      <ul className="hai-game-list">
        {MINIGAMES.map((g, i) => (
          <li key={g.id} style={{ '--d': `${i * 60}ms` }}>
            <button className="hai-game" data-game={g.id} disabled={!awake} onClick={() => onPlay(g.id)}>
              <Svg className="hai-game-pic" html={GAME_INFO[g.id].pic()} />
              <span className="hai-game-text">
                <span className="hai-game-name">{g.name}</span>
                <span className="hai-game-desc">{GAME_INFO[g.id].text}</span>
                <Records rec={h.rekorde[g.id]} user={user} data={data} />
              </span>
              <span className="hai-game-go" aria-hidden="true">
                <Svg html={chevron(1)} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Schatz data={data} user={user} h={h} t={t} send={send} take={take} begin={begin} showToast={showToast} awake={awake} />
    </section>
  );
}

// Ein Minispiel im Vordergrund, danach das Ergebnis
function Play({ id, h, user, data, send, take, begin, showToast, onClose }) {
  const game = MINIGAME[id];
  const hostRef = useRef(null);
  const closeRef = useRef(null);
  const resultRef = useRef(null);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState(null); // { score, coins, capped, record, level } | { score, error }
  const [sending, setSending] = useState(false);
  const outfit = useRef(h.outfit);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Die Seite zeichnet laufend neu (neue Funktionen): das Spiel startet nur bei „Nochmal“ von vorn
  const api = useRef(null);
  api.current = { send, take, begin, showToast };

  useEffect(() => {
    const before = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const ctl = new AbortController();
    setResult(null);
    playGame(id, hostRef.current, {
      outfit: outfit.current,
      signal: ctl.signal,
      onEnd: async (score) => {
        if (ctl.signal.aborted) return;
        setSending(true);
        const { send, take, begin, showToast } = api.current;
        const end = begin();
        try {
          const res = await send({ t: 'minispiel', game: id, score });
          if (ctl.signal.aborted) return;
          take(res);
          setResult(res.event ?? { score, coins: 0 });
        } catch (err) {
          showToast(err.message);
          setResult({ score, error: true });
        } finally {
          end();
          setSending(false);
        }
      },
    });
    return () => ctl.abort();
  }, [id, run]);

  // Münzen fliegen zum Zähler, sobald das Ergebnis steht
  useEffect(() => {
    if (!result?.coins) return;
    const timer = setTimeout(() => flyCoins(resultRef.current?.querySelector('.hai-result-coins .hai-coin'), document.querySelector('#hai-coins .hai-coin'), Math.min(8, result.coins)), 500);
    resultRef.current?.querySelector('.btn.primary')?.focus({ preventScroll: true });
    return () => clearTimeout(timer);
  }, [result]);

  const tired = h.need.energie < TIRED;
  const rec = h.rekorde[id] ?? {};
  const best = Math.max(0, ...Object.values(rec));
  return createPortal(
    <div className="hai-play-layer" role="dialog" aria-modal="true" aria-label={game.name}>
      <div className="hai-play" id="hai-play" data-game={id}>
        <div className="hai-play-head">
          <span className="hai-play-title">{game.name}</span>
          <button className="link" ref={closeRef} onClick={onClose} id="hai-play-close">
            Beenden
          </button>
          <span className="hai-play-best muted">
            {best ? (
              <>
                Bester Wert bei euch: <span className="num">{best}</span>
              </>
            ) : (
              'Noch kein Rekord.'
            )}
          </span>
        </div>
        <div className="hai-play-stack">
          <div className="hai-play-host" ref={hostRef} key={run} />
          {(result || sending) && (
            <div className={`hai-result ${result ? 'shown' : ''}`} id="hai-result" ref={resultRef} aria-live="polite">
              {result && (
                <div className="hai-result-card">
                  <p className="hai-result-score">
                    <Count n={result.score} className="num" />
                    <span>Punkte</span>
                  </p>
                  {result.record && (
                    <p className="hai-result-record">
                      <Svg className="hai-result-star" html={starSvg()} />
                      {result.record === 'gesamt' ? 'Neuer Rekord.' : 'Dein bester Wert.'}
                    </p>
                  )}
                  {!result.error && (
                    <p className="hai-result-coins">
                      <Svg className="hai-coin" html={coinSvg()} />
                      {result.coins ? (
                        <span>
                          <Num n={result.coins} /> {result.coins === 1 ? 'Münze' : 'Münzen'}
                        </span>
                      ) : (
                        <span className="muted">{result.capped ? 'Für heute gibt es keine Münzen mehr aus Spielen.' : 'Diesmal keine Münzen.'}</span>
                      )}
                    </p>
                  )}
                  {result.coins > 0 && result.capped && <p className="muted hai-result-note">Mehr Münzen gibt es heute nicht aus Spielen.</p>}
                  {tired && <p className="muted hai-result-note">{h.name} ist jetzt zu müde für noch eine Runde.</p>}
                  <div className="row hai-result-actions">
                    <button className="btn primary" disabled={tired || Boolean(h.away) || Boolean(h.schlaf)} onClick={() => setRun((r) => r + 1)}>
                      Nochmal
                    </button>
                    <button className="btn" onClick={onClose}>
                      Zurück
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Schatztauchen zu zweit: abwechselnd graben, jede Zahl sagt, wie weit der nächste Schatz ist
function Schatz({ data, user, h, t, send, take, begin, showToast, awake }) {
  const z = h.zusammen;
  const [digging, setDigging] = useState(null);
  const seenDug = useRef(null);
  const boardRef = useRef(null);
  const n = SCHATZ.n;
  const partner = data.partner?.name ?? 'die andere Person';
  const record = h.rekorde.schatz?.team ?? 0;

  // Neue Löcher seit dem letzten Zeichnen (für den Auftakt der Animation)
  const dugKey = z ? z.dug.map((d) => d.i).join() : '';
  const fresh = useMemo(() => {
    const before = seenDug.current;
    const now = new Set(z?.dug.map((d) => d.i) ?? []);
    if (!before) return new Set();
    return new Set([...now].filter((i) => !before.has(i)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dugKey, z?.at]);
  useEffect(() => {
    seenDug.current = new Set(z?.dug.map((d) => d.i) ?? []);
  });

  const act = async (msg) => {
    const end = begin();
    try {
      take(await send(msg));
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
    }
  };

  const dig = async (i) => {
    if (digging != null) return;
    setDigging(i);
    const end = begin();
    try {
      const res = await send({ t: 'schatz', i });
      take(res);
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
      setDigging(null);
    }
  };

  if (!z)
    return (
      <div className="hai-schatz hai-schatz-intro" id="hai-schatz">
        <Svg className="hai-schatz-pic" html={art(CHEST)} />
        <div className="hai-schatz-text">
          <p className="hai-game-name">Schatztauchen zu zweit</p>
          <p className="hai-game-desc">
            Abwechselnd mit {partner} im Sand graben. Jede Zahl sagt, wie viele Schritte es bis zum nächsten Schatz sind. Findet alle drei, bevor die Luft ausgeht.
          </p>
          {record > 0 && (
            <p className="hai-game-rec">
              Euer Rekord: <span className="num">{record}</span> Punkte
            </p>
          )}
          <div>
            <button className="btn" id="hai-schatz-start" disabled={!awake || h.need.energie < TIRED} onClick={() => act({ t: 'schatz-start' })}>
              Abtauchen
            </button>
          </div>
        </div>
      </div>
    );

  const done = z.done;
  const may = !done && schatzMay(z, user.id, t);
  const mine = z.turn === user.id;
  const found = z.dug.filter((d) => d.v === -1).length;
  const dugAt = new Map(z.dug.map((d) => [d.i, d]));
  const chests = done ? new Set(z.chests ?? []) : new Set();
  const status = done
    ? null
    : mine
      ? 'Du bist dran. Tipp auf eine Stelle im Sand.'
      : may
        ? `${cap(partner)} braucht lange. Du darfst weitertauchen.`
        : `${cap(partner)} ist dran.`;
  return (
    <div className={`hai-schatz ${done ? 'done' : ''} ${done?.won ? 'won' : ''}`} id="hai-schatz">
      <div className="hai-schatz-head">
        <p className="hai-game-name">Schatztauchen</p>
        <span className="hai-schatz-found" aria-label={`${found} von drei Schätzen`}>
          {[0, 1, 2].map((k) => (
            <Svg key={k} className={`hai-schatz-chest ${k < found ? 'on' : ''}`} html={art(k < found ? CHEST_OPEN : CHEST)} />
          ))}
        </span>
      </div>
      <p className="hai-schatz-status" aria-live="polite">
        {done?.won ? (
          <>
            Alle drei Schätze gefunden: <Num n={done.score} /> Punkte, <Num n={done.coins} /> Münzen.
          </>
        ) : done ? (
          <>
            Die Luft ist aus. {cap(word(found))} von drei Schätzen, <Num n={done.coins} /> Münzen.
          </>
        ) : (
          status
        )}
        {done?.record && ' Neuer Rekord.'}
      </p>
      <div className="hai-schatz-air" aria-label={`Noch ${z.air} Luft`}>
        <span className="hai-schatz-air-label">Luft</span>
        <span className="hai-schatz-bubbles">
          {Array.from({ length: SCHATZ.air }, (_, k) => (
            <span key={k} className={k < z.air ? 'on' : ''} />
          ))}
        </span>
      </div>
      <div className="hai-schatz-board" ref={boardRef} style={{ '--n': n }}>
        {Array.from({ length: n * n }, (_, i) => {
          const d = dugAt.get(i);
          const isFresh = fresh.has(i);
          if (d)
            return (
              <span
                key={i}
                className={`hai-sz-cell dug ${d.v === -1 ? 'chest' : ''} ${isFresh ? 'enter' : ''} ${d.v === 1 ? 'near' : ''}`}
                data-i={i}
                data-by={d.by === user.id ? 'me' : 'other'}
                aria-label={d.v === -1 ? 'Schatz' : `${d.v} Schritte`}
              >
                {d.v === -1 ? <Svg className="hai-sz-chest" html={art(CHEST_OPEN)} /> : <span className="num">{d.v}</span>}
              </span>
            );
          if (chests.has(i))
            return (
              <span key={i} className="hai-sz-cell missed" data-i={i} aria-label="Nicht gefundener Schatz" style={{ '--d': `${[...chests].indexOf(i) * 140}ms` }}>
                <Svg className="hai-sz-chest" html={art(CHEST)} />
              </span>
            );
          return (
            <button
              key={i}
              className={`hai-sz-cell sand ${digging === i ? 'digging' : ''}`}
              data-i={i}
              aria-label={`Stelle ${Math.floor(i / n) + 1}, ${(i % n) + 1}`}
              disabled={!may || digging != null}
              onClick={() => dig(i)}
            />
          );
        })}
      </div>
      <div className="row hai-schatz-actions">
        {done ? (
          <>
            <button className="btn" disabled={!awake || h.need.energie < TIRED} onClick={() => act({ t: 'schatz-start' })}>
              Nochmal tauchen
            </button>
            <button className="link" onClick={() => act({ t: 'schatz-ende' })}>
              Fertig
            </button>
          </>
        ) : (
          <button
            className="link"
            onClick={() => {
              if (confirm('Schatztauchen abbrechen? Die Runde ist dann für euch beide vorbei.')) act({ t: 'schatz-ende' });
            }}
          >
            Auftauchen
          </button>
        )}
      </div>
    </div>
  );
}

// --- Laden ---

const FX_WORDS = { essen: 'Hunger', trinken: 'Durst', energie: 'Energie', spass: 'Laune' };
const fxText = (fx) => {
  const list = Object.keys(fx).map((k) => FX_WORDS[k]);
  return `Gut für ${list.length < 2 ? list[0] : `${list.slice(0, -1).join(', ')} und ${list[list.length - 1]}`}.`;
};

function Shop({ data, now, send, take, begin, showToast, room }) {
  const h = current(data.hai, now());
  const lvl = level(h.xp).level;
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState(null);
  const [tryOn, setTryOn] = useState(null); // { slot, id } zum Anprobieren
  const noteTimer = useRef(null);
  useEffect(() => () => clearTimeout(noteTimer.current), []);
  const say = (text) => {
    setNote(text);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 5000);
  };

  const buy = async (item, e) => {
    if (busy) return;
    const tile = e.currentTarget.closest('.hai-shop-tile');
    setBusy(item.id);
    const end = begin();
    try {
      const res = await send({ t: 'kaufen', item: item.id });
      flyCoins(document.querySelector('#hai-coins .hai-coin'), tile?.querySelector('.hai-shop-price'), 4);
      take(res);
      tile?.classList.remove('bought');
      void tile?.offsetWidth;
      tile?.classList.add('bought');
      if (SLOTS.includes(item.kind)) {
        take(await send({ t: 'anziehen', slot: item.kind, item: item.id }));
        say(`${item.name} gekauft. ${h.name} hat es gleich angezogen.`);
      } else if (item.kind === 'tapete') {
        take(await send({ t: 'tapete', room, item: item.id }));
        say(`Tapete ${item.name} gekauft. Sie hängt jetzt ${roomIn(room)}.`);
      } else say(`${item.name} gekauft. Es liegt in der Küche.`);
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
      setBusy(null);
    }
  };
  const wearNow = async (item) => {
    const end = begin();
    try {
      const on = h.outfit[item.kind] === item.id;
      take(await send({ t: 'anziehen', slot: item.kind, item: on ? null : item.id }));
    } catch (err) {
      showToast(err.message);
    } finally {
      end();
    }
  };

  const tile = (item, pic, extra, i) => {
    const locked = item.level > lvl;
    const owned = !item.fx && h.besitz.includes(item.id);
    const stock = item.fx ? (h.vorrat[item.id] ?? 0) : 0;
    const full = item.fx && stock >= 9;
    const poor = h.muenzen < item.price;
    const wearing = SLOTS.includes(item.kind) && h.outfit[item.kind] === item.id;
    const hover = SLOTS.includes(item.kind) ? { onPointerEnter: () => setTryOn(item), onFocus: () => setTryOn(item) } : {};
    return (
      <li key={item.id} className={`hai-shop-tile ${locked ? 'locked' : ''} ${owned ? 'owned' : ''}`} data-item={item.id} style={{ '--d': `${i * 30}ms` }} {...hover}>
        <Svg className="hai-shop-pic" html={pic} />
        <span className="hai-shop-name">{item.name}</span>
        <span className="hai-shop-extra">{extra}</span>
        <span className={`hai-shop-price ${poor && !owned && !locked ? 'poor' : ''}`}>
          {owned ? (
            <span className="muted">Gekauft</span>
          ) : (
            <>
              <Svg className="hai-coin" html={coinSvg()} />
              <span className="num">{item.price}</span>
            </>
          )}
        </span>
        {locked ? (
          <button className="btn hai-shop-btn" disabled>
            Ab Stufe {item.level}
          </button>
        ) : owned && SLOTS.includes(item.kind) ? (
          <button className="btn hai-shop-btn" onClick={() => wearNow(item)} aria-pressed={wearing}>
            {wearing ? 'Ausziehen' : 'Anziehen'}
          </button>
        ) : owned ? (
          <button className="btn hai-shop-btn" disabled>
            Im Schrank
          </button>
        ) : (
          <button className="btn hai-shop-btn" disabled={poor || full || busy != null} onClick={(e) => buy(item, e)}>
            {full ? 'Vorrat voll' : 'Kaufen'}
          </button>
        )}
      </li>
    );
  };

  const treats = FOODS.filter((f) => f.price);
  const clothes = SHOP.filter((x) => SLOTS.includes(x.kind));
  const papers = SHOP.filter((x) => x.kind === 'tapete');
  const preview = tryOn ? { ...h.outfit, [tryOn.kind]: tryOn.id } : h.outfit;
  return (
    <div className="hai-shop" id="hai-shop">
      <p className="hai-shop-note" aria-live="polite">
        {note ?? 'Münzen gibt es für Minispiele im Spielzimmer und für jede Partie, die ihr zusammen spielt.'}
      </p>

      <section className="hai-shop-section">
        <h2 className="section-title">Leckereien</h2>
        <ul className="hai-shop-grid">
          {treats.map((f, i) =>
            tile(
              f,
              foodSvg(f.id),
              <>
                {fxText(f.fx)}
                {h.vorrat[f.id] ? (
                  <>
                    {' '}
                    Im Vorrat: {h.vorrat[f.id] === 1 ? 'eins' : <Num n={h.vorrat[f.id]} />}.
                  </>
                ) : null}
              </>,
              i,
            ),
          )}
        </ul>
      </section>

      <section className="hai-shop-section">
        <h2 className="section-title">Kleidung</h2>
        <div className="hai-tryon" onPointerLeave={() => setTryOn(null)}>
          <Svg className="hai-tryon-pic" html={sharkSvg('froh', '', preview)} />
          <p className="muted">{tryOn ? `So sieht ${h.name} mit ${tryOn.name} aus.` : `Fahr über ein Stück oder wähle es aus, um es ${h.name} anzuprobieren.`}</p>
        </div>
        <ul className="hai-shop-grid" onPointerLeave={() => setTryOn(null)}>
          {clothes.map((x, i) => tile(x, wearSvg(x.id, x.kind), { kopf: 'Für den Kopf.', augen: 'Für die Augen.', hals: 'Für den Hals.' }[x.kind], i))}
        </ul>
      </section>

      <section className="hai-shop-section">
        <h2 className="section-title">Tapeten</h2>
        <ul className="hai-shop-grid">{papers.map((x, i) => tile(x, wallpaperSvg(x.id), `Kommt ${roomIn(room)} an die Wand.`, i))}</ul>
      </section>
    </div>
  );
}

// Umbenennen und Freilassen, ganz unten
function Manage({ data, send, take, showToast, onReleased }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(data.hai.name);
  const rename = async (e) => {
    e.preventDefault();
    try {
      take(await send({ t: 'name', name }));
      setRenaming(false);
    } catch (err) {
      showToast(err.message);
    }
  };
  const release = async () => {
    if (!confirm(`${data.hai.name} wirklich freilassen? Er ist dann für euch beide weg, mit allen Reisen, Münzen und Sachen.`)) return;
    try {
      await send({ t: 'freilassen' });
      onReleased();
    } catch (err) {
      showToast(err.message);
    }
  };
  return (
    <footer className="hai-manage">
      {renaming ? (
        <form className="add-form" onSubmit={rename}>
          <label htmlFor="hai-rename">Neuer Name</label>
          <div className="row">
            <input id="hai-rename" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} required autoComplete="off" />
            <button className="btn">Speichern</button>
          </div>
        </form>
      ) : (
        <p className="row">
          <button className="link" onClick={() => setRenaming(true)}>
            Umbenennen
          </button>
          <button className="link" id="hai-release" onClick={release}>
            Freilassen
          </button>
        </p>
      )}
    </footer>
  );
}

// --- Weltkarte ---

const arcPath = (a, b) => {
  const lift = Math.min(90, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3);
  const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift];
  return { d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, c };
};

function World({ data, now, send, take, begin, showToast, onHai }) {
  const h = current(data.hai, now());
  const tr = trips(h);
  const [sel, setSel] = useState(h.place);
  const [card, setCard] = useState(null);
  const [moving, setMoving] = useState(false);
  const scrollRef = useRef(null);
  const stateOf = (id) => (id === h.place ? 'hier' : h.visited.includes(id) ? 'besucht' : tr.free ? 'frei' : 'zu');
  const freeKey = tr.free > 0;
  const outfitKey = JSON.stringify(h.outfit);

  const mapHtml = useMemo(() => {
    const route = h.visited
      .slice(1)
      .map((id, i) => {
        const a = PLACE[h.visited[i]];
        const b = PLACE[id];
        return arcPath(project(a.lon, a.lat), project(b.lon, b.lat)).d;
      })
      .join(' ');
    const pins = PLACES.map((p) => {
      const [x, y] = project(p.lon, p.lat);
      const s = p.id === h.place ? 'hier' : h.visited.includes(p.id) ? 'besucht' : freeKey ? 'frei' : 'zu';
      const mark =
        s === 'zu'
          ? '<circle r="3.4" fill="#fff" stroke="#141414" stroke-width="1.1"/>'
          : s === 'frei'
            ? '<circle class="hai-pin-ring" r="9" fill="none" stroke="#d33a2c" stroke-width="1.6"/><circle r="4.2" fill="#fff" stroke="#d33a2c" stroke-width="2"/>'
            : '<rect x="-4.5" y="-4.5" width="9" height="9" fill="#d33a2c" stroke="#141414" stroke-width="1.3"/>';
      return `<g class="hai-pin${p.id === sel ? ' sel' : ''}" data-place="${p.id}" data-state="${s}" transform="translate(${x} ${y})">${p.id === sel ? '<circle r="13" fill="none" stroke="#141414" stroke-width="1.4" stroke-dasharray="3 3"/>' : ''}${mark}</g>`;
    }).join('');
    const [sx, sy] = project(PLACE[h.place].lon, PLACE[h.place].lat);
    return `<svg class="hai-map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Weltkarte mit den Orten, die ${data.hai.name} kennt">${worldMap()}
<path class="hai-route" d="${route}" fill="none" stroke="#d33a2c" stroke-width="1.6" stroke-dasharray="4 4" stroke-linecap="round"/>
<g class="hai-trail-layer"></g>${pins}
<g class="hai-map-shark" transform="translate(${sx} ${sy})"><g class="hai-map-move"><g transform="translate(-22 -30) scale(.3)">${shark({ eye: 'auf', mouth: 'froh', outfit: h.outfit })}</g></g></g></svg>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h.visited.join(), h.place, freeKey, sel, data.hai.name, outfitKey]);

  // Karte so scrollen, dass der Hai zu sehen ist
  useEffect(() => {
    const box = scrollRef.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const p = PLACE[h.place];
    const x = (project(p.lon, p.lat)[0] / MAP_W) * box.scrollWidth;
    box.scrollLeft = x - box.clientWidth / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (e) => {
    const svg = scrollRef.current.querySelector('svg');
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    let best = null;
    let dist = 30;
    for (const place of PLACES) {
      const [x, y] = project(place.lon, place.lat);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < dist) {
        dist = d;
        best = place.id;
      }
    }
    if (best) setSel(best);
  };

  const travel = async (id) => {
    if (moving) return;
    setMoving(true);
    const end = begin();
    const req = send({ t: 'reise', place: id });
    try {
      // Die Karte muss zu sehen sein, bevor er losschwimmt
      // (selbst gerechnet: ein weiches window.scrollTo bricht Chromium hier manchmal sofort ab)
      const from0 = scrollY;
      const target = Math.max(0, scrollY + scrollRef.current.getBoundingClientRect().top - 16);
      if (Math.abs(from0 - target) > 4) {
        if (reducedMotion()) window.scrollTo(0, target);
        else
          await new Promise((resolve) => {
            const t0 = performance.now();
            const step = () => {
              const k = Math.min(1, (performance.now() - t0) / 450);
              const e = 1 - (1 - k) ** 3;
              window.scrollTo(0, from0 + (target - from0) * e);
              if (k < 1) requestAnimationFrame(step);
              else resolve();
            };
            requestAnimationFrame(step);
          });
      }
      const svg = scrollRef.current.querySelector('svg');
      const from = PLACE[h.place];
      const to = PLACE[id];
      const a = project(from.lon, from.lat);
      const b = project(to.lon, to.lat);
      if (!reducedMotion()) {
        const { d, c } = arcPath(a, b);
        const layer = svg.querySelector('.hai-trail-layer');
        layer.innerHTML = `<path d="${d}" pathLength="1" fill="none" stroke="#141414" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/>`;
        const path = layer.firstChild;
        const mover = svg.querySelector('.hai-map-move');
        const n = 24;
        const frames = Array.from({ length: n + 1 }, (_, i) => {
          const t = i / n;
          const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0] - a[0];
          const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1] - a[1];
          const dx = 2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]);
          const s = 1 + Math.sin(t * Math.PI) * 0.35;
          return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${dx < 0 ? 1 : -1}, 1) scale(${s.toFixed(2)})` };
        });
        const duration = 1300;
        path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
        const box = scrollRef.current;
        const follow = box.scrollWidth > box.clientWidth;
        const startScroll = box.scrollLeft;
        const target = ((a[0] + b[0]) / 2 / MAP_W) * box.scrollWidth - box.clientWidth / 2;
        const t0 = performance.now();
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / 600);
          if (follow) box.scrollLeft = startScroll + (target - startScroll) * k;
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        await mover.animate(frames, { duration, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
      }
      const res = await req;
      take(res);
      setSel(id);
      setCard({ place: id, neu: Boolean(res.event?.neu) });
    } catch (err) {
      showToast(err.message);
      const layer = scrollRef.current?.querySelector('.hai-trail-layer');
      if (layer) layer.innerHTML = '';
      scrollRef.current?.querySelector('.hai-map-move')?.getAnimations().forEach((x) => x.cancel());
    } finally {
      end();
      setMoving(false);
    }
  };

  // Aus der Liste gewählt: den Ort oben zeigen, damit „Hinreisen“ zu sehen ist
  const choose = (id) => {
    setSel(id);
    requestAnimationFrame(() =>
      document.getElementById('hai-place')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }),
    );
  };

  const place = PLACE[sel];
  const s = stateOf(sel);
  const fraction = tr.left ? Math.min(1, (h.miles - tr.from) / (tr.to - tr.from)) : 1;

  return (
    <>
      <div className="hai-map-scroll" ref={scrollRef} onClick={pick} dangerouslySetInnerHTML={{ __html: mapHtml }} />

      <section className="hai-place" id="hai-place" key={sel}>
        <div className="hai-place-pic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 360 260">${scene(sel)}</svg>` }} />
        <div className="hai-place-text">
          <h2 className="section-title">{place.name}</h2>
          <p className="muted">
            {place.sight}.{' '}
            {s === 'hier'
              ? `${h.name} ist gerade hier.`
              : s === 'besucht'
                ? 'Hier war er schon.'
                : place.souvenir
                  ? `Von hier bringt er ${FOOD[place.souvenir].name} mit.`
                  : ''}
          </p>
          <div className="row">
            {(s === 'besucht' || s === 'frei') && (
              <button className="btn primary" id="hai-travel" disabled={moving || Boolean(h.away)} onClick={() => travel(sel)}>
                {s === 'frei' ? 'Hinreisen' : 'Wieder hinreisen'}
              </button>
            )}
            {(s === 'hier' || s === 'besucht') && (
              <button className="link" onClick={() => setCard({ place: sel, neu: false })}>
                Postkarte ansehen
              </button>
            )}
            {s === 'zu' && <span className="muted">Noch nicht entdeckt.</span>}
          </div>
          {h.away && s !== 'hier' && <p className="muted">Gerade ist er weggeschwommen.</p>}
        </div>
      </section>

      <div className="hai-miles" id="hai-miles">
        <p className="hai-miles-head">
          <span className="hai-miles-num num">{h.miles}</span>
          <span>Reisemeilen</span>
        </p>
        <span className="hai-miles-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${fraction})` }} />
        </span>
        <p>
          {!tr.left ? (
            'Ihr habt alle Orte entdeckt.'
          ) : tr.free ? (
            tr.free === 1 ? (
              'Eine Reise ist frei. Wähle ein neues Ziel auf der Karte.'
            ) : (
              <>
                <Num n={tr.free} /> Reisen sind frei. Wähle ein neues Ziel auf der Karte.
              </>
            )
          ) : (
            <>
              Noch <Num n={tr.missing} /> {tr.missing === 1 ? 'Meile' : 'Meilen'} bis zur nächsten Reise.
            </>
          )}
        </p>
        <p className="muted hai-miles-hint">
          Jede Partie mit {data.partner?.name ?? 'deinem Freund'} bringt {WORDS[GAME_MILES]} Meilen, Kümmern, wenn er es braucht, eine.
        </p>
      </div>

      <ul className="hai-places" id="hai-places">
        {PLACES.map((p) => {
          const ps = stateOf(p.id);
          return (
            <li key={p.id}>
              <button className={`hai-place-row ${sel === p.id ? 'sel' : ''}`} data-place={p.id} data-state={ps} onClick={() => choose(p.id)}>
                <span className="hai-place-mark" aria-hidden="true" />
                <span className="hai-place-name">{p.name}</span>
                <span className="hai-place-sub">
                  {ps === 'hier' ? 'Hier ist er gerade' : ps === 'besucht' ? 'Besucht' : ps === 'frei' ? 'Reise frei' : 'Noch nicht entdeckt'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {card && (
        <Postcard
          place={card.place}
          neu={card.neu}
          name={h.name}
          outfit={h.outfit}
          onClose={() => setCard(null)}
          onHai={() => {
            setCard(null);
            onHai();
            window.scrollTo(0, 0);
          }}
        />
      )}
    </>
  );
}

function Postcard({ place: id, neu, name, outfit, onClose, onHai }) {
  const place = PLACE[id];
  const ref = useRef(null);
  const closeRef = useRef(null);
  // Die Seite zeichnet laufend neu (Werte, Neuladen): Auftakt und Fokus nur beim Öffnen
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!reducedMotion()) {
      ref.current?.animate(
        [
          { transform: 'translateY(40px) rotate(-7deg) scale(.7)', opacity: 0 },
          { transform: 'translateY(0) rotate(-1.5deg) scale(1)', opacity: 1 },
        ],
        { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' },
      );
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
  const souvenir = neu && place.souvenir ? FOOD[place.souvenir] : null;
  const title = id === 'zuhause' ? 'Wieder zu Hause' : `Grüße aus ${place.name}`;
  return (
    <div className="hai-card-layer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hai-postcard" ref={ref} id="hai-postcard">
        <div
          className="hai-postcard-pic"
          aria-hidden="true"
          dangerouslySetInnerHTML={{
            __html: `<svg viewBox="0 0 360 260">${scene(id)}<g transform="translate(10 136) scale(.78)">${shark({ eye: 'froh', mouth: 'froh', outfit })}</g></svg>`,
          }}
        />
        <Svg
          className="hai-stamp"
          html={`<svg viewBox="0 0 60 70"><rect x="2" y="2" width="56" height="66" fill="#fff" stroke="#141414" stroke-width="1.6" stroke-dasharray="3 2.4"/><rect x="8" y="8" width="44" height="54" fill="#f3ede1" stroke="#141414" stroke-width="1.2"/><g transform="translate(9 24) scale(.27)">${shark({ eye: 'auf', mouth: 'froh' })}</g>${mapIconSvg().replace('<svg', '<svg x="30" y="40" width="18" height="18"')}</svg>`}
        />
        <div className="hai-postcard-text">
          <p className="hai-postcard-title">{title}</p>
          <p className="muted">{id === 'zuhause' ? `${name} kuschelt sich wieder ins Bett.` : `${name} war ${place.seen}.`}</p>
          {souvenir && (
            <p className="hai-souvenir">
              <Svg className="hai-souvenir-pic" html={foodSvg(souvenir.id)} />
              <span>
                Mitgebracht: <strong>{souvenir.name}</strong>
              </span>
            </p>
          )}
        </div>
        <div className="row hai-postcard-actions">
          <button className="btn primary" onClick={onHai}>
            Zu {name}
          </button>
          <button className="link" ref={closeRef} onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Startseite ---

/** Der eigene Hai auf der Startseite, oder der Weg zum Adoptieren. */
export function HaiCard({ hai, onOpen }) {
  return (
    <button className="hai-card" id="hai-card" onClick={onOpen}>
      <Svg className="hai-card-pic" html={sharkSvg(hai.mood === 'weg' ? 'traurig' : hai.mood, '', hai.outfit ?? {})} />
      <span className="hai-card-text">
        <span className="hai-card-name">{hai.name}</span>
        <span className="hai-card-with">
          Mit {hai.partner.name}
          {hai.level ? (
            <>
              , Stufe <span className="num">{hai.level}</span>
            </>
          ) : null}
        </span>
        <span className={`hai-card-status ${hai.mood === 'traurig' || hai.mood === 'weg' ? 'urgent' : ''}`}>{hai.status}</span>
      </span>
      <span className="hai-card-bars" aria-hidden="true">
        {['essen', 'trinken', 'sauber', 'energie', 'spass'].map((k) => (
          <span key={k} className={(hai.need[k] ?? 100) < 30 ? 'low' : ''}>
            <span style={{ transform: `scaleY(${Math.max(0.04, (hai.need[k] ?? 100) / 100)})` }} />
          </span>
        ))}
      </span>
    </button>
  );
}
