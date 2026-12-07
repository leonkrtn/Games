// Der Hai: ein Kuscheltier, um das sich zwei Freunde gemeinsam kümmern (Seite ?seite=hai).
// Er wohnt im Spielzimmer ihrer Freundschaft (rooms.data.hai), jedes Konto hat höchstens einen.
// Diese Datei läuft auf dem Server (lib/hai-server.js, lib/room.js) und im Browser (components/Hai.js):
// keine Imports, nur reine Funktionen auf dem gespeicherten Zustand.
//
// Werte (0 bis 100): essen, trinken, sauber, energie, spass (Laune). Sie sinken mit der Zeit, nachts (23 bis 7 Uhr
// in Berlin) kaum. Ist essen, trinken oder sauber drei Stunden leer, schwimmt er weg und kommt am nächsten Morgen um
// sieben wieder. Energie lädt im Schlaf: nachts von selbst, am Tag, wenn jemand im Schlafzimmer das Licht ausmacht
// (Nickerchen, endet, wenn er ausgeschlafen hat). Laune steigt mit Minispielen und Partien im Spielzimmer.
// Reisemeilen gibt es für jede beendete Partie im gemeinsamen Spielzimmer und fürs Kümmern;
// genug Meilen schalten eine Reise an einen neuen Ort frei, von dort bringt er ein neues Essen mit.
// Münzen (gemeinsam) gibt es für Minispiele und Partien, ausgeben kann man sie im Laden (Leckereien, Kleidung,
// Tapeten). Erfahrung bringt Stufen, die Neues im Laden freischalten; mit jeder Stufe wird er etwas größer.
// Version 1 (ohne Energie, Münzen …) stellt upgrade() beim ersten Weiterrechnen um.

export const H = 3600_000;
const DAY = 24 * H;
export const NEEDS = ['essen', 'trinken', 'sauber']; // leer: er schwimmt weg
export const VALUES = ['essen', 'trinken', 'sauber', 'energie', 'spass'];
const LASTS = { essen: 14, trinken: 12, sauber: 22, energie: 20, spass: 18 }; // Stunden (wach) von voll bis leer
const NIGHT_FACTOR = 0.1;
const NAP_FACTOR = 0.5; // beim Nickerchen am Tag sinkt der Rest halb so schnell
const SLEEP_HOURS = { night: 6, nap: 4 }; // so lange, bis die Energie im Schlaf von null auf voll ist
const AWAY_AFTER = 3 * H;
export const FULL = 92; // ab hier mag er nicht mehr essen bzw. trinken, putzen geht ab hier nicht
const CARE_BELOW = 75; // Kümmern bringt eine Meile, wenn der Wert vorher darunter lag
const CARE_MILES_PER_DAY = 8;
export const GAME_MILES = 3;
export const GAME_COINS = 10; // Partie im Spielzimmer
const GAME_XP = 8;
const CARE_XP = 2;
const START_COINS = 30;
const COINS_PER_DAY = 100; // höchstens so viele Münzen am Tag aus Minispielen allein
export const PLAY_ENERGY = 8; // ein Minispiel kostet so viel Energie
const PLAY_FUN = 20;
export const TIRED = 10; // darunter ist er zu müde zum Spielen
const VORRAT_MAX = 9;
const LOG_LENGTH = 24;
const NAME_MAX = 16;

// Essen und Trinken. Neue Einträge nur hinten anhängen (der Zustand speichert die ids).
// messy: so viel Sauberkeit kostet es (Soße, Schokobart).
export const FOODS = [
  { id: 'fischstaebchen', name: 'Fischstäbchen', kind: 'essen' },
  { id: 'apfel', name: 'Apfel', kind: 'essen' },
  { id: 'spaghetti', name: 'Spaghetti', kind: 'essen', messy: 18 },
  { id: 'wasser', name: 'Wasser', kind: 'trinken' },
  { id: 'milch', name: 'Milch', kind: 'trinken' },
  { id: 'apfelsaft', name: 'Apfelsaft', kind: 'trinken' },
  { id: 'croissant', name: 'Croissant', kind: 'essen' },
  { id: 'pizza', name: 'Pizza', kind: 'essen', messy: 10 },
  { id: 'datteln', name: 'Datteln', kind: 'essen' },
  { id: 'banane', name: 'Banane', kind: 'essen' },
  { id: 'lassi', name: 'Mango-Lassi', kind: 'trinken' },
  { id: 'tee', name: 'Jasmintee', kind: 'trinken' },
  { id: 'onigiri', name: 'Onigiri', kind: 'essen' },
  { id: 'melone', name: 'Wassermelone', kind: 'essen', messy: 6 },
  { id: 'ananas', name: 'Ananas', kind: 'essen' },
  { id: 'pancakes', name: 'Pancakes', kind: 'essen', messy: 8 },
  { id: 'taco', name: 'Taco', kind: 'essen', messy: 10 },
  { id: 'kokos', name: 'Kokoswasser', kind: 'trinken' },
  { id: 'kakao', name: 'Heiße Schokolade', kind: 'trinken', messy: 12 },
  // Leckereien aus dem Laden: kosten Münzen (price), liegen im Vorrat, fx = was sie bewirken
  { id: 'kuchen', name: 'Erdbeerkuchen', kind: 'essen', price: 25, level: 1, fx: { essen: 35, spass: 20 }, messy: 4 },
  { id: 'eis', name: 'Eis am Stiel', kind: 'essen', price: 15, level: 1, fx: { essen: 15, spass: 25 }, messy: 6 },
  { id: 'trank', name: 'Energietrank', kind: 'trinken', price: 30, level: 1, fx: { trinken: 15, energie: 60 } },
  { id: 'zuckerwatte', name: 'Zuckerwatte', kind: 'essen', price: 20, level: 2, fx: { essen: 10, spass: 35 } },
];
export const FOOD = Object.fromEntries(FOODS.map((f) => [f.id, f]));
const STARTERS = ['fischstaebchen', 'apfel', 'spaghetti', 'wasser', 'milch', 'apfelsaft'];

// Orte der Weltkarte (lon/lat für die Karte). Zuhause ist der Start. Neue Orte nur hinten anhängen.
// at: Präposition für Sätze („in Paris“, „auf Hawaii“), to: Ziel („nach Paris“), seen: „war am Eiffelturm“
export const PLACES = [
  { id: 'zuhause', name: 'Zuhause', sight: 'Das Bett', seen: 'im Bett', lon: 10, lat: 51, at: 'zu Hause', to: 'nach Hause' },
  { id: 'paris', name: 'Paris', sight: 'Eiffelturm', seen: 'am Eiffelturm', lon: 2.35, lat: 48.86, souvenir: 'croissant' },
  { id: 'rom', name: 'Rom', sight: 'Kolosseum', seen: 'im Kolosseum', lon: 12.5, lat: 41.9, souvenir: 'pizza' },
  { id: 'kairo', name: 'Kairo', sight: 'Pyramiden von Gizeh', seen: 'an den Pyramiden von Gizeh', lon: 31.2, lat: 30, souvenir: 'datteln' },
  { id: 'kenia', name: 'Kenia', sight: 'Savanne', seen: 'in der Savanne', lon: 35.5, lat: -2.3, souvenir: 'banane' },
  { id: 'agra', name: 'Agra', sight: 'Taj Mahal', seen: 'am Taj Mahal', lon: 78, lat: 27.2, souvenir: 'lassi' },
  { id: 'peking', name: 'Peking', sight: 'Chinesische Mauer', seen: 'auf der Chinesischen Mauer', lon: 116.4, lat: 40.4, souvenir: 'tee' },
  { id: 'tokio', name: 'Tokio', sight: 'Fuji', seen: 'am Fuji', lon: 139.7, lat: 35.7, souvenir: 'onigiri' },
  { id: 'sydney', name: 'Sydney', sight: 'Opernhaus', seen: 'vor dem Opernhaus', lon: 151.2, lat: -33.9, souvenir: 'melone' },
  { id: 'hawaii', name: 'Hawaii', sight: 'Vulkan', seen: 'am Vulkan', lon: -155.5, lat: 19.6, at: 'auf Hawaii', to: 'nach Hawaii', souvenir: 'ananas' },
  { id: 'newyork', name: 'New York', sight: 'Freiheitsstatue', seen: 'an der Freiheitsstatue', lon: -74, lat: 40.7, souvenir: 'pancakes' },
  { id: 'mexiko', name: 'Mexiko', sight: 'Chichén Itzá', seen: 'in Chichén Itzá', lon: -88.6, lat: 20.7, souvenir: 'taco' },
  { id: 'rio', name: 'Rio de Janeiro', sight: 'Zuckerhut', seen: 'am Zuckerhut', lon: -43.2, lat: -22.9, souvenir: 'kokos' },
  { id: 'groenland', name: 'Grönland', sight: 'Eisberge', seen: 'bei den Eisbergen', lon: -45, lat: 68, souvenir: 'kakao' },
];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const placeAt = (p) => p.at ?? `in ${p.name}`;
export const placeTo = (p) => p.to ?? `nach ${p.name}`;

// Räume zu Hause (Reihenfolge = Reihenfolge beim Wischen)
export const ROOMS = [
  { id: 'kueche', name: 'Küche' },
  { id: 'bad', name: 'Bad' },
  { id: 'schlaf', name: 'Schlafzimmer' },
  { id: 'spiel', name: 'Spielzimmer' },
];

// Laden: Kleidung (kopf, augen, hals) und Tapeten. Neue Einträge nur hinten anhängen.
export const SHOP = [
  { id: 'partyhut', kind: 'kopf', name: 'Partyhut', price: 30, level: 1 },
  { id: 'muetze', kind: 'kopf', name: 'Pudelmütze', price: 45, level: 1 },
  { id: 'sonnenbrille', kind: 'augen', name: 'Sonnenbrille', price: 50, level: 1 },
  { id: 'schal', kind: 'hals', name: 'Schal', price: 40, level: 1 },
  { id: 'blume', kind: 'kopf', name: 'Hibiskusblüte', price: 55, level: 2 },
  { id: 'brille', kind: 'augen', name: 'Runde Brille', price: 60, level: 2 },
  { id: 'fliege', kind: 'hals', name: 'Fliege', price: 60, level: 2 },
  { id: 'kapitaen', kind: 'kopf', name: 'Kapitänsmütze', price: 90, level: 3 },
  { id: 'taucherbrille', kind: 'augen', name: 'Taucherbrille', price: 100, level: 3 },
  { id: 'strohhut', kind: 'kopf', name: 'Strohhut', price: 110, level: 4 },
  { id: 'halstuch', kind: 'hals', name: 'Halstuch', price: 80, level: 4 },
  { id: 'kette', kind: 'hals', name: 'Muschelkette', price: 140, level: 5 },
  { id: 'krone', kind: 'kopf', name: 'Krone', price: 300, level: 7 },
  { id: 't-punkte', kind: 'tapete', name: 'Punkte', price: 60, level: 1 },
  { id: 't-wellen', kind: 'tapete', name: 'Wellen', price: 80, level: 2 },
  { id: 't-karo', kind: 'tapete', name: 'Karo', price: 80, level: 3 },
  { id: 't-fische', kind: 'tapete', name: 'Fische', price: 120, level: 4 },
  { id: 't-sterne', kind: 'tapete', name: 'Sterne', price: 120, level: 5 },
  { id: 't-blumen', kind: 'tapete', name: 'Blumen', price: 150, level: 6 },
];
export const ITEM = Object.fromEntries(SHOP.map((x) => [x.id, x]));
export const SLOTS = ['kopf', 'augen', 'hals'];

// Minispiele. max = höchste mögliche Punktzahl (alles darüber ist geschummelt), coins = Münzen für eine Runde.
export const MINIGAMES = [
  { id: 'futter', name: 'Futterregen', max: 2000, coins: (s) => Math.min(12, Math.floor(s / 5)) },
  { id: 'blubber', name: 'Blubberturm', max: 20000, coins: (s) => Math.min(12, Math.floor(s / 40)) },
  { id: 'memory', name: 'Muschelpaare', max: 200, coins: (s) => Math.min(12, Math.floor(s / 12)) },
  { id: 'koralle', name: 'Korallenkonzert', max: 99, coins: (s) => Math.min(12, s) },
];
export const MINIGAME = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

// Schatztauchen zu zweit: abwechselnd auf einem Meeresgrund graben, jede leere Stelle zeigt, wie weit der nächste
// Schatz ist (Schritte waagerecht und senkrecht). Alle drei finden, bevor die Luft ausgeht.
export const SCHATZ = { n: 6, chests: 3, air: 15, wait: 2 * 60_000 };

/** Erfahrung, ab der Stufe l beginnt, und die Stufe zur Erfahrung: { level, from, to }. */
export const xpFor = (l) => (25 * (l - 1) * l) / 2;
export function level(xp) {
  let l = 1;
  while (xpFor(l + 1) <= xp) l++;
  return { level: l, from: xpFor(l), to: xpFor(l + 1) };
}
/** So viel größer als am Anfang ist er auf dieser Stufe. */
export const growth = (l) => 1 + Math.min(l - 1, 10) * 0.025;

/** Meilen, die bis einschließlich der n-ten Reise nötig sind (6, 16, 30, 48 …). */
export const milesForTrip = (n) => 6 * n + 2 * n * (n - 1);

/** Reisen: wie viele schon gemacht, wie viele frei, wie viele Meilen bis zur nächsten. */
export function trips(h) {
  const taken = h.visited.length - 1;
  let earned = 0;
  while (milesForTrip(earned + 1) <= h.miles) earned++;
  const left = PLACES.length - h.visited.length;
  const free = Math.max(0, Math.min(left, earned - taken));
  const from = milesForTrip(earned);
  const to = milesForTrip(earned + 1);
  return { taken, free, left, from, to, missing: free || !left ? 0 : milesForTrip(taken + 1) - h.miles };
}

/** Was er gerade essen und trinken kann: das Grundangebot, die Mitbringsel besuchter Orte und der Vorrat. */
export function pantry(h) {
  const got = new Set([...STARTERS, ...h.visited.map((id) => PLACE[id]?.souvenir).filter(Boolean)]);
  return FOODS.filter((f) => (f.price ? (h.vorrat?.[f.id] ?? 0) > 0 : got.has(f.id)));
}

// --- Zeit: Tag und Nacht in Berlin ---

let fmt;
const offsets = new Map();
/** Abstand der Berliner Uhr zu UTC in ms zum Zeitpunkt t (Sommerzeit inklusive). */
function berlinOffset(t) {
  const key = Math.floor(t / H);
  let off = offsets.get(key);
  if (off !== undefined) return off;
  fmt ??= new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Berlin',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(key * H)).map((x) => [x.type, Number(x.value)]));
  off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - key * H;
  if (offsets.size > 500) offsets.clear();
  offsets.set(key, off);
  return off;
}
const localTime = (t) => t + berlinOffset(t);
const localHour = (t) => Math.floor((((localTime(t) % DAY) + DAY) % DAY) / H);

export const isNight = (t) => {
  const h = localHour(t);
  return h >= 23 || h < 7;
};

// Abschnitt ab t bis zum nächsten Wechsel zwischen Tag und Nacht
function segment(t) {
  const off = berlinOffset(t);
  const l = t + off;
  const start = l - (((l % DAY) + DAY) % DAY);
  const hour = (l - start) / H;
  if (hour < 7) return { end: start + 7 * H - off, factor: NIGHT_FACTOR };
  if (hour < 23) return { end: start + 23 * H - off, factor: 1 };
  return { end: start + 31 * H - off, factor: NIGHT_FACTOR };
}

/** Der nächste Morgen um sieben (Berlin) nach t. */
export function nextMorning(t) {
  const off = berlinOffset(t);
  const l = t + off;
  let m = l - (((l % DAY) + DAY) % DAY) + 7 * H;
  if (m <= l) m += DAY;
  return m - berlinOffset(m - off);
}
const dayKey = (t) => new Date(localTime(t)).toISOString().slice(0, 10);

// --- Zustand ---

const round = (v) => Math.round(v * 100) / 100;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Name aus einer Anfrage: ein bis sechzehn Zeichen. */
export function haiName(value) {
  const name = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) throw new Error('Bitte gib dem Hai einen Namen.');
  if ([...name].length > NAME_MAX) throw new Error('Der Name ist zu lang. Höchstens sechzehn Zeichen.');
  return name;
}

/** Ein neuer Hai, satt, getränkt und sauber, zu Hause. by = wer ihn adoptiert hat. */
export function createHai(name, by, now, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const plain = FOODS.filter((f) => !f.price);
  const essen = pick(plain.filter((f) => f.kind === 'essen')).id;
  const trinken = pick(plain.filter((f) => f.kind === 'trinken')).id;
  const nicht = pick(plain.filter((f) => f.id !== essen && f.id !== trinken && f.id !== 'wasser')).id;
  return {
    v: 2,
    name,
    by,
    since: now,
    at: now,
    need: { essen: 85, trinken: 85, sauber: 100, energie: 90, spass: 80 },
    empty: {},
    away: null,
    miles: 0,
    care: { day: dayKey(now), miles: 0 },
    visited: ['zuhause'],
    place: 'zuhause',
    taste: { essen, trinken, nicht }, // geheim, bis man es herausfindet (known)
    known: [],
    seed: Math.floor(random() * 1e9),
    ...extras(),
    log: [{ at: now, by, t: 'adopt' }],
  };
}

// Was Version 2 dazubringt
const extras = () => ({
  schlaf: null, // Nickerchen am Tag: { since, by }
  muenzen: START_COINS,
  xp: 0,
  besitz: [], // gekaufte Kleidung und Tapeten
  outfit: {}, // kopf, augen, hals → id
  tapete: {}, // Raum → id (ohne: die eigene Tapete des Raums)
  vorrat: {}, // Leckereien → Anzahl
  rekorde: {}, // Minispiel → { Konto-ID: Punkte }, schatz → { team: Punkte }
  spiele: { day: '', muenzen: 0 }, // Münzen aus Minispielen heute
  zusammen: null, // Schatztauchen
});

/** Stellt einen Hai aus Version 1 auf Version 2 um (verändert h). */
export function upgrade(h) {
  if (h.v >= 2) return h;
  h.need.energie ??= 80;
  h.need.spass ??= 70;
  for (const [k, v] of Object.entries(extras())) h[k] ??= v;
  h.v = 2;
  return h;
}

function log(h, entry) {
  h.log.push(entry);
  if (h.log.length > LOG_LENGTH) h.log.splice(0, h.log.length - LOG_LENGTH);
}

/** Schläft er gerade (nachts immer, am Tag beim Nickerchen)? */
export const asleep = (h, t) => !h.away && (isNight(t) || Boolean(h.schlaf));

// Änderung pro ms für jeden Wert in einem Abschnitt
function rates(h, night) {
  const factor = night ? NIGHT_FACTOR : h.schlaf ? NAP_FACTOR : 1;
  const out = {};
  for (const k of VALUES) out[k] = (-100 / (LASTS[k] * H)) * factor;
  if (night || h.schlaf) out.energie = h.need.energie >= 100 ? 0 : 100 / ((night ? SLEEP_HOURS.night : SLEEP_HOURS.nap) * H);
  return out;
}

/**
 * Rechnet den Zustand bis `now` weiter (verändert h): Werte sinken bzw. laden im Schlaf, er schwimmt weg oder kommt
 * zurück, wacht vom Nickerchen auf. In mehreren Schritten weitergerechnet ergibt dasselbe wie in einem.
 */
export function advance(h, now) {
  upgrade(h);
  let t = h.at;
  for (let guard = 0; t < now && guard < 4000; guard++) {
    if (h.away) {
      if (h.away.back > now) break;
      t = h.away.back;
      h.need = { essen: 55, trinken: 55, sauber: 45, energie: 80, spass: 50 }; // kommt hungrig und etwas zerzaust zurück
      h.empty = {};
      h.away = null;
      h.schlaf = null;
      log(h, { at: t, t: 'zurueck' });
      continue;
    }
    const { end, factor } = segment(t);
    const r = rates(h, factor < 1);
    let stop = Math.min(end, now);
    const leaveAt = Math.min(...NEEDS.map((k) => (h.empty[k] != null ? h.empty[k] + AWAY_AFTER : Infinity)));
    const hit = {};
    for (const k of VALUES) {
      const v = h.need[k];
      if (r[k] < 0 && v > 0) hit[k] = t + v / -r[k];
      else if (r[k] > 0 && v < 100) hit[k] = t + (100 - v) / r[k];
      else continue;
      stop = Math.min(stop, hit[k]);
    }
    stop = Math.max(t, Math.min(stop, leaveAt));
    for (const k of VALUES) {
      if (hit[k] == null) continue;
      if (hit[k] <= stop) {
        h.need[k] = r[k] < 0 ? 0 : 100;
        if (r[k] < 0 && NEEDS.includes(k)) h.empty[k] = Math.round(hit[k]);
        if (k === 'energie' && r[k] > 0 && h.schlaf) {
          h.schlaf = null; // ausgeschlafen, das Licht geht an
          log(h, { at: Math.round(hit[k]), t: 'wach' });
        }
      } else {
        h.need[k] = Math.min(100, Math.max(0, h.need[k] + r[k] * (stop - t)));
      }
    }
    t = stop;
    if (leaveAt <= t) {
      const since = Math.round(t);
      h.away = { since, back: nextMorning(since + 4 * H) };
      h.schlaf = null;
      log(h, { at: since, t: 'weg' });
    }
  }
  for (const k of VALUES) h.need[k] = round(h.need[k]);
  if (now > h.at) h.at = now;
  return h;
}

/** Kopie, weitergerechnet bis now (für Anzeigen; der gespeicherte Zustand bleibt). */
export const current = (h, now) => advance(structuredClone(h), now);

/** Flecken auf dem Hai: Positionen aus SPOTS (Zeichnung), je schmutziger, desto mehr. */
export function stainCount(h) {
  const s = h.need.sauber;
  return s >= FULL ? 0 : Math.min(7, Math.max(1, Math.ceil((100 - s) / 13)));
}
export function stainOrder(h, spots) {
  const random = seeded(h.seed);
  const order = spots.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Wie geht es ihm? Liste der Nöte (für Texte) und eine Stimmung für die Zeichnung. */
export function mood(h, now) {
  if (h.away) return { mood: 'weg', wants: [] };
  const wants = VALUES.filter((k) => h.need[k] < 30);
  const low = Math.min(h.need.essen, h.need.trinken, h.need.sauber, h.need.spass);
  return {
    mood: asleep(h, now) ? 'schlaf' : low < 15 ? 'traurig' : h.need.energie < 20 ? 'muede' : low < 45 ? 'mittel' : 'froh',
    wants,
  };
}

// Kümmern bringt eine Meile, wenn es nötig war, höchstens acht am Tag.
function careMile(h, before, now) {
  if (before >= CARE_BELOW) return 0;
  const day = dayKey(now);
  if (h.care.day !== day) h.care = { day, miles: 0 };
  if (h.care.miles >= CARE_MILES_PER_DAY) return 0;
  h.care.miles++;
  h.miles++;
  return 1;
}

// Erfahrung dazu; gibt die neue Stufe zurück, wenn eine erreicht wurde (sonst 0)
function addXp(h, n, now) {
  const before = level(h.xp).level;
  h.xp += n;
  const after = level(h.xp).level;
  if (after > before) log(h, { at: now, t: 'level', level: after });
  return after > before ? after : 0;
}
const raise = (h, k, n) => {
  h.need[k] = round(Math.min(100, Math.max(0, h.need[k] + n)));
  if (h.need[k] > 0) delete h.empty[k];
};

/** Eine Partie im gemeinsamen Spielzimmer ist zu Ende. */
export function creditGame(h, gameName, now) {
  advance(h, now);
  h.miles += GAME_MILES;
  h.muenzen += GAME_COINS;
  if (!h.away) raise(h, 'spass', 10);
  addXp(h, GAME_XP, now);
  log(h, { at: now, t: 'spiel', game: String(gameName ?? '').slice(0, 40) });
}

// Abstand (Schritte) von Feld i zum nächsten noch nicht gefundenen Schatz
function schatzDistance(z, i) {
  const n = SCHATZ.n;
  const open = z.chests.filter((c) => !z.dug.some((d) => d.i === c));
  return Math.min(...open.map((c) => Math.abs((c % n) - (i % n)) + Math.abs(Math.floor(c / n) - Math.floor(i / n))));
}
/** Darf `by` gerade graben? (dran, oder die andere Person hat zu lange gewartet) */
export function schatzMay(z, by, now) {
  if (!z || z.done || !z.players.includes(by)) return false;
  return z.turn === by || now - z.since >= SCHATZ.wait;
}

// Nicht während er weg ist oder ein Nickerchen macht
function awake(h) {
  if (h.away) throw new Error(`${h.name} ist weggeschwommen und kommt morgen früh wieder.`);
  if (h.schlaf) throw new Error(`${h.name} macht ein Nickerchen. Mach zuerst das Licht im Schlafzimmer an.`);
}

/**
 * Wendet eine Anfrage an (verändert h, vorher advance bis now). by = Konto-ID, players = beide Konto-IDs.
 * msg: { t: 'essen' | 'trinken', item } | { t: 'putzen' } | { t: 'reise', place } | { t: 'name', name }
 *   | { t: 'licht', an } | { t: 'kaufen', item } | { t: 'anziehen', slot, item } | { t: 'tapete', room, item }
 *   | { t: 'minispiel', game, score } | { t: 'schatz-start' } | { t: 'schatz', i } | { t: 'schatz-ende' }
 * Ungültig → throw new Error('Satz für den Spieler'). Rückgabe: Ereignis für Anzeige und Benachrichtigung,
 * oder null, wenn sich nichts ändert.
 */
export function applyHai(h, by, msg, now, players = []) {
  upgrade(h);
  const name = h.name;
  switch (msg.t) {
    case 'name': {
      const next = haiName(msg.name);
      if (next === h.name) return null;
      h.name = next;
      return { t: 'name' };
    }
    case 'anziehen': {
      if (!SLOTS.includes(msg.slot)) throw new Error('Das kann er nicht anziehen.');
      const item = msg.item == null ? null : ITEM[msg.item];
      if (item && (item.kind !== msg.slot || !h.besitz.includes(item.id))) throw new Error('Das hat er nicht.');
      if ((h.outfit[msg.slot] ?? null) === (item?.id ?? null)) return null;
      if (item) h.outfit[msg.slot] = item.id;
      else delete h.outfit[msg.slot];
      return { t: 'anziehen', slot: msg.slot, item: item?.id ?? null };
    }
    case 'tapete': {
      if (!ROOMS.some((r) => r.id === msg.room)) throw new Error('Diesen Raum gibt es nicht.');
      const item = msg.item == null ? null : ITEM[msg.item];
      if (item && (item.kind !== 'tapete' || !h.besitz.includes(item.id))) throw new Error('Diese Tapete habt ihr nicht.');
      if ((h.tapete[msg.room] ?? null) === (item?.id ?? null)) return null;
      if (item) h.tapete[msg.room] = item.id;
      else delete h.tapete[msg.room];
      return { t: 'tapete', room: msg.room, item: item?.id ?? null };
    }
    case 'kaufen': {
      const item = ITEM[msg.item] ?? (FOOD[msg.item]?.price ? FOOD[msg.item] : null);
      if (!item) throw new Error('Das gibt es im Laden nicht.');
      if (item.level > level(h.xp).level) throw new Error(`Das gibt es erst ab Stufe ${item.level}.`);
      if (item.fx ? (h.vorrat[item.id] ?? 0) >= VORRAT_MAX : h.besitz.includes(item.id))
        throw new Error(item.fx ? 'Davon ist genug im Vorrat.' : 'Das habt ihr schon.');
      if (h.muenzen < item.price) throw new Error(`Dafür fehlen noch ${item.price - h.muenzen} Münzen.`);
      h.muenzen -= item.price;
      if (item.fx) h.vorrat[item.id] = (h.vorrat[item.id] ?? 0) + 1;
      else h.besitz.push(item.id);
      log(h, { at: now, by, t: 'kauf', item: item.id });
      return { t: 'kaufen', item: item.id };
    }
    case 'schatz-ende': {
      if (!h.zusammen) return null;
      const stop = !h.zusammen.done;
      h.zusammen = null;
      return { t: 'schatz-ende', stop };
    }
  }

  if (h.away) throw new Error(`${name} ist weggeschwommen und kommt morgen früh wieder.`);

  switch (msg.t) {
    case 'licht': {
      if (msg.an) {
        if (!h.schlaf) return null;
        h.schlaf = null;
        log(h, { at: now, by, t: 'licht-an' });
        return { t: 'licht', an: true };
      }
      if (h.schlaf) return null;
      if (h.need.energie >= 95) throw new Error(`${name} ist hellwach und will nicht schlafen.`);
      h.schlaf = { since: now, by };
      log(h, { at: now, by, t: 'licht-aus' });
      return { t: 'licht', an: false };
    }
    case 'essen':
    case 'trinken': {
      awake(h);
      const food = FOOD[msg.item];
      if (!food || food.kind !== msg.t || !pantry(h).includes(food)) throw new Error('Das hat er gerade nicht da.');
      const k = food.kind;
      const before = h.need[k];
      let r = null;
      if (food.fx) {
        if (Object.keys(food.fx).every((x) => h.need[x] >= FULL)) throw new Error(`${name} mag gerade nichts mehr.`);
        for (const [x, n] of Object.entries(food.fx)) raise(h, x, n);
        h.vorrat[food.id]--;
        if (!h.vorrat[food.id]) delete h.vorrat[food.id];
      } else {
        if (h.need[k] >= FULL) throw new Error(k === 'essen' ? `${name} ist satt.` : `${name} hat keinen Durst.`);
        r = h.taste[k] === food.id ? 'mag' : h.taste.nicht === food.id ? 'nicht' : null;
        raise(h, k, r === 'mag' ? 60 : r === 'nicht' ? 15 : k === 'essen' ? 40 : 45);
        if (r && !h.known.includes(food.id)) h.known.push(food.id);
      }
      if (food.messy) {
        h.need.sauber = round(Math.max(0, h.need.sauber - food.messy));
        if (h.need.sauber === 0 && h.empty.sauber == null) h.empty.sauber = now;
      }
      const miles = careMile(h, before, now);
      const up = before < CARE_BELOW ? addXp(h, CARE_XP, now) : 0;
      log(h, { at: now, by, t: k, item: food.id, ...(r ? { r } : {}) });
      return { t: k, item: food.id, r, miles, level: up };
    }
    case 'putzen': {
      awake(h);
      if (h.need.sauber >= FULL) throw new Error(`${name} ist schon sauber.`);
      const before = h.need.sauber;
      h.need.sauber = 100;
      delete h.empty.sauber;
      h.seed = (h.seed + 7919) % 1e9; // beim nächsten Mal andere Flecken
      const miles = careMile(h, before, now);
      const up = before < CARE_BELOW ? addXp(h, CARE_XP, now) : 0;
      log(h, { at: now, by, t: 'putzen' });
      return { t: 'putzen', miles, level: up };
    }
    case 'reise': {
      const place = PLACE[msg.place];
      if (!place) throw new Error('Diesen Ort gibt es nicht.');
      if (place.id === h.place) return null;
      const isNew = !h.visited.includes(place.id);
      if (isNew) {
        const { free, missing } = trips(h);
        if (!free) throw new Error(`Für die nächste Reise fehlen noch ${missing} Meilen.`);
        h.visited.push(place.id);
      }
      h.place = place.id;
      log(h, { at: now, by, t: 'reise', place: place.id, ...(isNew ? { neu: true } : {}) });
      return { t: 'reise', place: place.id, neu: isNew };
    }
    case 'minispiel': {
      const game = MINIGAME[msg.game];
      if (!game) throw new Error('Dieses Spiel gibt es nicht.');
      awake(h);
      if (h.need.energie < TIRED) throw new Error(`${name} ist zu müde zum Spielen.`);
      const score = Math.max(0, Math.min(game.max, Math.floor(Number(msg.score) || 0)));
      const before = h.need.spass;
      h.need.energie = round(Math.max(0, h.need.energie - PLAY_ENERGY));
      raise(h, 'spass', PLAY_FUN);
      const day = dayKey(now);
      if (h.spiele.day !== day) h.spiele = { day, muenzen: 0 };
      const earned = game.coins(score);
      const coins = Math.max(0, Math.min(earned, COINS_PER_DAY - h.spiele.muenzen));
      h.spiele.muenzen += coins;
      h.muenzen += coins;
      const miles = careMile(h, before, now);
      const up = addXp(h, 3 + Math.floor(earned / 3), now);
      const rec = (h.rekorde[game.id] ??= {});
      const best = Math.max(0, ...Object.values(rec));
      let record = null;
      if (score > (rec[by] ?? 0)) {
        rec[by] = score;
        record = score > best ? 'gesamt' : 'eigener';
        if (record === 'gesamt') log(h, { at: now, by, t: 'rekord', game: game.id, score });
      }
      return { t: 'minispiel', game: game.id, score, coins, capped: coins < earned, record, miles, level: up };
    }
    case 'schatz-start': {
      awake(h);
      if (h.zusammen && !h.zusammen.done) throw new Error('Ihr taucht schon.');
      if (h.need.energie < TIRED) throw new Error(`${name} ist zu müde zum Tauchen.`);
      const other = players.find((p) => p !== by);
      if (!other) throw new Error('Dafür braucht ihr zwei.');
      const cells = Array.from({ length: SCHATZ.n ** 2 }, (_, i) => i);
      const chests = [];
      while (chests.length < SCHATZ.chests) chests.push(...cells.splice(Math.floor(Math.random() * cells.length), 1));
      h.need.energie = round(Math.max(0, h.need.energie - PLAY_ENERGY));
      h.zusammen = { spiel: 'schatz', at: now, since: now, by, players: [by, other], turn: by, chests, dug: [], air: SCHATZ.air, done: null };
      return { t: 'schatz-start' };
    }
    case 'schatz': {
      const z = h.zusammen;
      const i = Math.floor(Number(msg.i));
      if (z?.dug.some((d) => d.i === i)) return null; // schon gegraben (doppelt geschickt)
      if (!z || z.done) throw new Error('Gerade taucht ihr nicht.');
      awake(h);
      if (!(i >= 0 && i < SCHATZ.n ** 2)) throw new Error('Diese Stelle gibt es nicht.');
      if (!schatzMay(z, by, now)) throw new Error('Du bist gerade nicht dran.');
      const found = z.chests.includes(i);
      const dig = { i, by, v: -1 };
      z.dug.push(dig);
      if (!found) dig.v = schatzDistance(z, i);
      z.air--;
      z.turn = z.players.find((p) => p !== by);
      z.since = now;
      const count = z.dug.filter((d) => d.v === -1).length;
      if (count < SCHATZ.chests && z.air > 0) return { t: 'schatz', i, found };
      const won = count === SCHATZ.chests;
      const score = count * 10 + (won ? z.air * 3 : 0);
      const coins = count * 8 + (won ? z.air * 2 : 0);
      z.done = { won, score, coins, record: false };
      h.muenzen += coins;
      raise(h, 'spass', won ? 35 : 15);
      const rec = (h.rekorde.schatz ??= {});
      if (score > (rec.team ?? 0)) {
        rec.team = score;
        z.done.record = true;
      }
      const up = addXp(h, 6 + count * 2, now);
      log(h, { at: now, t: 'schatz', found: count, won, score });
      return { t: 'schatz', i, found, done: z.done, level: up };
    }
    default:
      throw new Error('Unbekannte Anfrage.');
  }
}

/** Was die Browser sehen: alles außer dem, was er mag, solange es niemand herausgefunden hat. */
export function publicHai(h) {
  const { taste, ...rest } = h;
  const z = h.zusammen;
  return {
    ...rest,
    taste: Object.fromEntries(Object.entries(taste).filter(([, id]) => h.known.includes(id))),
    // Die Schätze erst am Ende (gefundene stehen ohnehin in dug)
    zusammen: z && !z.done ? { ...z, chests: null } : z,
  };
}

const and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} und ${list[list.length - 1]}`);

/** Kurzer Satz, wie es ihm geht (für Startseite und Bühne). */
export function statusText(h, now) {
  const { mood: m, wants } = mood(h, now);
  if (m === 'weg') return `Ist weggeschwommen. Kommt morgen früh wieder.`;
  const hat = wants.filter((k) => k === 'essen' || k === 'trinken').map((k) => (k === 'essen' ? 'Hunger' : 'Durst'));
  const words = { energie: 'müde', sauber: 'schmutzig', spass: 'gelangweilt' };
  const ist = ['energie', 'sauber', 'spass'].filter((k) => wants.includes(k)).map((k) => words[k]);
  const parts = [];
  if (hat.length) parts.push(`hat ${and(hat)}`);
  if (ist.length) parts.push(`ist ${and(ist)}`);
  const text = parts.length ? `${parts.join(', ').replace(/^./, (c) => c.toUpperCase())}.` : '';
  if (m === 'schlaf') {
    const sleep = h.schlaf ? 'Macht ein Nickerchen.' : 'Schläft.';
    return text ? `${sleep} ${text}` : sleep;
  }
  return text || (m === 'froh' ? 'Geht es gut.' : 'Geht es ganz gut.');
}
