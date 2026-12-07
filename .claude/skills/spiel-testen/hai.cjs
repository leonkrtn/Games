// Der Hai in allen Größen (Skill „spiel-testen“): zwei Konten mit langen Namen, ein Hai mit langem Namen, dann
// Räume (Küche mit Essen, Bad beim Putzen, Schlafzimmer mit Kleiderschrank, Nickerchen, Nacht, Spielzimmer),
// Schatztauchen, Minispiele mit Ergebnis, Laden, Weltkarte, weggeschwommen und die Startseite. Tageszeit und Werte
// werden in den Antworten von /api/hai vorgetäuscht (`fake`), Züge gehen echt an den Server.
// Server im Testmodus auf Port 3100 (siehe SKILL.md). Befunde aus pruefung.cjs und ein Übersichtsblatt pro Phase.
//
//   node .claude/skills/spiel-testen/hai.cjs <ausgabe-ordner> [phase,phase]
const fs = require('fs');
const { SIZES, INSTALL, report } = require('/home/user/Games/.claude/skills/spiel-testen/pruefung.cjs');
const { loadPlaywright, sleep } = require('/home/user/Games/.claude/skills/spiel-testen/zwei-spieler.cjs');
const base = 'http://localhost:3100';
const OUT = process.argv[2] ?? '/tmp/hai-groessen';
const only = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
const sizes = [...SIZES.handy, ...SIZES.pc, [1920, 1080, 'Full HD']];
const DAY = Date.UTC(2026, 9, 7, 11, 0); // 13 Uhr in Berlin
const NIGHT = Date.UTC(2026, 9, 7, 21, 40);
async function api(page, url, body) {
  return page.evaluate(async ([url, body]) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); }, [url, body]);
}
(async () => {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const errors = [];
  const findings = [];
  const sfx = String(Date.now() % 1000).padStart(3, '0');
  const acc = {};
  for (const [k, name] of [['A', 'Maximilian_Alexa' + sfx + '1'], ['B', 'Konstantin_Fried' + sfx + '2']]) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
    const page = await ctx.newPage();
    await page.goto(base);
    const r = await api(page, '/api/account', { t: 'signup', username: name, password: 'geheim12345' });
    if (r.error) throw new Error(r.error);
    acc[k] = { page, ctx, name, id: r.user.id };
  }
  const { inviteCode } = await api(acc.A.page, '/api/account', { t: 'home' });
  await api(acc.B.page, '/api/account', { t: 'friend-invite', code: inviteCode });
  const ad = await api(acc.A.page, '/api/hai', { t: 'adopt', friend: acc.B.id, name: 'Kapitän Flossbär' });
  const room = ad.room;
  const hai = (k, m) => api(acc[k].page, '/api/hai', { ...m, room });
  // Münzen, Stufe und Rekorde: ein paar Runden Minispiele, dann einkaufen
  for (const [k, g, s] of [['A', 'memory', 190], ['B', 'memory', 150], ['A', 'futter', 80], ['B', 'futter', 120], ['A', 'koralle', 14], ['B', 'blubber', 900]]) await hai(k, { t: 'minispiel', game: g, score: s });
  for (const item of ['partyhut', 'schal', 'kuchen', 'trank']) await hai('A', { t: 'kaufen', item });
  await hai('A', { t: 'anziehen', slot: 'kopf', item: 'partyhut' });

  let fake = {};
  const t0 = Date.now();
  let watchers = [];
  async function watch(k, { path = '/?seite=hai', raum = 'kueche', list = sizes } = {}) {
    for (const w of watchers) await w.ctx.close();
    watchers = [];
    const cookies = await acc[k].ctx.cookies();
    for (const [w, h, label] of list) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 900 });
      await ctx.addCookies(cookies);
      await ctx.addInitScript(INSTALL);
      await ctx.addInitScript((r) => localStorage.setItem('spielzimmer.hai.raum', r), raum);
      await ctx.route('**/api/hai', async (route) => {
        const res = await route.fetch();
        const r = await res.json();
        if (r.hai) {
          r.now = (fake.at ?? DAY) + (Date.now() - t0);
          r.hai.at = r.now;
          Object.assign(r.hai.need, fake.need ?? {});
          if ('schlaf' in fake) r.hai.schlaf = fake.schlaf;
          if (fake.away) r.hai.away = { since: r.now - 3600e3, back: r.now + 9 * 3600e3 };
        }
        await route.fulfill({ response: res, json: r });
      });
      const page = await ctx.newPage();
      const size = `${w}×${h} ${label}`;
      page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
      await page.goto(base + path);
      watchers.push({ ctx, page, size, w });
    }
    await sleep(2500);
    await mark();
  }
  const mark = async () => {
    for (const w of watchers) await w.page.evaluate(() => { window.shifts.splice(0); window.mark(); });
  };
  const each = async (fn) => Promise.all(watchers.map((w) => fn(w.page, w).catch((e) => errors.push(`${w.size}: ${e.message.split('\n')[0]}`))));
  async function shoot(step, root = '#hai-page', { wait = 2500, shifts = true, full = true } = {}) {
    if (only && !only.split(',').includes(step)) { await sleep(300); await mark(); return; }
    await sleep(wait);
    const files = [];
    for (const w of watchers) {
      const sh = await w.page.evaluate(() => window.shifts.splice(0));
      if (shifts) for (const s of sh) findings.push({ size: w.size, step, msg: `verschoben (${s.dx}, ${s.dy}): ${s.node}` });
      for (const msg of await w.page.evaluate((r) => window.audit(r), root)) findings.push({ size: w.size, step, msg });
      const f = `${OUT}/${step}-${w.size.split(' ')[0]}.png`;
      await w.page.screenshot({ path: f, fullPage: full });
      files.push([f, w.size]);
      await w.page.evaluate(() => new Promise((r) => setTimeout(r, 150)));
      await w.page.evaluate(() => { window.shifts.splice(0); window.mark(); });
    }
    const cells = files.map(([f, size]) => `<figure style="margin:0;display:grid;gap:4px;align-content:start"><figcaption style="font:600 13px sans-serif">${size}</figcaption><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="display:block;width:${parseInt(size) >= 900 ? 330 : 200}px;border:1px solid #999"></figure>`).join('');
    const p = await browser.newPage({ viewport: { width: 2000, height: 400 } });
    await p.setContent(`<body style="margin:12px;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;background:#eee">${cells}</body>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${OUT}/blatt-${step}.png`, fullPage: true });
    await p.close();
    console.log('Blatt', step);
  }

  // Küche am Tag, mit Hunger; Essen aufklappen
  fake = { need: { essen: 24, trinken: 50, sauber: 60 } };
  await watch('A');
  await shoot('kueche');
  await each((p) => p.click('[data-tool=essen]'));
  await shoot('kueche-essen');
  // Bad: schmutzig, Putzen
  fake = { need: { sauber: 20 } };
  await watch('A', { raum: 'bad' });
  await shoot('bad');
  await each((p) => p.click('[data-tool=putzen]'));
  await shoot('bad-putzen');
  // Schlafzimmer: Kleiderschrank und Tapeten
  fake = { need: { energie: 40 } };
  await watch('A', { raum: 'schlaf' });
  await shoot('schlaf');
  await each((p) => p.click('[data-tool=kleider]'));
  await shoot('schlaf-kleider');
  await each((p) => p.click('[data-tool=tapete]'));
  await shoot('schlaf-tapete');
  fake = { need: { energie: 40 }, schlaf: { since: DAY, by: acc.A.id } };
  await watch('A', { raum: 'schlaf' });
  await shoot('nickerchen');
  fake = { at: NIGHT };
  await watch('A', { raum: 'schlaf' });
  await shoot('nacht');
  // Spielzimmer mit Spielen und Schatztauchen
  fake = {};
  await watch('A', { raum: 'spiel' });
  await shoot('spiel');
  await hai('A', { t: 'schatz-start' });
  for (const [k, i] of [['A', 14], ['B', 20], ['A', 3]]) await hai(k, { t: 'schatz', i });
  await shoot('schatz', '#hai-page', { wait: 4000 });
  let s = await hai('B', { t: 'get' });
  for (let i = 0, who = 'B'; !s.hai.zusammen?.done && i < 36; i++) {
    if (s.hai.zusammen.dug.some((d) => d.i === i)) continue;
    s = await hai(who, { t: 'schatz', i });
    who = who === 'A' ? 'B' : 'A';
  }
  await shoot('schatz-ende', '#hai-page', { wait: 4000, shifts: false });
  // Minispiele im Vordergrund
  await each((p) => p.click('[data-game=memory]'));
  await sleep(1200);
  await each(async (p) => { for (let i = 0; i < 3; i++) { await p.click(`.hs-card >> nth=${i}`); await sleep(450); } });
  await shoot('memory', '#hai-play', { full: false });
  await each((p) => p.click('#hai-play-close'));
  await each((p) => p.click('[data-game=futter]'));
  await sleep(1200);
  await each((p) => p.click('.hs-start'));
  await shoot('futter', '#hai-play', { full: false, wait: 1500, shifts: false });
  await each((p) => p.click('#hai-play-close'));
  await each((p) => p.click('[data-game=blubber]'));
  await sleep(1200);
  await each((p) => p.click('.hs-start'));
  await shoot('blubber', '#hai-play', { full: false, wait: 1200, shifts: false });
  await each((p) => p.click('#hai-play-close'));
  // Jede Größe spielt eine Runde: Energie vortäuschen, damit alle das Spiel öffnen können (der Server lehnt die
  // letzten Ergebnisse dann als „zu müde“ ab, das zeigt auch den Fehlerweg)
  fake = { need: { energie: 100 } };
  await each((p) => p.reload());
  await sleep(2500);
  await each((p) => p.click('[data-game=koralle]'));
  await sleep(800);
  await each(async (p) => {
    await p.click('.hs-start');
    for (let i = 0; i < 80 && !(await p.$('.hai-result-card')); i++) {
      await sleep(300);
      if ((await p.$eval('.hs-koralle', (e) => e.dataset.phase).catch(() => '')) === 'tippen') await p.click('.hs-pad >> nth=1').catch(() => {});
    }
  });
  await shoot('koralle-ergebnis', '#hai-play', { full: false, wait: 1800, shifts: false });
  // Laden und Weltkarte
  await watch('A');
  await each((p) => p.click('#hai-tab-shop'));
  await shoot('laden');
  await each((p) => p.click('#hai-tab-world'));
  await shoot('welt', '#hai-page', { shifts: false });
  // Weggeschwommen
  fake = { away: true, need: { essen: 0, trinken: 0, sauber: 0 } };
  await watch('B');
  await shoot('weg');
  fake = {};
  await watch('A', { path: '/' });
  await shoot('startseite', '.home', { shifts: false });
  console.log(report(findings) || 'keine Befunde');
  console.log('Fehler', [...new Set(errors)].slice(0, 20));
  await browser.close();
})();
