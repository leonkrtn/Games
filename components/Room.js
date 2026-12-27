'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { account, roomApi } from './api';
import GameView from './GameView';
import Reactions, { Mark, ReactionDock, useReactions } from './Reactions';
import Screen from './Screen';
import { createLive, relay } from './live';
import { countWord } from './Home';
import { Fit, PlakatOffen, Wand, mitPunkten, plakatBreite } from './Plakatwand';
import { getSupabase } from '@/lib/supabase-browser';
import { playerColor } from '@/lib/colors';

const GROUP_MAX = 7; // sechs Spieler und ein Bildschirm (lib/room.js)

// Das gemeinsame Spielzimmer mit einer befreundeten Person oder einer Gruppe.
export default function Room({ code, user, goHome, showToast, onUnauthorized }) {
  const [snap, setSnap] = useState(null);
  const [online, setOnline] = useState(null); // Set von Konto-IDs, null = unbekannt
  const [connected, setConnected] = useState(true);
  const versionRef = useRef(-1);
  const clockRef = useRef(0); // Serverzeit minus eigene Uhr
  const live = useMemo(() => createLive(), [code]); // game.live: schnelle Nachrichten zwischen den Browsern
  const [recent, setRecent] = useState({}); // Reaktion, die gerade neben einem Namen steht: { [id]: { face, key } }

  // Nur neuere Stände übernehmen (Antworten können in anderer Reihenfolge ankommen).
  const accept = useCallback((s) => {
    if (typeof s.now === 'number') clockRef.current = s.now - Date.now();
    if (s.version < versionRef.current) return;
    versionRef.current = s.version;
    setSnap(s);
  }, []);
  const now = useCallback(() => Date.now() + clockRef.current, []);

  const fail = useCallback(
    (err) => {
      if (err.status === 401) onUnauthorized();
      else if (err.status === 403 || err.status === 404) {
        showToast(err.message);
        goHome();
      } else if (err.offline) setConnected(false);
      else showToast(err.message);
    },
    [goHome, onUnauthorized, showToast],
  );

  const refresh = useCallback(async () => {
    try {
      accept(await roomApi({ t: 'state', room: code }));
      setConnected(true);
    } catch (err) {
      fail(err);
    }
  }, [accept, code, fail]);

  const send = useCallback(
    async (msg) => {
      try {
        const s = await roomApi({ ...msg, room: code });
        if (s.left) return goHome(); // Gruppe verlassen
        accept(s);
        return true;
      } catch (err) {
        fail(err);
        // Ein abgelehnter Zug heißt oft: Der Stand hier ist veraltet (eine Live-Nachricht ging verloren).
        if (!err.offline && err.status !== 401 && err.status !== 403 && err.status !== 404) refresh();
        return false;
      }
    },
    [accept, code, fail, goHome, refresh],
  );

  const onAction = useCallback((type, data) => send({ t: 'action', type, data }), [send]);

  // Live-Updates: Supabase Realtime sagt Bescheid, wenn sich etwas geändert hat.
  // Ohne Supabase (lokaler Testmodus) wird jede Sekunde nachgefragt.
  useEffect(() => {
    versionRef.current = -1;
    refresh();
    const supabase = getSupabase();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);

    if (!supabase) {
      const timer = setInterval(refresh, 1000);
      const stopLive = relay(live, code);
      return () => {
        clearInterval(timer);
        stopLive();
        document.removeEventListener('visibilitychange', onVisible);
      };
    }

    // Sicherheitsnetz: Geht eine Realtime-Nachricht verloren, bliebe sonst der alte Stand stehen (man ist dran,
    // sieht es aber nicht, und nichts lässt sich drücken). Deshalb auch ab und zu nachfragen, solange sichtbar,
    // und wenn das Netz zurückkommt oder die Seite aus dem Zwischenspeicher wieder auftaucht (iPhone).
    const poll = setInterval(() => document.visibilityState === 'visible' && refresh(), 15000);
    window.addEventListener('online', refresh);
    window.addEventListener('pageshow', refresh);

    let joined = false;
    const channel = supabase.channel(`room:${code}`, { config: { presence: { key: user.id } } });
    channel
      .on('broadcast', { event: 'update' }, ({ payload }) => {
        if (!(payload?.version <= versionRef.current)) refresh();
      })
      .on('broadcast', { event: 'live' }, ({ payload }) => live.receive(payload))
      .on('presence', { event: 'sync' }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        joined = status === 'SUBSCRIBED';
        if (status === 'SUBSCRIBED') {
          setConnected(true);
          channel.track({ since: Date.now() });
          refresh(); // falls während der Verbindungspause etwas passiert ist
        } else if (status !== 'CLOSED') {
          setConnected(false);
        }
      });
    // Live-Nachrichten der Spiele direkt an die anderen Browser (ohne Verbindung: verwerfen, nicht nachschicken)
    const stopLive = live.use((payload) => {
      if (joined) channel.send({ type: 'broadcast', event: 'live', payload });
    });

    return () => {
      stopLive();
      clearInterval(poll);
      window.removeEventListener('online', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
      setOnline(null);
    };
  }, [code, refresh, user.id, live]);

  const unfriend = async () => {
    const other = snap.players.find((p) => p.id !== user.id);
    if (!confirm(`Freundschaft mit ${other?.name} beenden? Euer Spielzimmer mit Punkten und Verlauf wird gelöscht.`))
      return;
    try {
      await account({ t: 'friend-remove', room: code });
      goHome();
    } catch (err) {
      showToast(err.message);
    }
  };

  // Eine Reaktion steht gut zwei Sekunden neben dem Namen (eine neuere ersetzt sie).
  const onReact = useCallback((from, face) => {
    const key = `${Date.now()}-${Math.random()}`;
    setRecent((r) => ({ ...r, [from]: { face, key } }));
    setTimeout(() => setRecent((r) => (r[from]?.key === key ? { ...r, [from]: null } : r)), 2600);
  }, []);
  const reactions = useReactions({ live, players: snap?.players ?? [], me: snap?.me, onShow: onReact });
  // War die Partie beim ersten Anblick schon vorbei? Sonst kommt das Ergebnis erst nach dem Höhepunkt des Spiels.
  const endedAtFirstSight = useRef(new Map());
  const partie = snap?.game?.started;
  if (partie && !endedAtFirstSight.current.has(partie)) endedAtFirstSight.current.set(partie, Boolean(snap.game.result));
  const lateResult = Boolean(snap?.game?.result) && endedAtFirstSight.current.get(partie) === false;

  const leave = () => {
    if (confirm(`Gruppe „${snap.group.name}“ verlassen? Deine Punkte in der Gruppe sind dann weg.`)) send({ t: 'group-leave' });
  };

  const back = (
    <button className="link back" id="back" onClick={goHome}>
      Startseite
    </button>
  );

  if (!snap) {
    return (
      <div className="room-loading">
        {back}
        <p className="muted">Lädt …</p>
      </div>
    );
  }

  // Dieses Konto ist der Bildschirm der Gruppe: große Anzeige ohne Eingaben (components/Screen.js)
  if (snap.role === 'screen') {
    return (
      <>
        <Screen snap={snap} code={code} now={now} refresh={refresh} live={live} reactions={reactions} send={send} goHome={goHome} online={online} />
        <ConnectionNote show={!connected} />
      </>
    );
  }

  const players = snap.players.map(({ id, name }) => ({ id, name }));

  return (
    <>
      <div className={`room ${snap.game ? '' : 'room-lobby breit'}`}>
        <aside className="side">
          {back}
          {snap.group && (
            <Fit as="h1" className="room-name" max="var(--name-max)">
              {snap.group.name}
            </Fit>
          )}
          <Scoreboard snap={snap} online={online} recent={recent} />
          {snap.screen && snap.game && (
            <p className="board-screen" id="board-screen">
              Bildschirm: <span className="board-screen-name">{snap.screen.name}</span>
              {online && !online.has(snap.screen.id) && <span className="team-away">gerade nicht da</span>}
            </p>
          )}
          <ReactionDock reactions={reactions} />
        </aside>

        {snap.game ? (
          <div id="game-wrap">
            <div className="game-head">
              <h2 className="game-title">{snap.game.name}</h2>
              <button id="to-lobby" className="link" onClick={() => send({ t: 'lobby' })}>
                Anderes Spiel
              </button>
            </div>
            {snap.game.result && <Result result={snap.game.result} players={players} send={send} late={lateResult} />}
            <GameView
              game={snap.game}
              players={players}
              me={snap.me}
              room={code}
              now={now}
              onAction={onAction}
              onRefresh={refresh}
              live={live}
              screen={snap.screen?.mode === 'spiel' ? snap.screen : null}
            />
          </div>
        ) : (
          <Lobby snap={snap} send={send} unfriend={unfriend} leave={leave} showToast={showToast} />
        )}
      </div>
      <Reactions reactions={reactions} />
      <ConnectionNote show={!connected} />
    </>
  );
}

// Anzeigetafel: Namen und gewonnene Spiele in den Spielerfarben, in der Plakatschrift. Zu zweit am Handy eine
// Zeile über die ganze Breite (ANNA 7:5 BEN), sonst eine Zeile pro Person. Die Größe folgt aus der Länge der
// Namen (--zeile, --reihe, siehe Fit in Plakatwand.js). Unter jedem Namen eine feste Zeile: du, Reaktion, Abwesenheit.
function Scoreboard({ snap, online, recent = {} }) {
  const { players } = snap;
  const duel = players.length === 2;
  const breite = players.map((p) => [plakatBreite(p.name), plakatBreite(String(p.score))]);
  const zeile = breite.reduce((a, [n, s]) => a + n + s, 0) + 1.25;
  const reihe = Math.max(...breite.map(([n, s]) => n + Math.max(s, 0.9))) + 0.3;
  const dots = players.some((p) => mitPunkten(p.name));
  return (
    <div className="scoreboard-box">
      <ul
        className={`scoreboard ${duel ? 'duel' : 'many'} ${dots ? 'dots' : ''}`}
        aria-label="Gewonnene Spiele"
        style={{ '--zeile': zeile.toFixed(2), '--reihe': reihe.toFixed(2) }}
      >
        {players.map((p) => {
          const away = online && !online.has(p.id);
          return (
            <li className="team" key={p.id} style={{ '--c': playerColor(players, p.id) }}>
              <span className="team-name">{p.name}</span>
              <span className="team-score">{p.score}</span>
              <span className="team-note">
                {p.id === snap.me && <span>du</span>}
                {away && <span>gerade nicht da</span>}
                {recent[p.id] && <Mark id={recent[p.id].face} key={recent[p.id].key} className="team-react" />}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Ergebnis: steht unten fest über dem Spiel, statt das Spielfeld nach unten zu schieben (globals.css, .result)
function Result({ result, players, send, late }) {
  const single = result.winners?.length === 1 ? result.winners[0] : null;
  return (
    <div id="result" className={`result ${late ? 'late' : ''}`} style={{ '--c': single ? playerColor(players, single) : 'var(--ink)' }}>
      <p className="result-text">
        {result.text ?? 'Spiel vorbei.'}
      </p>
      <div className="row result-actions">
        <button className="btn primary" data-cmd="restart" onClick={() => send({ t: 'restart' })}>
          Nochmal
        </button>
        <button className="btn" data-cmd="lobby" onClick={() => send({ t: 'lobby' })}>
          Anderes Spiel
        </button>
      </div>
    </div>
  );
}

// Ohne Spiel: die Plakatwand, daneben (am Handy darunter) Verlauf und Einstellungen des Zimmers
function Lobby({ snap, send, unfriend, leave, showToast }) {
  const n = snap.players.length; // wer mitspielt (ohne Bildschirm)
  const [open, setOpen] = useState(null); // geöffnetes Plakat: { id, from }
  const [edit, setEdit] = useState(null); // Gruppe: 'add' | 'rename' | null
  const [values, setValues] = useState({});
  const members = snap.players.length + (snap.screen ? 1 : 0);
  const games = useMemo(
    () =>
      snap.games.map((g) => {
        const [min, max] = g.players;
        return { ...g, sperre: n < min ? `Braucht ${countWord(min)} Spieler` : n > max ? `Höchstens ${countWord(max)} Spieler` : null };
      }),
    [snap.games, n],
  );
  const verlauf = (snap.history ?? []).map((r) => r.game_id).join(' ');
  const recent = useMemo(() => [...new Set(verlauf.split(' '))].filter(Boolean).slice(0, 4), [verlauf]);
  const game = open && games.find((g) => g.id === open.id && !g.sperre);
  const last = game && snap.history?.find((r) => r.game_id === game.id);

  const openGame = (id, from) => {
    const g = games.find((x) => x.id === id);
    const before = snap.lastOptions?.[id];
    // Einstellungen (meta.options des Spiels), vorbelegt mit der letzten Wahl in diesem Zimmer
    setValues(
      Object.fromEntries((g.options ?? []).map((o) => [o.id, o.choices.some((c) => c.value === before?.[o.id]) ? before[o.id] : o.choices[0].value])),
    );
    setOpen({ id, from });
  };

  return (
    <div id="lobby">
      <Wand games={games} recent={recent} onOpen={openGame} />
      {game && (
        <PlakatOffen
          game={game}
          from={open.from}
          onClose={() => setOpen(null)}
          onStart={() => send({ t: 'choose', game: game.id, options: values })}
          fuss={last?.text ? `Zuletzt: ${last.text}` : null}
        >
          {game.options?.map((o) => (
            <Options key={o.id} name={`${game.id}-${o.id}`} option={o} value={values[o.id]} onChange={(v) => setValues((all) => ({ ...all, [o.id]: v }))} />
          ))}
        </PlakatOffen>
      )}

      <div className="lobby-mehr">
        {snap.history?.length > 0 && <History items={snap.history} />}
        {snap.group && members >= 3 && <ScreenPick snap={snap} send={send} />}

        {edit === 'add' && <AddMember snap={snap} send={send} close={() => setEdit(null)} showToast={showToast} />}
        {edit === 'rename' && <RenameGroup snap={snap} send={send} close={() => setEdit(null)} />}

        <div className="room-foot">
          {snap.group ? (
            <>
              {members < GROUP_MAX && (
                <button className="link" id="group-add" aria-expanded={edit === 'add'} onClick={() => setEdit(edit === 'add' ? null : 'add')}>
                  Freund dazuholen
                </button>
              )}
              <button className="link" id="group-rename" aria-expanded={edit === 'rename'} onClick={() => setEdit(edit === 'rename' ? null : 'rename')}>
                Umbenennen
              </button>
              <button className="link" id="group-leave" onClick={leave}>
                Gruppe verlassen
              </button>
            </>
          ) : (
            <button className="link" id="unfriend" onClick={unfriend}>
              Freundschaft beenden
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Gruppe: ein Mitglied als Bildschirm wählen. Es spielt nicht mit und zeigt alles groß, z.B. auf dem Fernseher.
function ScreenPick({ snap, send }) {
  const members = [...snap.players, ...(snap.screen ? [snap.screen] : [])];
  const [busy, setBusy] = useState(false);
  const change = async (e) => {
    setBusy(true);
    await send({ t: 'screen', user: e.target.value || null });
    setBusy(false);
  };
  return (
    <div className="screen-pick">
      <label htmlFor="screen-select">Bildschirm</label>
      <select id="screen-select" value={snap.screen?.id ?? ''} onChange={change} disabled={busy}>
        <option value="">Keiner</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.id === snap.me ? `${m.name} (du)` : m.name}
          </option>
        ))}
      </select>
      <p className="field-hint muted">
        {snap.screen
          ? 'Spielt nicht mit und zeigt alles groß, zum Beispiel auf dem Fernseher.'
          : members.length > 6
            ? 'Zu siebt ist einer der Bildschirm: Er spielt nicht mit und zeigt alles groß, zum Beispiel auf dem Fernseher.'
            : 'Ein Mitglied, das nicht mitspielt und alles groß zeigt, zum Beispiel ein Fernseher mit eigenem Konto.'}
      </p>
      {snap.screen && (
        <fieldset className="screen-mode">
          <legend className="label">Der Bildschirm zeigt im Spiel</legend>
          <div className="choices">
            {[
              ['spiel', 'Das Spielfeld groß, wo es eins gibt'],
              ['tafel', 'Nur die Punktetafel'],
            ].map(([mode, label]) => (
              <label key={mode} className="choice">
                <input
                  type="radio"
                  name="screen-mode"
                  value={mode}
                  checked={snap.screen.mode === mode}
                  disabled={busy}
                  onChange={async () => {
                    setBusy(true);
                    await send({ t: 'screen-mode', mode });
                    setBusy(false);
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

// Gruppe: eigene Freunde dazuholen (nur in der Lobby, die Liste kommt von der Startseite).
function AddMember({ snap, send, close, showToast }) {
  const [friends, setFriends] = useState(null);
  const [chosen, setChosen] = useState('');
  // nur neu laden, wenn sich die Mitglieder ändern (der Bildschirm ist auch Mitglied)
  const members = [...snap.players, ...(snap.screen ? [snap.screen] : [])].map((p) => p.id).join(' ');
  useEffect(() => {
    let live = true;
    account({ t: 'home' })
      .then((r) => {
        if (!live) return;
        const list = r.friends.map((f) => f.user).filter((u) => !members.split(' ').includes(u.id));
        setFriends(list);
        setChosen(list[0]?.id ?? '');
      })
      .catch((err) => showToast(err.message));
    return () => {
      live = false;
    };
  }, [members, showToast]);

  const submit = async (e) => {
    e.preventDefault();
    if (chosen && (await send({ t: 'group-add', user: chosen }))) close();
  };
  return (
    <form className="group-edit" onSubmit={submit}>
      <h2 className="section-title">Freund dazuholen</h2>
      {!friends ? (
        <p className="muted">Lädt …</p>
      ) : friends.length === 0 ? (
        <p className="empty">Alle deine Freunde sind schon in der Gruppe.</p>
      ) : (
        <>
          <label htmlFor="group-friend">Freund</label>
          <div className="row nowrap">
            <select id="group-friend" value={chosen} onChange={(e) => setChosen(e.target.value)}>
              {friends.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button className="btn">Dazuholen</button>
          </div>
        </>
      )}
    </form>
  );
}

function RenameGroup({ snap, send, close }) {
  const [name, setName] = useState(snap.group.name);
  const submit = async (e) => {
    e.preventDefault();
    if (await send({ t: 'group-rename', name })) close();
  };
  return (
    <form className="group-edit" onSubmit={submit}>
      <h2 className="section-title">Umbenennen</h2>
      <label htmlFor="group-new-name">Name der Gruppe</label>
      <div className="row nowrap">
        <input id="group-new-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required />
        <button className="btn">Speichern</button>
      </div>
    </form>
  );
}

// Eine Einstellung vor dem Start als Reihe von Feldern, eins ist gewählt
function Options({ name, option, value, onChange }) {
  return (
    <fieldset>
      <legend className="label">{option.label}</legend>
      <div className={`choices ${option.choices.length === 4 ? 'vier' : ''}`}>
        {option.choices.map((c) => (
          <label key={String(c.value)} className="choice">
            <input type="radio" name={name} checked={value === c.value} onChange={() => onChange(c.value)} />
            <span>{c.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function History({ items }) {
  const format = (iso) => {
    const d = new Date(iso);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  };
  return (
    <section className="history">
      <h2 className="section-title">Zuletzt gespielt</h2>
      <table>
        <tbody>
          {items.map((r, i) => (
            <tr key={i}>
              <td>
                <time dateTime={r.finished_at}>{format(r.finished_at)}</time>
              </td>
              <td>{r.game_name}</td>
              <td>{r.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function ConnectionNote({ show }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!show) return setVisible(false);
    const timer = setTimeout(() => setVisible(true), 1500); // kurze Aussetzer nicht anzeigen
    return () => clearTimeout(timer);
  }, [show]);
  return visible ? (
    <div className="conn" id="conn" role="status">
      Verbindung wird hergestellt
    </div>
  ) : null;
}
