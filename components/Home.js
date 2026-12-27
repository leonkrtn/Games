'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { account } from './api';
import { getSupabase } from '@/lib/supabase-browser';
import { isIos, isStandalone } from '@/lib/push-client';
import { storage } from './api';
import { word } from '@/lib/anton';
import { Fit, Pfeil } from './Plakatwand';

// Zahlen im Text als Wort (die Textschrift hat eine durchgestrichene Null)
const WORDS = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
export const countWord = (n) => WORDS[n] ?? String(n);

// "1. Oktober", in einem anderen Jahr mit Jahreszahl
export function formatDay(iso) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

/**
 * Freunde, Anfragen und Einladungscode (für Startseite und Freunde-Seite), live aktuell gehalten.
 * act(msg) schickt eine Konto-Anfrage, zeigt deren Meldung und lädt danach neu.
 */
// Der letzte Stand der Startseite bleibt auf dem Gerät: Beim Öffnen steht die Liste sofort da, statt erst
// „Lädt …“ zu zeigen und dann alles darunter (das Menü) nach unten zu schieben, während jemand tippt.
const homeKey = (user) => `spielzimmer.home.${user.id}`;
function cachedHome(user) {
  try {
    const d = JSON.parse(storage.get(homeKey(user)));
    return ['friends', 'incoming', 'outgoing', 'groups'].every((k) => Array.isArray(d?.[k])) ? d : null;
  } catch {
    return null;
  }
}
export const forgetHome = (user) => storage.remove(homeKey(user));

export function useHomeData(user, showToast, onUnauthorized) {
  const [data, setData] = useState(() => cachedHome(user));
  const [failed, setFailed] = useState(false);
  const [loads, setLoads] = useState(0); // wie oft frisch geladen (null: nur der Stand vom Gerät)

  const load = useCallback(async () => {
    try {
      const r = await account({ t: 'home' });
      setData(r);
      setLoads((n) => n + 1);
      storage.set(homeKey(user), JSON.stringify(r));
    } catch (err) {
      setFailed(true);
      if (err.status === 401) onUnauthorized();
      else if (!err.offline) showToast(err.message);
    }
  }, [onUnauthorized, showToast, user]);

  // Aktuell halten: beim Öffnen, beim Zurückkommen in die App und bei jeder Änderung (Supabase Realtime).
  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    const supabase = getSupabase();
    let cleanup;
    if (supabase) {
      const channel = supabase.channel(`user:${user.id}`).on('broadcast', { event: 'update' }, load).subscribe();
      cleanup = () => supabase.removeChannel(channel);
    } else {
      const timer = setInterval(load, 2000); // lokaler Testmodus
      cleanup = () => clearInterval(timer);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      cleanup();
    };
  }, [load, user.id]);

  const act = useCallback(
    async (msg) => {
      try {
        const r = await account(msg);
        if (r.message) showToast(r.message);
        await load();
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    },
    [load, showToast],
  );

  return { data, load, act, failed, loads };
}

// Einladungslink über das Teilen-Menü schicken (oder kopieren, wo es das nicht gibt)
export async function shareInvite(inviteCode, showToast) {
  const url = `${location.origin}/?einladung=${inviteCode}`;
  try {
    if (navigator.share) return await navigator.share({ title: 'Spielzimmer', text: 'Spiel mit mir im Spielzimmer.', url });
    await navigator.clipboard.writeText(url);
    showToast('Einladungslink kopiert.');
  } catch (err) {
    if (err?.name !== 'AbortError') prompt('Diesen Link schicken:', url);
  }
}

// Reihenfolge der Kacheln: wo ich dran bin zuerst, dann der Rest wie vom Server. Sie steht fest, solange die
// Seite offen ist (Kacheln tauschen nicht unter dem Finger die Plätze), und wird beim Zurückkommen neu gewählt.
function useOrder(data, fresh) {
  const [order, setOrder] = useState(null);
  const again = useRef(true);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'hidden') again.current = true;
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  const tiles = data
    ? [...data.friends.map((f) => ({ key: f.id, friend: f, game: f.game })), ...data.groups.map((g) => ({ key: g.room, group: g, game: g.game }))]
    : [];
  const wish = tiles.map((t, i) => [t.key, t.game?.myTurn ? 0 : 1, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([k]) => k);
  useEffect(() => {
    if (!fresh || !again.current) return;
    again.current = false;
    setOrder(wish);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);
  const list = order ?? wish;
  const at = (k) => (list.includes(k) ? list.indexOf(k) : 1000 + wish.indexOf(k));
  return tiles.sort((a, b) => at(a.key) - at(b.key));
}

// Startseite nach dem Anmelden, als Plakatwand: oben groß, wo es weitergeht, darunter alle anderen Freunde und
// Gruppen, Tagesbild und Hai. Rot heißt: Du bist dran. Unten Freunde verwalten, neue Gruppe, Konto.
export default function Home({ user, openRoom, openPage, showToast, push, onLogout, onUnauthorized }) {
  const { data, load, act, failed, loads } = useHomeData(user, showToast, onUnauthorized);
  const ready = Boolean(data) || failed; // erst dann steht fest, wo das Menü liegt
  const inviteHandled = useRef(false);
  const tiles = useOrder(data, loads);

  // Über einen Einladungslink gekommen: sofort befreundet.
  useEffect(() => {
    const code = new URLSearchParams(location.search).get('einladung');
    if (!code || inviteHandled.current) return;
    inviteHandled.current = true;
    history.replaceState(null, '', location.pathname);
    account({ t: 'friend-invite', code })
      .then((r) => {
        if (r.message) showToast(r.message);
        load();
      })
      .catch((err) => showToast(err.message));
  }, [load, showToast]);

  const [first, ...rest] = tiles;
  const open = (t) => (t.group ? openRoom(t.group.room) : t.friend.room && openRoom(t.friend.room));
  // Halbe Kacheln stehen zu zweit. Bleibt eine übrig, geht die letzte vor der nächsten vollen über die ganze Breite.
  const wide = new Set();
  let half = 0;
  rest.forEach((t, i) => {
    if (!t.group) half += 1;
    if ((t.group || i === rest.length - 1) && half % 2) wide.add(rest[t.group ? i - 1 : i].key);
    if (t.group) half = 0;
  });
  // Rot heißt: Du bist dran. Alle anderen wechseln Schwarz und Weiß wie ein Schachbrett.
  const farbe = (t, dunkel) => (t.game?.myTurn ? 'rot' : dunkel ? 'schwarz' : 'weiss');
  const toene = new Map();
  let links = !first?.game?.myTurn; // ist die linke Kachel der Reihe darüber dunkel?
  let offen = false; // fehlt der Reihe noch die rechte Kachel?
  for (const t of rest) {
    if (offen) toene.set(t.key, farbe(t, !links));
    else toene.set(t.key, farbe(t, (links = !links)));
    offen = !offen && !t.group && !wide.has(t.key);
  }

  return (
    <div className="home breit">
      <header className="home-head">
        <h1>
          <Fit max="1.55rem">Spielzimmer</Fit>
        </h1>
        <NotifyBell push={push} onClick={() => openPage('benachrichtigungen')} />
      </header>

      {data?.incoming.length > 0 && (
        <section className="requests" id="requests" aria-label="Anfragen">
          {data.incoming.map((r) => (
            <div key={r.id} className="request">
              <p>
                <Fit max="3rem">{r.user.name}</Fit>
                möchte mit dir spielen.
              </p>
              <div className="request-acts">
                <button className="btn primary" onClick={() => act({ t: 'friend-accept', id: r.id })}>
                  Annehmen
                </button>
                <button className="link" onClick={() => act({ t: 'friend-remove', id: r.id })}>
                  Ablehnen
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {!data ? (
        <p className="home-load muted">Lädt …</p>
      ) : !first ? (
        <section className="kachel gross rot leer">
          <span>
            <Fit max="13rem">Mit</Fit>
            <Fit max="13rem">wem?</Fit>
          </span>
          <p>Noch niemand da. Füge jemanden über den Benutzernamen hinzu oder schick deinen Einladungslink.</p>
          <button className="btn primary" id="first-friend" onClick={() => openPage('freunde')}>
            Freund hinzufügen
          </button>
        </section>
      ) : (
        <div className="kacheln">
          <Kachel tile={first} me={user} onOpen={() => open(first)} gross ton={first.game?.myTurn ? 'rot' : 'schwarz'} />
          <div className="kachel-rest">
            {rest.map((t) => (
              <Kachel key={t.key} tile={t} me={user} onOpen={() => open(t)} ton={toene.get(t.key)} voll={Boolean(t.group) || wide.has(t.key)} />
            ))}
            {(data.tagesbild || data.friends.length > 0) && <TagesbildKachel info={data.tagesbild} onOpen={() => openPage('tagesbild')} />}
            {(data.hai || data.friends.length > 0) && <HaiKachel hai={data.hai} onOpen={() => openPage('hai')} />}
          </div>
        </div>
      )}

      {ready && (
        <nav className="home-nav" aria-label="Freunde und Gruppen">
          <button id="menu-friends" onClick={() => openPage('freunde')}>
            Freunde
            {data?.outgoing.length > 0 && <small>{data.outgoing.length === 1 ? 'Eine Anfrage offen' : `${capitalize(countWord(data.outgoing.length))} Anfragen offen`}</small>}
          </button>
          <button id="menu-group" onClick={() => openPage('gruppe')}>
            Neue Gruppe
          </button>
        </nav>
      )}

      {ready && <InstallHint />}

      <footer className="home-foot" hidden={!ready}>
        <p>
          Angemeldet als <strong>{user.name}</strong>.{' '}
          <button
            className="link"
            id="logout"
            onClick={() => {
              forgetHome(user);
              onLogout();
            }}
          >
            Abmelden
          </button>
        </p>
        {!getSupabase() && (
          <p className="dev-note">Lokaler Testmodus ohne Supabase. Alles verschwindet beim Neustart.</p>
        )}
      </footer>
    </div>
  );
}

// Ein Freund oder eine Gruppe als Plakat: Name, Stand, wer dran ist
function Kachel({ tile, me, onOpen, ton, gross = false, voll = false }) {
  const { friend, group, game } = tile;
  const name = friend ? friend.user.name : group.name;
  const nameOf = (id) => group.members.find((m) => m.id === id)?.name ?? '?';
  const waiting = game?.waiting ?? [];
  // erste Zeile: was los ist, zweite: das Spiel
  let was = 'Kein Spiel offen';
  if (game?.finished) was = 'Vorbei';
  else if (game?.myTurn) was = 'Du bist dran';
  else if (friend && game?.theirTurn) was = gross ? `${name} ist dran` : 'Ist dran';
  else if (group && waiting.length === 1) was = `${nameOf(waiting[0])} ist dran`;
  else if (group && waiting.length > 1) was = `${capitalize(countWord(waiting.length))} sind dran`;
  else if (game) was = 'Läuft';
  const { scores } = tile.friend ?? tile.group;

  return (
    <button
      className={`kachel ${ton} ${gross ? 'gross' : ''} ${voll ? 'voll' : ''} ${game?.myTurn ? 'my-turn' : ''}`}
      onClick={onOpen}
      data-friend={friend?.user.username}
      data-group={group?.room}
    >
      <Fit className="kachel-name" max="var(--name)">
        {name}
      </Fit>
      <span className="kachel-unten">
        <span className="kachel-was">{was}</span>
        <span className="kachel-spiel">{game?.name ?? '\u00a0'}</span>
        {friend && scores && (
          <span className="kachel-stand" aria-label={`${name} ${scores[friend.user.id] ?? 0}, du ${scores[me.id] ?? 0}`}>
            {scores[friend.user.id] ?? 0}:{scores[me.id] ?? 0}
          </span>
        )}
        {gross && <Pfeil />}
      </span>
      {group && (
        <span className="kachel-leute">
          {group.members.map((m) => (
            <span key={m.id}>
              {m.id === me.id ? 'Du' : m.name} {m.id === group.screen ? <small>Bildschirm</small> : <b>{scores?.[m.id] ?? 0}</b>}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

function TagesbildKachel({ info, onOpen }) {
  return (
    <button className={`kachel klein ${info?.urgent ? 'rot' : 'schwarz'}`} id={info ? 'tb-card' : 'menu-tagesbild'} onClick={onOpen}>
      <Fit className="kachel-name" max="3.4rem">
        Tagesbild
      </Fit>
      <span className="kachel-text">{info ? info.text : 'Jeden Tag ein Bild, zu zweit gemalt.'}</span>
    </button>
  );
}

// HAI: Das A ist die Flosse, darunter das Wasser. Ohne Hai steht sie genauso da und lädt zum Adoptieren ein.
const HAI = { h: word('H', 0, 6, 44, 74).d, i: word('I', 134, 6, 17, 74).d };
function HaiKachel({ hai, onOpen }) {
  const wave = `M-400 74${'q8 -7 16 0t16 0'.repeat(50)}V400H-400Z`;
  return (
    <button className="kachel klein weiss hai-kachel" id={hai ? 'hai-card' : 'menu-hai'} onClick={onOpen}>
      <svg viewBox="0 0 163 74" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
        <path d={HAI.h} fill="var(--ink)" />
        <path d="M54 82 C60 48 80 18 114 2 C106 28 110 56 128 82Z" fill="var(--p1)" />
        <path d={HAI.i} fill="var(--ink)" />
        <path d={wave} fill="var(--ink)" />
      </svg>
      <span className="sr-only">Hai</span>
      <span className="kachel-text">{hai ? `${hai.name}: ${hai.status}` : 'Ein Kuscheltier für zwei.'}</span>
    </button>
  );
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Glocke: gefüllt = auf diesem Gerät an, durchgestrichen = aus
function NotifyBell({ push, onClick }) {
  const state = {
    ok: push.endpoint ? 'auf diesem Gerät an' : 'auf diesem Gerät aus',
    off: 'noch nicht eingerichtet',
    'ios-browser': 'nur in der App vom Home-Bildschirm',
    denied: 'auf diesem Gerät blockiert',
    unsupported: 'kann dieser Browser nicht',
  }[push.support];
  const on = push.support === 'ok' && Boolean(push.endpoint);
  return (
    <button className="bell" id="menu-notify" onClick={onClick} aria-label={`Benachrichtigungen, ${state}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5C8 2.5 6.3 5.500 6.3 9.500C6.300 13.500 4.200 14.700 4.200 17.500H19.800C19.800 14.700 17.700 13.500 17.700 9.500C17.700 5.500 16 2.500 12 2.500Z" fill="var(--ink)" />
        <path d="M9.300 19.300H14.700V21.500H9.300Z" fill="var(--ink)" />
        {!on && <path d="M2.500 3.500L21 21.500" stroke="var(--paper)" strokeWidth="6" />}
        {!on && <path d="M2.500 3.500L21 21.500" stroke="var(--p1)" strokeWidth="2.600" />}
      </svg>
    </button>
  );
}

// Auf dem iPhone gibt es keinen Installieren-Knopf, deshalb ein kurzer Hinweis (nur im Browser, nicht in der App).
function InstallHint() {
  const [show, setShow] = useState(
    () => isIos() && !isStandalone() && storage.get('spielzimmer.installHint') !== 'aus',
  );
  if (!show) return null;
  return (
    <div className="install-hint" id="install-hint">
      <p>
        <strong>Als App auf dem Home-Bildschirm:</strong> Tippe im Browser auf Teilen und dann auf „Zum
        Home-Bildschirm“. Das Spielzimmer startet dann ohne Browserleiste und kann dich benachrichtigen, wenn du dran
        bist. In der App meldest du dich einmal an.
      </p>
      <button
        className="link"
        onClick={() => {
          storage.set('spielzimmer.installHint', 'aus');
          setShow(false);
        }}
      >
        Ausblenden
      </button>
    </div>
  );
}
