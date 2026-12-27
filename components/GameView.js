'use client';

import { useEffect, useRef, useState } from 'react';
import { games } from '@/lib/games';
import { playerColor } from '@/lib/colors';
import { uploadImage } from './images';

export const esc = (text) =>
  String(text ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// Kurzschreibweise für Spiele: data-value wird als JSON gelesen, sonst als Text.
const parseValue = (v) => {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
};

/**
 * Zeigt ein Spiel an, indem es die render()-Funktion aus der Spieldatei aufruft.
 * Die Spieldateien arbeiten direkt mit HTML (nicht mit React), damit sie einfach
 * zu schreiben sind und auf Server und im Browser laufen.
 * present: Dieses Gerät ist der Bildschirm, gezeichnet wird mit present() statt render() (ohne Eingaben).
 * screen: der Bildschirm des Raums ({ id, name } oder null), damit Spiele ihn ansprechen können.
 */
export default function GameView({ game, players, me, room, now, onAction, onRefresh, live, present = false, screen = null }) {
  const ref = useRef(null);
  const [failure, setFailure] = useState(null); // { key, message }
  const entry = games.get(game.id);

  // Eigenes CSS des Spiels einmal einfügen.
  useEffect(() => {
    const css = entry?.mod.style;
    const id = `spiel-css-${game.id}`;
    if (!css || document.getElementById(id)) return;
    const tag = document.createElement('style');
    tag.id = id;
    tag.textContent = css;
    document.head.append(tag);
  }, [entry, game.id]);

  // Nur neu zeichnen, wenn sich wirklich etwas geändert hat (sonst gehen z.B. Eingaben verloren).
  const instance = `${game.id}:${game.started ?? 0}`; // eine Partie; „Nochmal“ ergibt eine neue
  const key = JSON.stringify([instance, game.view, game.result, players, screen?.id ?? null]);
  const partie = useRef(null); // { instance, controller, prev }

  // Beim Verlassen laufende Animationen und Timer des Spiels beenden.
  useEffect(() => () => partie.current?.controller.abort(), []);

  useEffect(() => {
    if (!entry || game.error) return;
    // Neue Partie: leeres Spielfeld, frisches Abbruch-Signal, kein vorheriger Stand.
    if (partie.current?.instance !== instance) {
      partie.current?.controller.abort();
      partie.current = { instance, controller: new AbortController(), prev: null };
      ref.current.replaceChildren();
    }
    const { controller, prev } = partie.current;
    const api = {
      me,
      players,
      name: (id) => players.find((p) => p.id === id)?.name ?? '?',
      color: (id) => playerColor(players, id),
      send: (type, data) => (present ? Promise.resolve(false) : onAction(type, data)),
      esc,
      result: game.result,
      screen: screen ? { id: screen.id, name: screen.name } : null, // Bildschirm des Raums (spielt nicht mit)
      // Bilder: hochladen (Datei, Blob oder Canvas) → { id, width, height }; anzeigen über imageUrl(id).
      // Aufnahmen (Blob audio/wav) genauso, abgeholt über fileUrl(id).
      upload: (source) => uploadImage(room, source),
      imageUrl: (id) => `/api/image?id=${encodeURIComponent(id)}`,
      fileUrl: (id) => `/api/image?id=${encodeURIComponent(id)}`,
      // Zeit: Serverzeit in ms (für Countdowns), refresh() fragt neu nach (z.B. wenn eine Frist abläuft)
      now,
      refresh: onRefresh,
      // Live: schnelle Nachrichten an die anderen Browser im Raum, ohne Speichern und ohne Garantie
      // (z.B. Striche beim Zeichnen). on(fn) einmal pro Partie anmelden, fn(data, vonId);
      // endet die Partie, wird fn automatisch abgemeldet.
      live: {
        send: (data) => live?.send({ g: instance, from: me, data }),
        on: (fn) => {
          const off =
            live?.on((m) => {
              if (m?.g === instance && m.from !== me) fn(m.data, m.from);
            }) ?? (() => {});
          controller.signal.addEventListener('abort', off);
          return off;
        },
      },
      // Für Animationen:
      prev, // Stand vor dieser Änderung (null beim ersten Zeichnen einer Partie)
      first: prev === null,
      signal: controller.signal, // wird abgebrochen, wenn die Partie endet oder die Ansicht verschwindet
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
    try {
      (present ? entry.mod.present : entry.mod.render)(ref.current, game.view, api);
    } catch (err) {
      console.error(err);
      setFailure({ key, message: `Fehler beim Anzeigen von „${game.name}“:\n${err.message}` });
    }
    partie.current.prev = game.view;
    // Absichtlich nur `key`: das ist der komplette sichtbare Stand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const error =
    game.error ?? (!entry ? 'Dieses Spiel gibt es nicht (mehr).' : failure?.key === key ? failure.message : null);

  const onClick = (e) => {
    if (present) return;
    const el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'FORM' || !ref.current.contains(el)) return;
    e.preventDefault();
    onAction(el.dataset.action, parseValue(el.dataset.value));
  };

  const onSubmit = (e) => {
    if (present) return;
    const form = e.target.closest('form[data-action]');
    if (!form) return;
    e.preventDefault();
    onAction(form.dataset.action, Object.fromEntries(new FormData(form)));
  };

  return (
    <>
      {error && <div className="game-error">{error}</div>}
      <div id="game" ref={ref} onClick={onClick} onSubmit={onSubmit} hidden={!!game.error || !entry} />
    </>
  );
}
