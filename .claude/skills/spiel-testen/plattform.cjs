// Die Plattform in allen Größen ansehen (Skill „spiel-testen“): Startseite, Lobby mit Plakatwand, geöffnete
// Plakate aller Spiele, Unterseiten, Anmelden. Legt Konten mit kurzen und sehr langen Namen, Freundschaften, eine
// Gruppe zu sechst mit Bildschirm, Punkte und Verlauf an. Braucht einen laufenden Server im Testmodus.
//
//   node .claude/skills/spiel-testen/plattform.cjs <ordner> [auswahl …]
//   node …/plattform.cjs /tmp/…/shots start lobby gruppe        nur diese Ansichten (sonst alle)
//   node …/plattform.cjs /tmp/…/shots offen                      alle geöffneten Plakate
//   node …/plattform.cjs /tmp/…/shots menue baum                 Blätter aus dem Menü, Gewinnbaum
//   GROESSEN=320x640,1280x720 PORT=3100 node …                   nur diese Größen
// Ergebnis: <ordner>/<ansicht>.png (alle Größen nebeneinander) und Befunde (Überlauf, Überdeckung, abgeschnitten).

const path = require('node:path');
const fs = require('node:fs');
const { execSync } = require('node:child_process');
const { INSTALL, report } = require('./pruefung.cjs');
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  }
})();

const [out, ...only] = process.argv.slice(2);
const base = `http://localhost:${process.env.PORT ?? 3100}`;
const ALLE = ['320x640', '360x780', '375x667', '390x844', '430x932', '820x1180', '960x540', '1180x820', '1280x720', '1366x768', '1440x900', '1920x1080', '2560x1080'];
const TV = ALLE.map((x) => x.split('x').map(Number)).filter(([w, h]) => w >= 960 && w > h);
const sizes = (process.env.GROESSEN?.split(',') ?? ALLE).map((s) => s.split('x').map(Number));
const want = (name) => !only.length || only.includes(name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const nr = Math.floor(Math.random() * 9000) + 1000;
  const api = (page, url, body) =>
    page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(), [url, body]);
  const konto = async (name) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', deviceScaleFactor: 1, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    // 409: Name beim Anlegen schon vergeben (zweiter Lauf)
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('409') && errors.push(`${name}: ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await page.addInitScript(INSTALL);
    await page.goto(base);
    const signup = (username) => api(page, '/api/account', { t: 'signup', username, password: 'geheim12345' });
    let r = await signup(name);
    if (r.error) r = await signup((name = `${name.slice(0, 16)}${nr}`)); // Name schon vergeben (zweiter Lauf auf demselben Server)
    if (r.error) throw new Error(`${name}: ${r.error}`);
    return { page, id: r.user.id, name, do: (b) => api(page, '/api/account', b), room: (room, b) => api(page, '/api/room', { room, ...b }) };
  };

  // Eine Ansicht in allen Größen: Übersichtsblatt und Befunde
  const findings = [];
  const sheet = async (page, name, selector, { full = false, prepare, groessen = sizes } = {}) => {
    const shots = [];
    for (const [w, h] of groessen) {
      await page.setViewportSize({ width: w, height: h });
      if (prepare) await prepare(w, h);
      await sleep(120);
      for (const msg of await page.evaluate((s) => window.audit(s), selector)) if (!(['.offen', '#verlauf', '#zimmer'].includes(selector) && msg.includes('div#reactions.react'))) findings.push({ step: name, msg, size: `${w}x${h}` });
      const tall = full ? await page.evaluate(() => document.documentElement.scrollHeight) : h;
      shots.push([w, Math.min(tall, 2600), (await page.screenshot({ fullPage: full, clip: full ? { x: 0, y: 0, width: w, height: Math.min(tall, 2600) } : undefined })).toString('base64')]);
    }
    const blatt = await browser.newPage({ viewport: { width: 2000, height: 800 } });
    await blatt.setContent(
      `<body style="margin:8px;background:#7a7a7a;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;font:12px sans-serif">${shots
        .map(([w, h, b]) => `<div>${w}<br><img style="display:block;width:${w < 880 ? 300 : 640}px" src="data:image/png;base64,${b}"></div>`)
        .join('')}`,
    );
    await blatt.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
    await blatt.close();
  };

  const [anna, ben, cem, lang, bo, tv] = await Promise.all(
    ['Anna', 'Ben', 'Örjan', 'Maximiliane_von_Berg', 'Kim', 'Fernseher'].map(konto),
  );
  if (want('anmelden')) {
    const p = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
    await p.addInitScript(INSTALL);
    await p.goto(base);
    await p.waitForSelector('#username');
    await p.click('#tab-signup');
    await sheet(p, 'anmelden', '.start');
  }
  await anna.page.reload();
  if (want('leer')) {
    await anna.page.waitForSelector('#first-friend');
    await sheet(anna.page, 'leer', '.home');
  }
  const { inviteCode } = await anna.do({ t: 'home' });
  for (const k of [ben, cem, lang, bo, tv]) await k.do({ t: 'friend-invite', code: inviteCode });
  const { friends } = await anna.do({ t: 'home' });
  const zimmer = (k) => friends.find((f) => f.user.id === k.id).room;
  const ids = [anna, ben, cem, lang, bo, tv].map((k) => k.id);
  const gruppe = (await anna.do({ t: 'group-create', name: 'Sonntagsrunde', members: ids.slice(1) })).room;
  await anna.room(gruppe, { t: 'screen', user: tv.id });
  // Dreierzug zu Ende spielen: gibt Punkte und Verlauf
  const partie = async (a, b, room, zurueck = true) => {
    let s = await a.room(room, { t: 'choose', game: 'tic-tac-toe', options: {} });
    for (let i = 0; i < 9 && !s.game.result; i++) {
      for (const k of [a, b]) {
        const r = await k.room(room, { t: 'state' });
        if (r.game.result || r.game.view.turn !== k.id) continue;
        const cell = r.game.view.board.findIndex((c) => !c);
        s = await k.room(room, { t: 'action', type: 'setzen', data: cell });
        if (s.error) throw new Error(s.error);
      }
      s = await a.room(room, { t: 'state' });
    }
    if (zurueck) await a.room(room, { t: 'lobby' });
  };
  for (let i = 0; i < 4; i++) await partie(anna, ben, zimmer(ben));
  await partie(anna, lang, zimmer(lang));
  const fremd = await konto('Zoe');
  await fremd.do({ t: 'friend-add', username: anna.name });

  const go = async (query, sel) => {
    await anna.page.goto(`${base}/${query}`);
    await anna.page.waitForSelector(sel);
    await anna.page.evaluate(() => document.fonts.ready);
  };

  if (want('lobby')) {
    await go(`?raum=${zimmer(ben)}`, '.wand');
    await sheet(anna.page, 'lobby', '.room', { full: true });
    await go(`?raum=${zimmer(lang)}`, '.wand');
    await sheet(anna.page, 'lobby-lang', '.room');
  }
  if (want('gruppe')) {
    await go(`?raum=${gruppe}`, '.wand');
    await sheet(anna.page, 'gruppe', '.room', { full: true });
  }
  // Blätter aus dem Menü: Verlauf und Einstellungen
  if (want('menue')) {
    for (const [name, room, knopf, sel] of [['menue-verlauf', zimmer(ben), '#menu-verlauf', '#verlauf'], ['menue-mehr', zimmer(ben), '#menu-zimmer', '#zimmer'], ['menue-gruppe', gruppe, '#menu-zimmer', '#zimmer']]) {
      await go(`?raum=${room}`, '.wand');
      await anna.page.click(knopf);
      await anna.page.waitForSelector(sel);
      await sheet(anna.page, name, sel);
    }
  }
  // Gewinnbaum: Auswahl, Ziehung zu Beginn und mittendrin, Spiel, Ergebnis, Gesamtsieg (Zustand vorgetäuscht)
  if (want('baum')) {
    await go(`?raum=${gruppe}`, '.wand');
    await anna.page.click('#baum-oeffnen');
    await anna.page.waitForSelector('.baum-offen');
    await sheet(anna.page, 'baum-auswahl', '.offen');
    const alle = (await anna.room(gruppe, { t: 'state' })).games.map((g) => g.id);
    await anna.room(gruppe, { t: 'baum-start', anzahl: 5, spiele: alle });
    const vor = { baum: null, game: undefined };
    const faelschen = async (k) => {
      await k.page.route('**/api/room', async (route) => {
        const r = await route.fetch();
        const j = await r.json();
        if (j.baum && vor.baum) j.baum = { ...j.baum, ...vor.baum(j.players.map((p) => p.id)) };
        await route.fulfill({ response: r, json: j });
      });
    };
    await faelschen(anna);
    await faelschen(tv);
    const NAMEN = ['Rauswurf', 'Reihenweise', 'Typisch ich', 'Merkwürdig', 'Faustrecht', 'Restlos'];
    const runde = (i, winners, stechen = false) => ({ id: 'cabo', name: NAMEN[i], punkte: stechen ? 1 : i + 1, stechen, winners });
    const staende = {
      anfang: null,
      mitte: (p) => ({ naechstes: 'mensch-aergere-dich-nicht', runden: [runde(0, [p[0]]), runde(1, [p[3]]), runde(2, [p[1], p[2]])] }),
      stechen: (p) => ({ naechstes: 'qwixx', runden: [runde(0, [p[0]]), runde(1, [p[3]]), runde(2, []), runde(3, [p[0]]), runde(4, [p[1], p[4]])] }),
      ende: (p) => ({ runden: [runde(0, [p[0]]), runde(1, [p[3]]), runde(2, [p[1], p[2]]), runde(3, [p[3]]), runde(4, [p[4]])], ergebnis: { winners: [p[3]], text: 'Maximiliane_von_Berg gewinnt den Gewinnbaum mit sechs Punkten.' } }),
    };
    for (const [name, f] of Object.entries(staende)) {
      vor.baum = f;
      await go(`?raum=${gruppe}`, name === 'ende' ? '.baum-sieger' : '.zieh.fertig');
      await sheet(anna.page, `baum-${name}`, '.room', { full: true });
      await tv.page.goto(`${base}/?raum=${gruppe}`);
      await tv.page.waitForSelector(name === 'ende' ? '.baum-sieger' : '.zieh.fertig');
      await sheet(tv.page, `baum-tv-${name}`, '.tv', { groessen: TV });
    }
    await anna.page.unroute('**/api/room');
    await tv.page.unroute('**/api/room');
    await anna.room(gruppe, { t: 'baum-ende' });
  }
  const spiele = (await anna.room(zimmer(ben), { t: 'state' })).games;
  for (const g of spiele) {
    if (!want('offen') && !only.includes(g.id)) continue;
    if (g.zahlen && !g.zahlen.includes(2)) continue; // hier sind nur zwei, das Plakat ist gesperrt
    await go(`?raum=${zimmer(ben)}`, '.wand');
    await anna.page.click(`[data-game="${g.id}"]`);
    await anna.page.waitForSelector('.offen-art svg');
    await sheet(anna.page, `offen-${g.id}`, '.offen');
  }
  // Angefangene Partien: Startseite mit „Du bist dran“
  await ben.room(zimmer(ben), { t: 'choose', game: 'kennst-du-mich', options: {} });
  await anna.room(zimmer(bo), { t: 'choose', game: 'schiffe-versenken', options: {} });
  await anna.room(gruppe, { t: 'choose', game: 'mensch-aergere-dich-nicht', options: {} });
  if (want('start')) {
    await go('', '.kacheln');
    await sheet(anna.page, 'start', '.home', { full: true });
  }
  if (want('spiel')) {
    await go(`?raum=${zimmer(ben)}`, '#game > *');
    await sheet(anna.page, 'spiel', '.side');
    await go(`?raum=${gruppe}`, '#game > *');
    await sheet(anna.page, 'spiel-gruppe', '.side');
    // Ergebnis: die Leiste unten neben dem Reaktionsknopf
    await partie(anna, cem, zimmer(cem), false);
    await go(`?raum=${zimmer(cem)}`, '#result');
    await sleep(1600);
    await sheet(anna.page, 'spiel-ergebnis', '.room');
  }
  if (want('unterseiten')) {
    for (const [seite, sel] of [['freunde', '#friends-page .manage-row'], ['gruppe', '#group-create'], ['benachrichtigungen', '#notify-page section'], ['hai', '#hai-page fieldset'], ['tagesbild', '#tagesbild-page .page-title']]) {
      await go(`?seite=${seite}`, sel);
      await sheet(anna.page, `seite-${seite}`, '.page', { full: true });
    }
  }
  if (want('fernseher')) {
    // die Startkarte steht nur gut drei Sekunden: für jede Größe eine neue Partie
    await anna.room(gruppe, { t: 'lobby' });
    await tv.page.goto(`${base}/?raum=${gruppe}`);
    await tv.page.waitForSelector('.tv-lobby');
    await sheet(tv.page, 'fernseher-start', '.tv-start', {
      groessen: TV,
      prepare: async () => {
        await anna.room(gruppe, { t: 'lobby' });
        await tv.page.waitForSelector('.tv-lobby');
        await anna.room(gruppe, { t: 'choose', game: 'mensch-aergere-dich-nicht', options: {} });
        await tv.page.waitForSelector('.tv-start .plakat');
      },
    });
    await tv.page.waitForSelector('.tv-start', { state: 'detached' });
    await sheet(tv.page, 'fernseher-spiel', '.tv-head', { groessen: TV });
    await anna.room(gruppe, { t: 'lobby' });
    await tv.page.waitForSelector('.tv-lobby');
    await sheet(tv.page, 'fernseher-lobby', '.tv', { groessen: TV });
    // Verlauf vorgetäuscht: Eine Partie zu fünft zu Ende zu spielen dauert hier zu lange
    await tv.page.route('**/api/room', async (route) => {
      const r = await route.fetch();
      const j = await r.json();
      j.history = Array.from({ length: 6 }, (_, i) => ({ finished_at: new Date(Date.now() - i * 9e7).toISOString(), game_name: ['Rauswurf', 'Kunstkritik'][i % 2], text: 'Maximiliane_von_Berg gewinnt mit zweihundertvierundachtzig Punkten.' }));
      await route.fulfill({ response: r, json: j });
    });
    await tv.page.reload();
    await tv.page.waitForSelector('.tv-history');
    await sheet(tv.page, 'fernseher-verlauf', '.tv', { groessen: TV });
  }
  console.log(report(findings) || 'keine Befunde');
  if (errors.length) console.log('Fehler:', [...new Set(errors)].join('\n'));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
