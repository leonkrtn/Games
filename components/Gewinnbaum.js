'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ANZAHLEN, einsatz, imStechen, rundeNr, stand, stechenText } from '@/lib/gewinnbaum';
import { cap, list, zahl } from '@/lib/bausteine';
import { playerColor } from '@/lib/colors';
import { baumSvg, besteFassung, plakat, plakatSvg, platz, reihen } from './plakate';
import { Fit, Pfeil, Plakat, PlakatBild, farben, plakatBreite, ruhig, useBreite, useOffen } from './Plakatwand';
import './gewinnbaum.css';

/*
  Gewinnbaum: mehrere Spiele, ein Gesamtsieger (Regeln: lib/gewinnbaum.js).
  BaumBanner   die Kachel über der Plakatwand
  BaumAuswahl  das geöffnete Plakat: wie viele Spiele, und welche ins Los kommen
  BaumAnsicht  zwischen den Spielen: links der Baum, rechts wird das nächste Spiel gelost (ein Plakat nach dem
               anderen wird auf die Wand geklebt, das letzte bleibt hängen), am Ende der Gesamtsieger
  BaumLeiste   im Menü: Wie weit sind wir, wer hat was gewonnen
  Den Bildschirm der Gruppe zeichnet BaumAnsicht mit tv.
*/

export const baumMoeglich = (games) => games.filter((g) => !g.sperre && !g.zusammen);

function BaumBild({ farbe, letzte, wort }) {
  const html = useMemo(() => ({ __html: baumSvg(farbe, letzte, wort) }), [farbe, letzte, wort]);
  return <span className="baum-bild" dangerouslySetInnerHTML={html} />;
}

export function BaumBanner({ onOpen, disabled }) {
  return (
    <button className="baum-banner" id="baum-oeffnen" aria-haspopup="dialog" disabled={disabled} onClick={(e) => onOpen(e.currentTarget)}>
      <span className="baum-banner-text">
        <Fit max="var(--gross)">Gewinnbaum</Fit>
        <span>Mehrere Spiele, ein Sieg.</span>
      </span>
      <BaumBild farbe="#fff" letzte="#dc1f0f" />
      <Pfeil />
    </button>
  );
}

/** Auswahl vor dem Start. games: alle Spiele mit `sperre`, last = snap.lastBaum */
export function BaumAuswahl({ games, last, from, onClose, onStart }) {
  const box = useRef(null);
  const zurueck = useOffen({ box, from, onClose });
  const moeglich = useMemo(() => baumMoeglich(games).sort((a, b) => platz(a.id) - platz(b.id)), [games]);
  const [anzahl, setAnzahl] = useState(() => (ANZAHLEN.includes(last?.anzahl) ? last.anzahl : ANZAHLEN[0]));
  const [ohne, setOhne] = useState(() => new Set(last?.ohne ?? []));
  const [busy, setBusy] = useState(false);
  const dabei = moeglich.filter((g) => !ohne.has(g.id));
  const fehlen = anzahl - dabei.length;
  const [ref, breite] = useBreite(360);
  const rows = useMemo(() => {
    if (breite < 600) return reihen(moeglich, breite, 88, true);
    // Am PC füllen die Plakate die Fläche neben den Einstellungen, so groß es ohne Scrollen geht
    const hoch = (rows) => rows.reduce((n, row) => n + breite / row.reduce((a, g) => a + plakat(g.id, g.name).ratio, 0), 0);
    for (let ziel = 340; ziel > 100; ziel -= 6) {
      const rows = reihen(moeglich, breite, ziel, true);
      if (hoch(rows) <= innerHeight - 100) return rows;
    }
    return reihen(moeglich, breite, 100, true);
  }, [moeglich, breite]);

  const umschalten = (id) =>
    setOhne((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });
  const submit = async (e) => {
    e.preventDefault();
    if (busy || fehlen > 0) return;
    setBusy(true);
    if (!(await onStart({ anzahl, spiele: dabei.map((g) => g.id) }))) setBusy(false);
  };

  return createPortal(
    <form className="offen baum-offen" ref={box} role="dialog" aria-modal="true" aria-label="Gewinnbaum" tabIndex={-1} onSubmit={submit}
      style={{ '--grund': '#dc1f0f', '--oben': '#fff', '--fuss': '#dc1f0f', '--ton': '#fff', '--start': '#0c0c0c', '--start-ton': '#fff' }}>
      <div className="offen-bild">
        <button type="button" className="offen-zu" onClick={zurueck}>
          <Pfeil />
          Zurück
        </button>
        <div className="offen-art">
          <BaumBild farbe="#0c0c0c" letzte="#0c0c0c" wort="#fff" />
        </div>
      </div>
      <div className="game-options">
        <p className="offen-text">
          Das erste Spiel gibt einen Punkt, jedes weitere einen mehr. Was drankommt, entscheidet das Los.
        </p>
        <fieldset>
          <legend className="label">Wie viele Spiele</legend>
          <div className="choices">
            {ANZAHLEN.map((n) => (
              <label key={n} className="choice">
                <input type="radio" name="baum-anzahl" checked={anzahl === n} onChange={() => setAnzahl(n)} />
                <span>{cap(zahl(n))}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <section className="baum-wahl" aria-label="Welche Spiele ins Los kommen">
        <div className="baum-wahl-kopf">
          <h2>Im Los</h2>
          <p aria-live="polite">{fehlen > 0 ? `Noch ${fehlen === 1 ? 'eins' : zahl(fehlen)} auswählen.` : dabei.length === moeglich.length ? 'Alle Spiele, die zu eurer Runde passen.' : `${cap(zahl(dabei.length))} von ${zahl(moeglich.length)}.`}</p>
          <button type="button" className="link" onClick={() => setOhne(new Set(ohne.size && dabei.length !== moeglich.length ? [] : moeglich.map((g) => g.id)))}>
            {dabei.length === moeglich.length ? 'Alle abwählen' : 'Alle auswählen'}
          </button>
        </div>
        <ul className="wand" ref={ref}>
          {rows.flatMap((row) => {
            const summe = row.reduce((a, g) => a + plakat(g.id, g.name).ratio, 0);
            return row.map((g) => {
              const { ratio, grund } = plakat(g.id, g.name);
              const an = !ohne.has(g.id);
              return (
                <li key={g.id} style={{ width: `${(ratio / summe) * 100}%`, aspectRatio: ratio, background: grund }} className={an ? '' : 'zu'}>
                  <label>
                    <input type="checkbox" data-baum={g.id} checked={an} onChange={() => umschalten(g.id)} />
                    <Plakat id={g.id} name={g.name} art="quer" />
                    <span className="sr-only">{g.name}</span>
                    <svg className="baum-haken" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M4 10.500L8.500 15L16 5.500" fill="none" stroke="currentColor" strokeWidth="3.500" />
                    </svg>
                  </label>
                </li>
              );
            });
          })}
        </ul>
      </section>
      <button className="offen-start" type="submit" id="baum-start" disabled={busy || fehlen > 0}>
        <span>Starten</span>
        <Pfeil />
      </button>
    </form>,
    document.body,
  );
}

// Farbe einer Reihe: die Sieger nebeneinander, ohne Sieger grau
const reihenFarbe = (r, players) => (r.winners.length ? r.winners : [null]).map((id) => (id ? playerColor(players, id) : '#595959'));

/** Stand im Menü: „Spiel zwei von fünf“ und eine wachsende Stufe pro Spiel */
export function BaumLeiste({ b, players, vorbei }) {
  const nr = rundeNr(b);
  const dieses = vorbei ? b.runden.at(-1) : null;
  return (
    <div className="baum-leiste">
      <p className="baum-leiste-text">
        <b>Gewinnbaum</b>
        <span>{b.ergebnis ? 'Entschieden' : (dieses ? dieses.stechen : imStechen(b)) ? 'Entscheidungsspiel' : `Spiel ${zahl(dieses ? nr : nr + 1)} von ${zahl(b.anzahl)}`}</span>
      </p>
      <ol aria-hidden="true">
        {Array.from({ length: b.anzahl }, (_, i) => (
          <li key={i} className={b.runden[i] ? '' : i === nr && !b.ergebnis && !dieses ? 'jetzt' : 'leer'} style={{ '--i': i }}>
            {b.runden[i] && reihenFarbe(b.runden[i], players).map((f, j) => <i key={j} style={{ background: f }} />)}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Der Baum: oben ein Punkt, unten am meisten, jede Reihe in der Farbe ihrer Sieger. Der Stamm ist die Entscheidung. */
function Baum({ b, players, frisch }) {
  const nr = rundeNr(b);
  const stechen = b.runden.slice(b.anzahl);
  const name = (id) => players.find((p) => p.id === id)?.name ?? '?';
  const wer = (r) => (r.winners.length ? list(r.winners.map(name)) : r.stechen ? 'Noch unentschieden' : 'Niemand');
  const zeile = (r, i, zahlText, da) => (
    <li key={i} className={`${r ? 'fertig' : 'offen-reihe'} ${da ? 'jetzt' : ''} ${frisch && i === nr - 1 ? 'neu' : ''}`} style={{ '--i': Math.min(i, b.anzahl - 1) }}>
      {r && (
        <span className="baum-farbe">
          {reihenFarbe(r, players).map((f, j) => (
            <i key={j} style={{ background: f }} />
          ))}
        </span>
      )}
      <b>{zahlText}</b>
      <span className="baum-was">
        <span style={{ '--w': plakatBreite(r ? r.name : 'Entscheidung').toFixed(2) }}>{r ? r.name : da ? (i < b.anzahl ? 'Jetzt' : 'Entscheidung') : ''}</span>
        {r && <small>{wer(r)}</small>}
      </span>
    </li>
  );
  return (
    <ol className="baum" aria-label="Gespielte Spiele und ihre Punkte">
      {Array.from({ length: b.anzahl }, (_, i) => zeile(b.runden[i], i, i + 1, i === nr && !b.ergebnis))}
      {(stechen.length > 0 || imStechen(b)) && zeile(imStechen(b) ? undefined : stechen.at(-1), b.anzahl + 1, '+1', imStechen(b))}
    </ol>
  );
}

// --- Die Ziehung ---

// Pausen zwischen zwei Plakaten: erst schnell, dann immer langsamer
const TAKT = [90, 90, 90, 95, 105, 120, 140, 170, 215, 280, 370, 480];
const RAUS = ['0,-104%', '104%,0', '0,104%', '-104%,0'];

// Immer dieselbe Folge für dieselbe Ziehung: Alle Handys und der Fernseher zeigen dieselben Plakate
function folge(b) {
  let x = b.gezogen % 2147483647 || 1;
  const zufall = () => (x = (x * 48271) % 2147483647) / 2147483647;
  const andere = b.spiele.filter((id) => id !== b.naechstes);
  if (!andere.length) return [];
  const out = [];
  while (out.length < TAKT.length) {
    const runde = [...andere].sort(() => zufall() - 0.5);
    if (runde.length > 1 && runde[0] === out.at(-1)) runde.push(runde.shift());
    out.push(...runde);
  }
  return out.slice(0, TAKT.length);
}

// Klebt die Plakate nacheinander auf die Wand (DOM von Hand, React zeichnet nur das letzte). → fertig?
function useZiehung(wand, b, name, los) {
  const [fertig, setFertig] = useState(!los);
  useEffect(() => {
    if (!los) return;
    const host = wand.current;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const kleben = (id, i) => {
      const q = plakat(id, name(id));
      const zettel = document.createElement('div');
      zettel.className = 'zettel';
      zettel.style.background = q.grund;
      zettel.innerHTML = plakatSvg(id, name(id), besteFassung(id, name(id), host.clientWidth, host.clientHeight));
      host.append(zettel);
      if (i < 0) return;
      const schief = `rotate(${(((i * 37) % 7) - 3) * 0.5}deg)`;
      zettel.style.transform = schief;
      zettel.animate([{ transform: `translate(${RAUS[i % 4]}) ${schief}` }, { transform: schief }], { duration: Math.min(260, TAKT[i] + 60), easing: 'cubic-bezier(.2,.8,.2,1)' });
      while (host.children.length > 4) host.firstChild.remove();
    };
    // Bis es losgeht, hängt noch das Plakat vom gerade gespielten Spiel: Am Handy wäre die Wand sonst leer
    if (b.runden.length) kleben(b.runden.at(-1).id, -1);
    let t = b.runden.length ? 900 : 350; // erst füllt sich im Baum die letzte Reihe
    const ids = folge(b);
    ids.forEach((id, i) => {
      later(() => kleben(id, i), t);
      t += TAKT[i];
    });
    later(() => setFertig(true), t);
    later(() => host.replaceChildren(), t + 700); // verdeckt vom letzten Plakat
    return () => {
      timers.forEach(clearTimeout);
      host.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return fertig;
}

function Ziehung({ b, info, name, players, los, tv, children, onFertig }) {
  const wand = useRef(null);
  const fertig = useZiehung(wand, b, name, los);
  const id = b.naechstes;
  useLayoutEffect(() => {
    if (fertig) onFertig?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fertig]);
  return (
    <section className={`offen zieh ${fertig ? 'fertig' : 'laeuft'} ${los ? 'mit-los' : ''}`} style={fertig ? farben(plakat(id, name(id))) : undefined} aria-label="Nächstes Spiel">
      <div className="offen-bild">
        <div className="zieh-wand" ref={wand} aria-hidden="true" />
        {fertig && (
          <div className="zieh-letztes">
            <PlakatBild id={id} name={name(id)} />
          </div>
        )}
      </div>
      <p className="sr-only" role="status">
        {fertig ? `${name(id)}. ${einsatz(b)}.` : 'Das nächste Spiel wird gelost.'}
      </p>
      <div className="zieh-info" inert={!fertig}>
        <div className="zieh-text">
          <p className="zieh-punkte">{einsatz(b)}</p>
          <p className={`offen-text ${imStechen(b) ? '' : 'zieh-regel'}`}>{imStechen(b) ? stechenText(b, players) : info?.description}</p>
        </div>
        {tv ? <p className="zieh-tv">Startet auf euren Handys.</p> : children}
      </div>
    </section>
  );
}

// --- Das Ende ---

function Sieger({ b, players, neu, tv, children }) {
  const s = stand(b, players);
  const sieger = players.find((p) => p.id === b.ergebnis.winners[0]) ?? { id: '', name: '?' };
  const andere = players.filter((p) => p.id !== sieger.id).sort((x, y) => s[y.id] - s[x.id]);
  const c = playerColor(players, sieger.id);
  return (
    <section className={`baum-sieger ${neu ? 'neu' : ''}`} style={{ '--c': c }} aria-label="Gesamtsieg">
      {neu && (
        <div className="fetzen" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} style={{ '--x': `${(i * 37 + 5) % 100}%`, '--d': `${500 + ((i * 53) % 13) * 60}ms`, '--r': `${((i * 71) % 360) - 180}deg`, '--h': ['#fff', '#0c0c0c', '#dc1f0f'][i % 3], '--g': 1 + ((i * 29) % 5) / 4 }} />
          ))}
        </div>
      )}
      <div className="baum-sieger-zahl" aria-hidden="true">
        <b>{s[sieger.id]}</b>
      </div>
      <p className="baum-sieger-was">Gesamtsieg</p>
      <Fit className="baum-sieger-name" max="var(--gross)">
        {sieger.name}
      </Fit>
      {tv ? (
        <ol className="baum-rang">
          {[sieger, ...andere].map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <b>{s[p.id]}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p className="baum-sieger-text">{b.ergebnis.text}</p>
      )}
      {children}
    </section>
  );
}

/**
 * Zwischen den Spielen und am Ende. snap wie in Room.js, now = Serverzeit, options = Einstellungen des
 * gezogenen Spiels als fertige Felder (Options aus Room.js), values = was dort gewählt ist.
 */
export function BaumAnsicht({ snap, now, send, onNeu, tv = false, options, values }) {
  const b = snap.baum;
  const { players } = snap;
  const name = (id) => snap.games.find((g) => g.id === id)?.name ?? id;
  const info = snap.games.find((g) => g.id === b.naechstes);
  const [busy, setBusy] = useState(false);
  // Wer erst später dazukommt, sieht gleich das Ergebnis der Ziehung
  const los = useMemo(() => !b.ergebnis && !ruhig() && now() - b.gezogen < 4000, [b.gezogen, Boolean(b.ergebnis)]); // eslint-disable-line react-hooks/exhaustive-deps
  const frisch = los && b.runden.length > 0;
  const [bereit, setBereit] = useState(null); // Ziehung, deren Los gefallen ist

  const los_geht = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await send({ t: 'baum-los', gezogen: b.gezogen, options: values });
    setBusy(false);
  };
  const beenden = () => {
    if (confirm('Gewinnbaum beenden? Die Punkte sind dann weg.')) send({ t: 'baum-ende' });
  };

  return (
    <div className={`baum-seite ${tv ? 'baum-tv' : ''} ${b.ergebnis ? 'entschieden' : ''}`} id="gewinnbaum">
      <section className="baum-tafel" aria-label="Gewinnbaum">
        {tv && (
          <>
            <Fit as="h1" max="6rem">
              Gewinnbaum
            </Fit>
            {!b.ergebnis && <TvStand b={b} players={players} />}
          </>
        )}
        <Baum b={b} players={players} frisch={frisch} />
        {!tv && !b.ergebnis && (
          <div className="baum-fuss">
            <button className="link" id="baum-anders" disabled={bereit !== b.gezogen || b.spiele.length < 2} onClick={() => send({ t: 'baum-anders', gezogen: b.gezogen })}>
              Neu losen
            </button>
            <button className="link" id="baum-ende" onClick={beenden}>
              Gewinnbaum beenden
            </button>
          </div>
        )}
      </section>
      {b.ergebnis ? (
        <Sieger b={b} players={players} neu={!ruhig()} tv={tv}>
          {!tv && (
            <div className="row">
              <button className="btn primary" id="baum-nochmal" onClick={(e) => onNeu(e.currentTarget)}>
                Neuer Gewinnbaum
              </button>
              <button className="btn" id="baum-fertig" onClick={() => send({ t: 'baum-ende' })}>
                Zur Plakatwand
              </button>
            </div>
          )}
        </Sieger>
      ) : (
        <Ziehung key={b.gezogen} b={b} info={info} name={name} players={players} los={los} tv={tv} onFertig={() => setBereit(b.gezogen)}>
          <form className="game-options" onSubmit={los_geht}>
            {options}
            <button className="offen-start" type="submit" id="baum-los" disabled={busy}>
              <span>Starten</span>
              <Pfeil />
            </button>
          </form>
        </Ziehung>
      )}
    </div>
  );
}

function TvStand({ b, players }) {
  const s = stand(b, players);
  return (
    <ul className="baum-tv-stand" aria-label="Punkte" data-n={players.length}>
      {players.map((p) => (
        <li key={p.id} style={{ '--c': playerColor(players, p.id) }}>
          <span>{p.name}</span>
          <b>{s[p.id]}</b>
        </li>
      ))}
    </ul>
  );
}
