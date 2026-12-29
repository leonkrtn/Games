// Gewinnbaum: mehrere Spiele hintereinander mit einem Gesamtsieger. Regeln ohne Datenbank und ohne Anzeige,
// läuft auf dem Server (lib/room.js) und im Browser (components/Gewinnbaum.js).
//
// Das erste Spiel gibt einen Punkt, das zweite zwei, das dritte drei. Welches Spiel drankommt, wird vor jeder
// Runde aus der Auswahl gelost. Alle Sieger eines Spiels bekommen seine Punkte (Teams, geteilter Sieg), ohne
// Sieger verfallen sie. Kann niemand mehr aufholen, ist Schluss. Steht es nach dem letzten Spiel unentschieden,
// folgt ein Entscheidungsspiel: Es zählt nur für die, die vorn liegen, und wiederholt sich, bis einer vorn ist.
// Die Punkte sind vom Punktestand des Spielzimmers getrennt, im Verlauf steht am Ende eine Zeile.
//
// Zustand (rooms.data.baum): { anzahl, spiele: [ids], raus: [ids], runden: [{ id, name, punkte, stechen, winners }],
//   naechstes: id, gezogen: ms, ergebnis: { winners, text } | null }

import { cap, list, zahl } from './bausteine.js';

export const ANZAHLEN = [3, 5, 7];

/** Nummer des nächsten bzw. laufenden Spiels, ab null */
export const rundeNr = (b) => b.runden.length;
/** Läuft gerade ein Entscheidungsspiel (oder kommt als nächstes eins)? */
export const imStechen = (b) => !b.ergebnis && rundeNr(b) >= b.anzahl;
/** So viele Punkte gibt das nächste Spiel */
export const wert = (b) => (imStechen(b) ? 1 : rundeNr(b) + 1);

/** Punkte pro Person: { [id]: n } */
export function stand(b, players) {
  const punkte = Object.fromEntries(players.map((p) => [p.id, 0]));
  for (const r of b.runden) for (const id of r.winners) if (id in punkte) punkte[id] += r.punkte;
  return punkte;
}

/** Wer vorn liegt (mehrere bei Gleichstand) */
export function vorn(b, players) {
  const s = stand(b, players);
  const top = Math.max(...players.map((p) => s[p.id]));
  return players.filter((p) => s[p.id] === top).map((p) => p.id);
}

/** Neuer Gewinnbaum. spiele = ids aus der Auswahl (schon geprüft), das erste Spiel ist gleich gezogen. */
export function neuerBaum(spiele, anzahl, now, random = Math.random) {
  const b = { anzahl, spiele: [...new Set(spiele)], raus: [], runden: [], naechstes: null, gezogen: 0, ergebnis: null };
  ziehen(b, now, random);
  return b;
}

/** Lost das nächste Spiel: erst, was noch nicht dran war, sonst alles außer dem letzten. */
export function ziehen(b, now, random = Math.random) {
  const war = new Set(b.runden.map((r) => r.id));
  const erlaubt = b.spiele.filter((id) => !b.raus.includes(id));
  const letztes = b.runden.at(-1)?.id;
  const stufen = [erlaubt.filter((id) => !war.has(id)), erlaubt.filter((id) => id !== letztes), b.spiele.filter((id) => id !== b.naechstes), b.spiele];
  const topf = stufen.find((l) => l.length);
  b.naechstes = topf[Math.floor(random() * topf.length)];
  b.gezogen = now;
  return b.naechstes;
}

/** Das gezogene Spiel passt gerade nicht: ein anderes für dieselbe Runde. Es kommt in diesem Baum nicht wieder. */
export function andersZiehen(b, now, random = Math.random) {
  if (b.spiele.length < 2) return b.naechstes;
  // Sind alle anderen auch schon weggelegt, beginnt das Weglegen von vorn
  if (b.spiele.every((id) => id === b.naechstes || b.raus.includes(id))) b.raus = [];
  b.raus.push(b.naechstes);
  return ziehen(b, now, random);
}

/** Ein Spiel ist zu Ende: Punkte eintragen, bei Entscheidung das Gesamtergebnis setzen. */
export function eintragen(b, { id, name, winners }, players) {
  const stechen = imStechen(b);
  const spitze = stechen ? vorn(b, players) : null;
  const kennt = winners.filter((w) => players.some((p) => p.id === w));
  b.runden.push({ id, name, punkte: wert(b), stechen, winners: stechen ? kennt.filter((w) => spitze.includes(w)) : kennt });

  const s = stand(b, players);
  const werte = players.map((p) => s[p.id]).sort((x, y) => y - x);
  let offen = 0;
  for (let k = b.runden.length + 1; k <= b.anzahl; k++) offen += k;
  if (werte[0] - (werte[1] ?? 0) > offen) b.ergebnis = ergebnis(b, players);
  return b.ergebnis;
}

function ergebnis(b, players) {
  const s = stand(b, players);
  const [sieger] = vorn(b, players);
  const name = players.find((p) => p.id === sieger).name;
  const punkte = s[sieger] === 1 ? 'einem Punkt' : `${zahl(s[sieger])} Punkten`;
  const text =
    players.length === 2
      ? `${name} gewinnt den Gewinnbaum ${zahl(s[sieger])} zu ${zahl(s[players.find((p) => p.id !== sieger).id])}.`
      : `${name} gewinnt den Gewinnbaum mit ${punkte}.`;
  return { winners: [sieger], text };
}

/** Kurzer Satz, um wie viel es gerade geht */
export function einsatz(b) {
  if (imStechen(b)) return 'Entscheidungsspiel';
  const w = wert(b);
  return w === 1 ? 'Ein Punkt' : `${cap(zahl(w))} Punkte`;
}

/** Wer im Entscheidungsspiel um den Sieg spielt, als Satz */
export function stechenText(b, players) {
  const ids = vorn(b, players);
  const namen = players.filter((p) => ids.includes(p.id)).map((p) => p.name);
  if (ids.length === players.length) return players.length === 2 ? 'Gleichstand. Wer dieses Spiel gewinnt, gewinnt alles.' : 'Alle gleichauf. Wer dieses Spiel gewinnt, gewinnt alles.';
  return `${list(namen)} liegen gleichauf. Es zählt, wer von ihnen gewinnt.`;
}
