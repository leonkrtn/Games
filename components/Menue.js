'use client';

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Pfeil, useOffen } from './Plakatwand';

const SEITE = [{ transform: 'translateX(-100%)' }, { transform: 'none' }];

/**
 * Ein Blatt aus dem Menü des Spielzimmers (Verlauf, Einstellungen): steht nicht immer da, sondern kommt auf
 * Antippen, am Handy über die ganze Seite, am PC links über dem Menü. from = der Knopf, der es geöffnet hat.
 */
export function Blatt({ id, title, from, onClose, children }) {
  const box = useRef(null);
  const zurueck = useOffen({ box, from, onClose, bewegung: SEITE });
  return createPortal(
    <>
      <div className="blatt-grund" onClick={zurueck} />
      <section className="menue-blatt" id={id} ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <button type="button" className="offen-zu" onClick={zurueck}>
          <Pfeil />
          Zurück
        </button>
        <h2 className="menue-blatt-titel">{title}</h2>
        {children}
      </section>
    </>,
    document.body,
  );
}
