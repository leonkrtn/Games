// Alle Spiele aus games/ – wird auf dem Server und im Browser benutzt.
import modules from './games.generated.js';

export const games = new Map();

for (const [id, mod] of Object.entries(modules)) {
  const missing = ['setup', 'action', 'render'].filter((fn) => typeof mod[fn] !== 'function');
  if (!mod.meta?.name) missing.push('meta.name');
  if (missing.length) {
    console.error(`Spiel "${id}" wird übersprungen, es fehlt: ${missing.join(', ')}`);
    continue;
  }
  const [min = 1, max = 99] = mod.meta.players ?? [];
  games.set(id, {
    id,
    mod,
    meta: {
      name: mod.meta.name,
      description: mod.meta.description ?? '',
      players: [min, max],
      zahlen: Array.isArray(mod.meta.zahlen) ? mod.meta.zahlen : null, // nur mit diesen Spielerzahlen (Sperrwort: vier oder sechs)
      zusammen: Boolean(mod.meta.zusammen), // alle gewinnen oder verlieren gemeinsam: nichts für den Gewinnbaum
      options: cleanOptions(id, mod.meta.options),
    },
  });
}

export const gameList = [...games.values()].map(({ id, meta }) => ({ id, ...meta }));

const WORT = ['null', 'einen', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];
/** Warum ein Spiel mit n Spielern nicht geht, als kurzer Text (null = es geht). meta = { players, zahlen } */
export function sperre({ players: [min, max], zahlen }, n) {
  if (zahlen && !zahlen.includes(n)) return `Nur zu ${zahlen.map((z) => ({ 2: 'zweit', 3: 'dritt', 4: 'viert', 5: 'fünft', 6: 'sechst' })[z]).join(' oder ')}`;
  if (n < min) return `Braucht ${WORT[min] ?? min} Spieler`;
  if (n > max) return `Höchstens ${WORT[max] ?? max} Spieler`;
  return null;
}

// Spieloptionen (meta.options): werden in der Lobby vor dem Start gewählt.
// [{ id, label, choices: [{ value, label }], ab }], die erste Wahl ist die Vorgabe. ab: 3 = erst ab drei Spielern zeigen.
function cleanOptions(gameId, options) {
  if (!Array.isArray(options)) return [];
  return options.flatMap((o) => {
    const choices = Array.isArray(o?.choices)
      ? o.choices
          .filter((c) => ['string', 'number', 'boolean'].includes(typeof c?.value))
          .map((c) => ({ value: c.value, label: String(c.label ?? c.value) }))
      : [];
    if (typeof o?.id !== 'string' || !o.id || !choices.length) {
      console.error(`Spiel "${gameId}": Option ohne id oder ohne choices wird übersprungen.`);
      return [];
    }
    return [{ id: o.id, label: String(o.label ?? o.id), choices, ab: Number(o.ab) || 0 }];
  });
}

/** Welche Optionen man zu n Spielern wählen kann */
export const optionenFuer = (options, n) => options.filter((o) => n >= (o.ab ?? 0));

/** Gewählte Optionen prüfen: Unbekanntes fällt auf die Vorgabe zurück. */
export function resolveOptions(options, wanted) {
  return Object.fromEntries(
    options.map((o) => {
      const value = wanted?.[o.id];
      return [o.id, o.choices.some((c) => c.value === value) ? value : o.choices[0].value];
    }),
  );
}
