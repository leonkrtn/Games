'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { textWidth } from '@/lib/anton';
import { K, W, besteFassung, plakat, plakatSvg, platz, reihen } from './plakate';
import './plakat.css';

const upper = (text) => String(text).toLocaleUpperCase('de');
/** Breite eines Textes in der Plakatschrift, in Vielfachen der Schriftgröße (für --w) */
export const plakatBreite = (text) => textWidth(upper(text));
/** Umlaute ragen über die Versalhöhe hinaus und brauchen oben Platz */
export const mitPunkten = (text) => /[ÄÖÜÅÉÈÊÁÀÂÍÓÚÑÇ]/.test(upper(text));

/**
 * Text in der Plakatschrift, so groß, dass er die Breite füllt, höchstens max (CSS-Länge). Ohne Messen: Die
 * Breite rechnet lib/anton.js aus, die Größe macht CSS (cqw). Kurze Namen bleiben unverzerrt links stehen.
 */
export function Fit({ children, max = '6rem', as: Tag = 'span', className = '', ...rest }) {
  return (
    <Tag className={`fit ${mitPunkten(children) ? 'dots' : ''} ${className}`} style={{ '--w': (plakatBreite(children) * 1.01).toFixed(3), '--max': max }} {...rest}>
      <span className="fit-t">{children}</span>
    </Tag>
  );
}

/** Ein Plakat als Bild. Die Zeichnung bleibt dieselbe, bis sich Spiel oder Fassung ändern (sonst liefe der Auftakt neu). */
export function Plakat({ id, name, art = 'wand', className = '' }) {
  const html = useMemo(() => ({ __html: plakatSvg(id, name, art) }), [id, name, art]);
  return <span className={`plakat ${className}`} dangerouslySetInnerHTML={html} />;
}

export function Pfeil({ className = '' }) {
  return (
    <svg className={`pfeil ${className}`} viewBox="0 0 96 66" aria-hidden="true">
      <path d="M0 33H86M57 4L87 33L57 62" fill="none" stroke="currentColor" strokeWidth="13" />
    </svg>
  );
}

export function useBreite(start) {
  const ref = useRef(null);
  const [w, setW] = useState(start);
  useLayoutEffect(() => {
    const read = () => setW(ref.current?.clientWidth || start);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [ref, w];
}

/**
 * Die Plakatwand: alle Spiele als Plakate, zuletzt gespielte zuerst, was gerade nicht geht, grau am Ende.
 * games: [{ id, name, …, sperre }] (sperre = Grund als kurzer Text oder null), recent: Spiel-ids, neueste zuerst.
 */
export function Wand({ games, recent, onOpen }) {
  const [ref, breite] = useBreite(typeof innerWidth === 'number' ? (innerWidth < 880 ? innerWidth : innerWidth - Math.min(360, Math.max(280, innerWidth / 4))) : 390);
  const rows = useMemo(() => {
    const rank = (g) => {
      const i = recent.indexOf(g.id);
      return (g.sperre ? 1000 : 0) + (i < 0 ? 100 + platz(g.id) : i);
    };
    const list = [...games].sort((a, b) => rank(a) - rank(b));
    return reihen(list, breite, Math.min(330, Math.max(230, breite / 4.4)));
  }, [games, recent, breite]);
  return (
    <ul className="wand" ref={ref} aria-label="Spiele">
      {rows.flatMap((row) => {
        const summe = row.reduce((a, g) => a + plakat(g.id, g.name).ratio, 0);
        return row.map((g) => {
          const { ratio, grund } = plakat(g.id, g.name);
          return (
            // Breite in ganzen Prozent des Verhältnisses: gleiche Höhe in der ganzen Reihe
            <li key={g.id} style={{ width: `${(ratio / summe) * 100}%`, aspectRatio: ratio, background: grund }} className={g.sperre ? 'zu' : ''}>
              <button data-game={g.id} disabled={Boolean(g.sperre)} aria-haspopup="dialog" onClick={(e) => onOpen(g.id, e.currentTarget)}>
                <Plakat id={g.id} name={g.name} />
                <span className="sr-only">{g.name}</span>
              </button>
              {g.sperre && <span className="wand-sperre">{g.sperre}</span>}
            </li>
          );
        });
      })}
    </ul>
  );
}

/** Das Plakat ohne Satz, so groß wie sein Kasten. Quer oder hoch, je nachdem, was den Platz besser füllt. */
export function PlakatBild({ id, name }) {
  const box = useRef(null);
  const [art, setArt] = useState(null);
  useLayoutEffect(() => {
    const read = () => {
      const { clientWidth: w, clientHeight: h } = box.current ?? {};
      if (w && h) setArt(besteFassung(id, name, w, h));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [id, name]);
  return (
    <div className="offen-art" ref={box}>
      {art && <Plakat key={art} id={id} name={name} art={art} />}
    </div>
  );
}

const ton = (f) => (f === W ? K : W);
export const farben = ({ grund, fuss, start }) => ({ '--grund': grund, '--oben': ton(grund), '--fuss': fuss, '--ton': ton(fuss), '--start': start[0], '--start-ton': start[1] });

/** Spielbeginn am Bildschirm: das Plakat groß, daneben (children) worum es geht und wer mitspielt. */
export function PlakatStart({ id, name, children }) {
  return (
    <section className="tv-start" aria-live="polite" style={farben(plakat(id, name))}>
      <h1 className="sr-only">{name}</h1>
      <div className="offen-bild">
        <PlakatBild id={id} name={name} />
      </div>
      <div className="tv-start-text">{children}</div>
    </section>
  );
}

export const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Was über der ganzen Seite liegt (geöffnetes Plakat, Auswahl für den Gewinnbaum, Blätter aus dem Menü):
 * wächst aus der Kachel oder dem Knopf (from), schließt mit close(), Escape und der Zurück-Geste des Handys,
 * darunter ruht die Seite. bewegung = eigene Keyframes [zu, auf] statt des Ausschnitts.
 * → close: schließt über den Verlauf des Browsers (für den Zurück-Knopf)
 */
export function useOffen({ box, from, onClose, bewegung }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const zuStand = useCallback(() => {
    if (bewegung) return bewegung[0];
    const r = from?.isConnected ? from.getBoundingClientRect() : null;
    if (!r?.width) return { clipPath: 'inset(40% 0 40% 0)' };
    return { clipPath: `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px)` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from]);
  const aufStand = bewegung?.[1] ?? { clipPath: 'inset(0)' };

  useLayoutEffect(() => {
    if (!ruhig()) box.current.animate([zuStand(), aufStand], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Zurück-Geste: ein eigener Eintrag im Verlauf. Startet das Spiel, verschwindet er wieder.
  const eintrag = useRef(null); // Adresse, unter der er steht
  const zu = useRef(false);
  useEffect(() => {
    // erst nach dem Aufbau: Der strenge Modus von next dev baut Effekte sofort wieder ab
    const push = setTimeout(() => {
      history.pushState(null, '', location.href);
      eintrag.current = location.href;
    });
    const close = async () => {
      if (zu.current) return;
      zu.current = true;
      if (!ruhig() && box.current) {
        await box.current.animate([aufStand, zuStand()], { duration: 200, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
      }
      onCloseRef.current();
    };
    const onPop = () => {
      eintrag.current = null;
      close();
    };
    const onKey = (e) => e.key === 'Escape' && history.back();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(push);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      // Hat die Seite inzwischen gewechselt (Gruppe verlassen), führte Zurück wieder hinein
      if (eintrag.current && eintrag.current === location.href) history.back();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Darunter ruht die Seite: nicht scrollen, nicht erreichbar mit Tab oder Vorleser
  useEffect(() => {
    const main = document.querySelector('main');
    const html = document.documentElement;
    main.inert = true;
    html.style.overflow = 'hidden';
    box.current.focus({ preventScroll: true });
    return () => {
      main.inert = false;
      html.style.overflow = '';
      from?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from]);

  return () => history.back();
}

/**
 * Ein geöffnetes Plakat über der ganzen Seite: Bild, Beschreibung, Einstellungen (children), Startleiste.
 */
export function PlakatOffen({ game, from, onClose, onStart, children, fuss }) {
  const box = useRef(null);
  const [busy, setBusy] = useState(false);
  const zurueck = useOffen({ box, from, onClose });

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    if (!(await onStart())) setBusy(false);
  };

  return createPortal(
    <div
      className="offen"
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label={game.name}
      tabIndex={-1}
      style={farben(plakat(game.id, game.name))}
    >
      <div className="offen-bild">
        <button type="button" className="offen-zu" onClick={zurueck}>
          <Pfeil />
          Zurück
        </button>
        <PlakatBild id={game.id} name={game.name} />
      </div>
      <form className="game-options" onSubmit={submit}>
        <p className="offen-text">{game.description}</p>
        {children}
        {fuss && <p className="offen-zuletzt">{fuss}</p>}
        <button className="offen-start" type="submit" data-start={game.id} disabled={busy}>
          <span>Starten</span>
          <Pfeil />
        </button>
      </form>
    </div>,
    document.body,
  );
}
