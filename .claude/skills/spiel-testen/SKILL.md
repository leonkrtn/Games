---
name: spiel-testen
description: Spiele im Spielzimmer gründlich testen, bevor sie online gehen. Spiellogik in Node simulieren (tausende Partien mit jeder Spielerzahl, Geheimnisse in view, jede Partie endet), mit zwei bis sechs Konten im echten Browser spielen (Handy-Breite, Desktop, ohne Bewegung, dazu ein Fernseher als Bildschirm der Gruppe), jede Ansicht in allen gängigen Handy- und Bildschirmgrößen mit Screenshots und automatischen Befunden prüfen (Überlauf, überdeckte Texte, verschobene Elemente), seltene Zustände im Prüfstand zeichnen, Bildschirmfotos ansehen und Finger-Gesten wie Ziehen prüfen. Laden, wenn ein neues Spiel fertig ist, ein Spiel geändert wurde oder ein Fehler gemeldet wird.
---

# Spiele testen

`npm run check` prüft nur, ob `setup` und `view` laufen. Ein Spiel ist erst getestet, wenn seine Logik
in vielen simulierten Partien hält und jemand es im Browser wirklich gespielt hat, auf Handy-Breite.

## 1. Logik simulieren (Node)

Die Spieldatei ist ein ES-Modul ohne Abhängigkeiten, sie lässt sich direkt importieren. Ein Skript in
den Scratchpad-Ordner schreiben (nicht ins Projekt):

```js
import * as G from '/home/user/Games/games/mein-spiel.js';
const players = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Ben' }];
// wie der Server: action auf einer Kopie, Rückgabewert oder veränderte Kopie ist der neue Zustand
const act = (s, player, type, data) => { const t = structuredClone(s); return G.action(t, { player, type, data }) ?? t; };
const throws = (fn, re) => { try { fn(); } catch (e) { if (re.test(e.message)) return; throw e; } throw new Error('kein Fehler: ' + re); };
```

Dann einige tausend Partien mit zufälligen, gültigen Zügen spielen, **mit jeder erlaubten Spielerzahl**
(`for (let n = min; n <= max; n++)`, Namen z.B. Ana, Ben, Cem, Dora, Emil, Fia), und nach jedem Zug prüfen:

- **Geheimnisse:** `G.view(s, id)` enthält nichts, was `id` nicht wissen darf (Handkarten, Stapel,
  Aufstellung des Gegners). Gezielt nach den geheimen Feldern suchen, nicht nach zufälligen
  Teilstrings des JSON (die treffen auch zufällig gleiche Werte).
- **Ende:** jede Partie endet nach einer Höchstzahl Züge, `state.result` ist gesetzt. (`waitingFor` des
  Spiels muss nach dem Ende nichts Besonderes liefern: Die Plattform fragt dann nicht mehr.)
- **Reihum:** jeder kommt dran (z.B. jeder zeichnet gleich oft), niemand, der schon raus ist.
- **Regeln:** ungültige Züge werfen einen verständlichen Satz (`throws(..., /ist dran/)`), doppelt
  gesendete Züge (gleicher `at`/`seq`) ändern nichts, Erhaltungsgrößen stimmen (z.B. Kartenzahl).
- **Texte:** keine Ziffern in Ergebnistexten (`!/\d/.test(text)`), `notices` gehen an die richtigen
  Spieler. Die Ergebnistexte aller Spielerzahlen einmal ausgeben und lesen (Gleichstand zu dritt, alle gleich).
- `JSON.stringify(state)` geht, und der Zustand bleibt klein.

Läuft eine Simulation länger als zwei Minuten, die Zahl der Partien senken; Tempo misst man mit
zwanzig Partien.

**Bestimmten Zufall erzwingen** (eine Sechs, ein Wurf, der schlägt): `Math.random` nur um den einen Zug ersetzen,
z.B. `Math.random = () => (wurf - 1) / 6 + 0.01; G.action(t, …); Math.random = original;`. So entstehen gezielte
`prev`/`view`-Paare für den Prüfstand. Beim Prüfstand mit `prev` ist das erste Zeichnen `game.first`: Der Auftakt
läuft mit, Einzelbilder des Wechsels deshalb erst nach gut einer Sekunde ansehen.

## 2. Im Browser spielen (zwei bis sechs Konten)

**Nicht mit `npm run dev` testen:** Next.js hängt dabei einen Block an `CLAUDE.md` an (falls doch
passiert: `git checkout CLAUDE.md`). Stattdessen der Production-Server im Testmodus (ohne
`.env.local` speichert er alles im Arbeitsspeicher):

```bash
npm run build && (npx next start -p 3100 > <scratchpad>/server.log 2>&1 &)
# beenden (pkill -f trifft auch die eigene Shell):
ps -eo pid,cmd | grep -E "next start|next-server" | grep -v grep | awk '{print $1}' | xargs -r kill
```

Nach jeder Änderung am Spiel neu bauen und den Server neu starten. Im frischen Container fehlt
`node_modules` (Build bricht mit „Cannot find package 'pg'“ ab): zuerst `npm ci`.

**Server neu starten:** `npx next start` startet einen zweiten Prozess (`next-server`); beendet man nur den ersten, läuft
der alte Stand weiter, der neue Server scheitert mit `EADDRINUSE`, und im Browser fehlt die ganze Seite
(„waiting for locator [data-game=…]“). Deshalb direkt `node node_modules/next/dist/bin/next start -p 3100` starten und
diese Prozessnummer merken.

**Supabase-Variablen in der Umgebung:** Steht `NEXT_PUBLIC_SUPABASE_URL` oder `SUPABASE_SERVICE_ROLE_KEY`
(bzw. `SUPABASE_SECRET_KEY`) in `env`, nimmt der Server die echte Datenbank statt des Testmodus (Fehler wie
„Could not find the table 'public.users'“, oder schlimmer: Testkonten landen in Produktion). Dann Bauen und
Starten ohne sie, auch das Bauen, denn `NEXT_PUBLIC_…` wird in den Browser-Code eingebaut:
`env -u NEXT_PUBLIC_SUPABASE_URL -u SUPABASE_SERVICE_ROLE_KEY -u SUPABASE_SECRET_KEY npm run build` und
genauso `env -u … npx next start -p 3100`.

`zwei-spieler.cjs` in diesem Ordner legt Konten an, befreundet sie und startet das Spiel. Mit
`players: 3` bis `6` gründet Anna eine Gruppe mit allen; `pages` enthält dann alle Seiten (Anna zuerst):

```js
const { start, sleep, touchDrag, pinch, center } = require('/home/user/Games/.claude/skills/spiel-testen/zwei-spieler.cjs');
const { browser, A, B, errors } = await start({ game: 'qwixx', options: ['Gemischt'] }); // 360 × 780, Touch
await A.click('[data-action="wuerfeln"]');
await A.screenshot({ path: '<scratchpad>/shots/01.png', fullPage: true });
console.log(errors);                                                     // Konsolenfehler beider Seiten
console.log(await A.evaluate(() => [document.documentElement.scrollWidth, innerWidth])); // gleich = kein seitliches Scrollen
await browser.close();

const { pages } = await start({ game: 'flip-7', players: 5 });           // Gruppe aus fünf Konten
for (const p of pages) { const b = await p.$('[data-action="ziehen"]'); if (b) await b.click(); }
```

- Mit mehreren Konten in einer Schleife auf jeder Seite einen passenden Knopf drücken; zufällig
  wählen (`$$` und ein zufälliges Element), sonst endet z.B. Faustrecht nie.

- **Ganze Partien** im Browser durchspielen lassen: Schleife, die auf der Seite, die dran ist, einen
  gültigen Knopf drückt, bis `#result` erscheint. B sieht Änderungen im Testmodus erst nach bis zu
  einer Sekunde.
- **Animationen ansehen:** Bildschirmfotos kurz nach einem Zug (60, 300, 1000 ms) zeigen Zwischenstände;
  jedes Foto mit dem Read-Werkzeug ansehen. Einmal mit `reduced: true` spielen: dann muss sofort der
  Endzustand dastehen. Mehrere Fotos auf einmal vergleichen: `nebeneinander.cjs` in diesem Ordner legt
  denselben Ausschnitt nebeneinander (`node nebeneinander.cjs aus.png 150:1050 a.png b.png c.png`).
  Eine kleine Stelle genau ansehen (Tür, Kante, Möbel): `node ausschnitt.cjs foto.png aus.png x y breite höhe`.
- **Rätsel durchspielen:** Die Ansicht enthält die Lösung nicht. Das Skript rechnet sie mit dem Löser des
  Spiels aus `snapshot.game.view` aus (Skill `raetsel`) und setzt dann auf jeder Seite die Figuren.
- **Fristen und mehrere Spieler:** Läuft eine Phase gegen die Uhr (Kunstkritik: dreißig Sekunden ab „Los“), die Gesten
  aller Seiten gleichzeitig ausführen (`Promise.all(pages.map(…))`), sonst ist die Zeit um, bevor die
  letzte Seite dran war. Vor jeder Runde auf die neue Phase warten (z.B. `.kk[data-phase="bewerten"]`),
  nicht nur auf ein Element, das es auch in der vorigen Phase schon gab.
- **Element-Handles werden ungültig,** wenn das Spiel neu zeichnet („not attached to the DOM“): lieber
  mit Selektoren klicken (`page.click('.chip >> nth=0')`). Kommt das bei Knöpfen vor, die ein Mensch drückt,
  ist es ein Fehler im Spiel (siehe CLAUDE.md, Knöpfe nicht bei jeder Änderung ersetzen).
- **Finger auf das Feld setzen:** Punkte für `touchPath` innerhalb der Fläche berechnen; ein Start daneben
  scrollt die Seite (richtig so) und sieht aus wie ein Fehler im Spiel.
- **Drei Größen:** 360 px (Handy), `width: 1000` (Desktop), und alles mit `fullPage: true` prüfen.
  Ein `fullPage`-Foto kann breiter sein als die Seite, wenn etwas gerade über den Rand ragt (z.B. am
  Anfang einer Animation), obwohl `overflow-x: clip` das Scrollen verhindert. Maßgeblich ist
  `scrollWidth === innerWidth`; trotzdem nachsehen, was da übersteht.
- Klicks von Playwright verweigern Elemente, die verdeckt sind („intercepts pointer events“). Das ist
  meist richtig: dann das Element anklicken, das ein Mensch trifft (z.B. das Schiff statt der Zelle
  darunter).

**Bildschirm (Fernseher):** `start({ game, players: 3, screen: true })` legt zusätzlich ein Konto „Fernseher“ an,
holt es in die Gruppe, wählt es als Bildschirm und gibt seine Seite als `tv` zurück (1280 × 720, ohne Touch;
`tvWidth`/`tvHeight` ändern das). `pages` enthält nur die Spieler. Zu prüfen: Der Fernseher zeigt nichts, was
einem Spieler einen Vorteil gibt (in Node: `screen()` gegen den Zustand halten, z.B. kein Wort vor dem letzten
„Los“), Züge vom Fernseher werden abgelehnt („Der Bildschirm spielt nicht mit.“), alles passt in 1280 × 720
ohne Scrollen, und Steuerung von den Handys (Kunstkritik: Zurück und Weiter am Ende) kommt auf allen Handys und
dem Fernseher gleich an. Live-Vorschauen (Strichprobe) mitten in einem langsamen Strich fotografieren:
`const p = touchPath(A, punkte, { steps: 8 }); await sleep(1600); await tv.screenshot(…); await p;`.

**Kamera und Mikrofon:** `start()` täuscht beides vor (grünes Testbild mit laufender Uhr, Piepton) und erlaubt es ohne
Nachfrage. `denied: true` startet ohne Geräte und prüft den Ersatzweg: `page.setInputFiles('.cam-none input', bild)` bzw.
„Ich kann gerade nicht aufnehmen“. `sound: true` erlaubt Ton ohne Tipp (Fernseher spielt selbst ab), ohne die Option sieht
man den Hinweis für gesperrten Ton. Das Kamerafenster hat `data-state` (`start | live | count | shot | none`), darauf warten:
`await p.waitForSelector('.cam[data-state="live"]')`. Zeitlimit prüfen: „Dreißig Sekunden“ wählen, Kamera öffnen, nichts tun;
nach gut dreißig Sekunden muss das Selfie da sein. Echte Geräte (Erlaubnis auf dem iPhone, Lautlos-Schalter, Klang der
umgedrehten Stimme) lassen sich so nicht prüfen, das dem Nutzer sagen.

**Beleg, dass Fotos gelöscht sind:** ids aus den Anfragen sammeln (`page.on('request')`, `/image\?id=([\w-]+)/`), nach „Anderes Spiel“
auf jeder Seite `fetch('/api/image?id=…')` aufrufen: vorher 200, danach 404 bei allen (die 404 stehen dann erwartet
unter den Konsolenfehlern).

Mehrere Browser-Tests dürfen gleichzeitig laufen (die Kontonamen haben eine zufällige Endung): ein Skript pro Fall, mit `&`
und `wait` starten, das spart Minuten.

## 3. Prüfstand: seltene Zustände gezielt zeichnen

Manches kommt im echten Spiel selten oder erst spät (Sonderrunde, volle Hände, Endwertung zu sechst,
Gleichstand). `pruefstand.mjs` zeichnet ein Spiel mit einem selbst gebauten Zustand im Browser, ohne
Server und Konten, mit den echten Schriften und `globals.css` (Spiele, die reine Module aus `lib/` importieren, z.B. die
Malspiele, gehen auch):

```js
import * as G from '/home/user/Games/games/flip-7.js';
import { shot, close } from '/home/user/Games/.claude/skills/spiel-testen/pruefstand.mjs';
const players = ['Anna', 'Ben', 'Cem', 'Dora', 'Emil', 'Fiona'].map((name, i) => ({ id: 'p' + i, name }));
const s = G.setup(players, {});
s.hands.p1.cards = [1, 2, 4, 5, 7, 11, '+4', 'second', 'x2'];   // Zustand direkt setzen
console.log(await shot('flip-7', G, s, { me: 'p0', file: '<scratchpad>/shots/f7.png' }));
await close();
```

Mit `prev` (Zustand davor) wird erst dieser gezeichnet und dann der Wechsel animiert wie im Spiel;
`wait` bestimmt, wann das Foto entsteht. **Einzelbilder einer Animation** (Auftakt) aus einem einzigen
Aufruf nehmen, mit `wait: 0` und mehreren `page.screenshot` in `act`: Fotos aus getrennten `shot`-Aufrufen
sind zeitlich nicht vergleichbar, jede Seite braucht verschieden lange bis zum ersten Bild. `inspect` (eine Funktion) läuft danach in der Seite, ihr Ergebnis
steht in `seen`, z.B. Maße und Stile von Elementen, wenn auf dem Foto etwas fehlt:
`inspect: () => [...document.querySelectorAll('.zeile > *')].map((e) => [e.className, JSON.stringify(e.getBoundingClientRect())])`.
`act` (async, bekommt die Playwright-Seite) läuft vor dem Foto, z.B. `act: (page) => page.click('.fertig')`
für Zustände nach einem Tipp (Bestätigen-Texte, aufgeklappte Leisten, Großansichten); `width`/`height`
setzen die Fenstergröße.

**Schmale Textspalten automatisch finden** (Text neben einer Abbildung oder einem Knopf, der zu einer
schmalen Spalte zusammengedrückt wird): jede Ansicht in den iPhone-Breiten 320, 375, 390 und 430 zeichnen,
mit sechs langen Namen (z.B. „Maximilian Alexander“), und als `inspect` melden, was drei oder mehr Zeilen
hat und schmaler als 220 px ist, sowie alles, was über den rechten Rand ragt:

```js
inspect: () => [...document.querySelectorAll('#game *')].flatMap((el) => {
  const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  const lines = Math.round(r.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3));
  return [...(r.right > innerWidth + 1 ? [`Rand: ${el.className}`] : []),
          ...(text.length >= 8 && lines >= 3 && r.width < 220 ? [`schmal: ${el.className} ${Math.round(r.width)}px`] : [])];
}),
```

**Bildschirm im Prüfstand:** `present: true` zeichnet mit `screen()` und `present()` und großer Schrift wie am
Fernseher, dazu `width: 1280, height: 720`. Ob alles ohne Scrollen passt: `inspect: () => [document.documentElement.scrollHeight, innerHeight]`
(gleich = passt), mit der größten Spielerzahl. Eingebettete Instagram-Beiträge auch hier mit `before: (page) => routeInstagram(page, 'S')` umleiten. Ein Zustand mit z.B. `state.show = 3` zeigt eine bestimmte Tafel der
Vorstellung. `screen: { id: 'tv', name: 'Fernseher' }` gibt `render()` einen Bildschirm im Raum (`game.screen`),
z.B. für die Fernbedienung auf dem Handy. Fehlt etwas auf dem Foto, Breiten per `inspect` messen: Ein Bild,
das null breit ist, steckt meist mit Prozentbreite in einer Grid-Spalte `auto`.

Es gibt nur Chromium, kein WebKit: Für das iPhone mit `width: 390, height: 844, scale: 3` (bei `start`)
testen, Safari-Eigenheiten lassen sich so nicht prüfen.

Die Bilder sind Platzhalter (Töne ein kurzer Testton über `fileUrl`), also Bilder-Layouts zusätzlich
im echten Spiel ansehen. Den ersten Wurf zeigt `game.first`: Ein Auftakt mit vielen Karten kann beim Foto
noch laufen (dann `wait` erhöhen, oder es ist ein Hinweis, dass der Auftakt zu lang ist).

Der Prüfstand zeichnet im selben Rahmen wie das Spielzimmer: Spieler neben bzw. unter der Anzeigetafel (am PC so
breit wie echt), mit Ergebnisleiste unten; der Bildschirm mit Kopfzeile und Ergebnis darin.

## Alle Größen (Pflicht vor jedem Push)

Fehler in der Anzeige zeigen sich oft nur in einer Größe (Tafeln mit Lücke zum Stiel nur am Fernseher, Überlauf nur
auf 960 × 540) oder nur im Wechsel (ein Text kommt dazu und schiebt die Knöpfe weg). Deshalb jede Ansicht in allen
gängigen Größen ansehen: `SIZES` in `pruefung.cjs` (Handy 320 bis 430 breit, Bildschirm 960 × 540 bis 2560 × 1080 und
iPad quer). Die Prüfungen stehen in `pruefung.cjs` und laufen in beiden Werkzeugen gleich:

- **Bildschirm scrollt** (am Fernseher muss alles ohne Scrollen passen), **seitlich scrollbar**.
- **Text ragt aus seinem Kasten**, wird **abgeschnitten** (von einem Vorfahren mit `overflow`), ist **auf wenige Zeichen
  gekürzt** (Auslassungspunkte in einer zu schmalen Spalte), **sehr klein** oder steht **außerhalb des Fensters**.
- **Texte überdecken sich** (zwei Texte, die nicht ineinander stecken, liegen übereinander).
- **Spiel liegt über Ergebnis oder Reaktionsknopf** (`z-index` im Spiel).
- **verschoben (dx, dy)**: ein Element, das schon da war, ist gerutscht, weil etwas dazukam, wegfiel oder seine Größe
  änderte (Layout Instability API; Animationen mit `transform` zählen nicht, ein zentrierter Text, der nur wegen seines
  eigenen neuen Inhalts seitlich rückt, auch nicht). Erlaubt ist das nur beim Wechsel zu einem ganz neuen Abschnitt
  (Phasenwechsel). Wie man es vermeidet: CLAUDE.md, „Nichts verschieben“.

**Gebaute Zustände in allen Größen** (`series` im Prüfstand): eine Abfolge, wie sie im Spiel vorkommt (mit `G.action`
erzeugt, Zufall erzwingen siehe oben), jeder Schritt mit dem vorigen als `prev`. Für jeden Schritt ein Übersichtsblatt
mit allen Größen nebeneinander, dazu die Befunde:

```js
import { series, report, close } from '/home/user/Games/.claude/skills/spiel-testen/pruefstand.mjs';
const steps = [{ state: s0, label: 'start' }, { state: s1, label: 'wahl' }, …];      // lange Namen, sechs Spieler
const r = await series('kunstkritik', G, steps, { me: 'p1', sizes: 'handy', out: '<scratchpad>/shots/kk-handy' });
const t = await series('kunstkritik', G, steps, { present: true, out: '<scratchpad>/shots/kk-tv' }); // sizes: 'tv'
console.log(report([...r.findings, ...t.findings]));  // gleiche Befunde über mehrere Größen zusammengefasst
// r.sheets / t.sheets: Übersichtsblätter, jedes mit dem Read-Werkzeug ansehen
```

`wait` (Standard 1800 ms) muss länger sein als die längste Animation eines Schritts, sonst fotografiert es mitten darin.
Einen Zustand, der schon in `steps` liegt, nicht mehr ändern: `steps.push({ state: s })` und danach `s.turn = …` ändert
auch diesen Schritt. Vor jeder Änderung von Hand `s = structuredClone(s)` (`G.action` auf einer Kopie ist sicher).

**Einzelbilder einer Animation als Blatt** (Rutsche, Tausch, Funken): in `act` für den zweiten Schritt in festen Abständen
nur das Spielfeld fotografieren (`page.screenshot({ clip })` mit dem Rechteck von `.brett`, `clip` mit `scrollY`
rechnen) und die Bilder mit einem kleinen Skript zu einem Raster zusammensetzen (Python mit PIL, Ausschnitt um die
Stelle des Geschehens). So sieht man Reihenfolge und Zeitpunkte, etwa ob die geschlagene Figur erst fliegt, wenn die
andere ankommt.
Beispiel einer ganzen Partie als Abfolge (Wörter, Bilder, Noten, Auflösung, Vorstellung): Kunstkritik lässt sich mit
`G.action` von `setup` bis `epilogue` durchspielen; Bilder als Befehle mit kodierten Punkten (`encodePoints`).

**Im echten Spielzimmer mit Zufallszügen** (`groessen.cjs`, braucht den laufenden Server): legt die Konten an wie
`start()`, spielt reihum zufällige Züge (sichtbare Knöpfe mit `data-action`, Formulare mit Text, Striche auf einer
Malfläche) und schaut mit denselben Konten in allen Größen zu, die Spieler auf Handys, der Bildschirm auf allen
Fernsehern. Nach jeder Runde Befunde, alle paar Runden Fotos und Übersichtsblätter. Findet, was im Prüfstand fehlt:
die echte Plattform drumherum (Anzeigetafel, Ergebnisleiste, Kopfzeile am Fernseher) und Wechsel durch Züge der anderen.

```js
const { run } = require('/home/user/Games/.claude/skills/spiel-testen/groessen.cjs');
const r = await run({ game: 'flip-7', players: 6, options: ['Fünfzig Punkte'], rounds: 24, every: 8, out: '<scratchpad>/real/flip7' });
console.log(r.text, r.errors);   // r.sheets ansehen; r.log zeigt die letzten Züge (bleibt ein Spiel hängen?)
```

Kurze Einstellungen wählen (eine Runde, wenig Zeit), sonst dauert es. Der Zufall drückt nur Knöpfe mit `data-action`
und Formulare: Spiele mit eigenen Tipp-Handlern (Krimiplan, Kunstkritik, Strichprobe) oder Eingaben, die passen müssen,
kommen damit nicht weit (`r.log` bleibt leer). Dann die Abfolge im Prüfstand bauen (Beispiele: eine Partie Kunstkritik
mit Bildern und Noten, Strichprobe mit Wort, Strichen und Tipps). Was beim Laden rutscht (Schriften, Anmeldung,
Startkarte), zählt nicht.

Spiele, in denen man Karten oder Felder antippt (Merkwürdig: Karten merken, tauschen, ansehen), kommen mit `groessen.cjs` nicht über die erste Phase hinaus. Dann ein eigenes Skript mit `start()` schreiben: in einer Schleife für jede Seite die Phase lesen (`data-phase` am Spiel), die antippbaren Elemente sammeln (`.cb-card.can`) und die freien Knöpfe (`.cb-bar button:not(:disabled)`), passend zur Phase eins wählen, bis `#result` erscheint. Wichtig: auch Phasen bedenken, in denen es keinen freien Knopf gibt, nur antippbare Karten, sonst bleibt das Skript stehen und es sieht aus wie ein hängendes Spiel. Vorbild: `cabo-spielen.cjs` in diesem Ordner (Phase, Karten, Knöpfe, Zufall mit Gewichten, Fotos von Handy und Fernseher).

`series()` mit vielen Schritten, zwölf Größen und zwei Spielerzahlen dauert mit Animationen länger als zwanzig Minuten. Für Überlauf und Verschiebungen reicht `reduced: true` mit `wait: 380`: Dann ist ein Lauf mit neun Schritten in unter einer Minute fertig, und sechs Läufe (Spiel, Spielerzahl, `handy`/`tv`/`pc`) gehen gleichzeitig (`xargs -P 6`). Animationen danach im echten Browser ansehen. In einer Abfolge immer echte Übergänge nehmen: Setzt man nur `s.by` um, bleibt die Phase dieselbe, und das Spiel zeichnet die eigene Ansicht nicht neu (die Ansicht „du bist dran“ als eigenen Lauf mit nur diesem Schritt). Sonst nur die Schritte nehmen, die neue Ansichten zeigen, und jede Spielerzahl als eigenen Lauf im Hintergrund starten (Ausgabe direkt in eine Datei, nicht durch `tail`, sonst sieht man bis zum Ende nichts).

Lesen der Befunde: „Bildschirm scrollt: 870 > 720, unten: …“ nennt, was unten herausragt. „verschoben (dx, dy)“ mit
großem dy bei einem Phasenwechsel (anderer Abschnitt, Kopf blendet aus) ist erlaubt; dasselbe innerhalb einer Phase
nicht. Meldungen zu Rückseiten gedrehter Karten, zu Text nur für Vorleser und zu gewollt gekürzten Zeilen
(`-webkit-line-clamp`) filtert die Prüfung selbst, ebenso Text unter einer schwebenden Fläche mit eigenem Hintergrund
(Countdown über dem Wettlauf, Stempel über Karten: die Fläche liegt an der Stelle oben) und Elemente, die das Spiel
selbst bewegt: über ihren Inline-Style (`--x`/`--y` einer Figur) oder per FLIP (am Element oder einem Vorfahren läuft
eine Animation mit `transform`, z.B. Spielfelder, die den Platz tauschen). Was vorher oder nachher außerhalb des Fensters
lag, zählt auch nicht (die Rechtecke der API sind aufs Fenster beschnitten, ganzseitige Fotos täuschen sonst Sprünge vor). „Text ragt seitlich“ misst die Textzeilen selbst gegen den Kasten, ein gewollt überstehendes Kind (Strich
durch eine Zahl) zählt nicht.

Ganzseitige Fotos (`fullPage`, auf Handys) zeigen fest stehende Leisten (Ergebnis unten, Reaktionsknopf) dort, wo das
Fenster beim Foto endete, also mitten auf der Seite. Das ist ein Effekt des Fotos, kein Fehler.

## Uhrzeit und Zustände vortäuschen (abgefangene Antworten)

Was von der Tageszeit oder vergangenen Stunden abhängt (Hai schläft nachts, ist weggeschwommen, hat Hunger), lässt
sich im Browser nicht abwarten. Die Antwort des Servers abfangen, ändern und weiterreichen; die Seite rechnet dann
mit der vorgetäuschten Serverzeit (`now` in der Antwort, siehe `useHai` in `components/Hai.js`):

```js
await A.route('**/api/hai', async (route) => {
  const res = await route.fetch();
  const r = await res.json();
  if (r.hai) { r.now = Date.UTC(2026, 9, 7, 23, 30); r.hai.at = r.now; r.hai.need = { essen: 8, trinken: 20, sauber: 12 }; }
  await route.fulfill({ response: res, json: r });
});
await A.goto('http://localhost:3100/?seite=hai');
```

Vor dem nächsten Zustand `await A.unroute('**/api/hai')`. Echte Züge prüft das nicht (der Server rechnet mit seiner
Uhr), dafür die Regeln in Node mit festen Zeitpunkten simulieren (`advance(h, t)` in `lib/hai.js`). Ganzer Ablauf mit
zwei Konten: adoptieren (`/api/hai` mit `t: 'adopt'`), Meilen über zwei Partien Dreierzug per API sammeln, dann
reisen. Beim Schrubben mit `touchPath` über den Hai prüfen, dass `scrollY` gleich bleibt.

## Alle Spiele auf einmal (nach Änderungen an gemeinsamen Dingen)

`alle-spiele.mjs` spielt jedes Spiel in Node mit Zufallszügen durch, nimmt aus jeder Phase einen Stand und zeichnet
ihn im Prüfstand, als Handy, PC und Fernseher, zu zweit und zu sechst, mit Befunden und Übersichtsblättern. Ohne
Server und Konten. Ein neues Spiel dort in `PLAY` mit seinen Zufallszügen eintragen.

```bash
S=.claude/skills/spiel-testen/alle-spiele.mjs
GROESSEN=390x844,1280x720 node $S <scratchpad>/neu cabo          # schnell: ein Handy, ein Fernseher
NAMEN=lang node $S <scratchpad>/neu cabo                         # alle Größen mit langen Namen
FOLGE=12 GROESSEN=390x844,1280x720 node $S <scratchpad>/neu cabo # aufeinanderfolgende Züge: findet Verschiebungen
ls games | grep -v ^_ | sed 's/.js$//' | xargs -P 4 -I{} node $S <scratchpad>/neu {}   # alle, vier gleichzeitig
```

Weitere Umgebungsvariablen (`SPIELER`, `ANSICHT`, `ICH`, `WARTEN`, `BEWEGT`, `SAMEN`) stehen oben in der Datei. Beim
Umgestalten erst mit zwei Größen arbeiten und die Blätter ansehen, die volle Prüfung am Ende. `FOLGE` meldet auch
gewollte Phasenwechsel als Verschiebung: nur ansehen, was innerhalb einer Phase rückt.

## Plattform: Startseite, Plakatwand, Bildschirm (alle Größen)

Mehrere Aufrufe mit verschiedenen Ansichten laufen gleichzeitig gegen denselben Server, das spart viel Zeit.
Einen ganzen Gewinnbaum prüft man am schnellsten ohne Browser: `handle` aus `lib/room.js` in Node importieren (ohne
`.env.local` liegt alles im Arbeitsspeicher), einen Raum mit `getStore().create(code, { players, game: null })` anlegen
und die laufende Partie über `store.update` kurz vor den Sieg stellen.

`plattform.cjs` legt sechs Konten (eins mit sehr langem Namen), eine Gruppe mit Fernseher, Punkte, Verlauf und
angefangene Partien an, macht pro Ansicht ein Übersichtsblatt mit allen Größen und meldet Befunde.

```bash
node .claude/skills/spiel-testen/plattform.cjs <scratchpad>/shots                       # alles (einige Minuten)
node .claude/skills/spiel-testen/plattform.cjs <scratchpad>/shots start lobby gruppe    # nur diese
node .claude/skills/spiel-testen/plattform.cjs <scratchpad>/shots menue baum            # Blätter aus dem Menü, Gewinnbaum (Auswahl, Los, Entscheidung, Sieg)
node .claude/skills/spiel-testen/plattform.cjs <scratchpad>/shots cabo tutto            # geöffnete Plakate
GROESSEN=320x640,1280x720 node .claude/skills/spiel-testen/plattform.cjs <scratchpad>/shots start
```

Auswahl: `anmelden leer lobby gruppe offen start spiel unterseiten fernseher` oder die id eines Spiels. Mehrere Aufrufe
dürfen gleichzeitig laufen (vergebene Namen bekommen eine Nummer): die Ansichten auf vier Aufrufe verteilen, dann ist alles
in gut einer Minute geprüft. Das geöffnete Plakat liegt gewollt über dem Reaktionsknopf, das wird nicht gemeldet.
Von Hand dazu prüfen: Plakat schließen mit Escape, „Zurück“ und Zurück-Geste (Scrollstelle und Fokus bleiben), und
jemand anderes startet, während ein Plakat offen ist.

## Plattformseiten: der Hai (alle Größen)

`hai.cjs` legt zwei Konten mit langen Namen und einen Hai an, verdient per API Münzen und Rekorde, kauft ein und
fotografiert dann jede Ansicht in allen Größen mit Befunden und Übersichtsblatt: Küche mit Essen, Bad beim Putzen,
Schlafzimmer mit Kleiderschrank und Tapeten, Nickerchen, Nacht, Spielzimmer, Schatztauchen (laufend und am Ende),
die vier Minispiele im Vordergrund, Ergebnis, Laden, Weltkarte, weggeschwommen und die Startseite. Tageszeit und
Werte täuscht es in den Antworten vor (`fake` im Skript); Züge gehen echt an den Server.

```bash
node .claude/skills/spiel-testen/hai.cjs <scratchpad>/hai                    # alle Phasen
node .claude/skills/spiel-testen/hai.cjs <scratchpad>/hai laden,memory      # nur diese fotografieren
```

Jede Größe ist ein eigener Browser mit demselben Konto: Spielen alle gleichzeitig ein Minispiel zu Ende, kostet jede
Runde Energie, und die letzten lehnt der Server als „zu müde“ ab (400 in der Fehlerliste, die Ergebnisansicht zeigt
dann keine Münzen). Das ist gewollt und prüft den Fehlerweg. Wischen zwischen den Räumen und Schrubben mit
`touchDrag` auf `.hai-stage` prüfen (Raum wechselt, `scrollY` bleibt gleich), ohne Bewegung mit
`reducedMotion: 'reduce'` im Kontext.

## Plattformseiten: Tagesbild (Testuhr, alle Größen)

Das Tagesbild hängt an der Uhrzeit des Servers (10, 21 und 23 Uhr in Berlin). Abgefangene Antworten reichen dafür
nicht, denn der Server entscheidet, ob gemalt werden darf. Deshalb die **Testuhr**: Server mit
`SPIELZIMMER_TESTUHR=1` starten (nie in Produktion, auf Vercel ist sie aus), dann stellt
`POST /api/tagesbild { t: 'uhr', at: Date.parse('2026-10-29T21:59:20Z') }` die Uhr des Tagesbilds (Server und, über
`now` in den Antworten, die Browser). In Node dasselbe ohne Server: `process.env.SPIELZIMMER_TESTUHR = '1'`,
`globalThis.__tagesbildVersatz = ziel - Date.now()`, dann `handleTagesbild` und `tagesbildCron` direkt aufrufen
(Ablauf über mehrere Tage mit Benachrichtigungen, Aufdecken um 23 Uhr, zweites Gerät mit altem Stand).

```bash
env -u NEXT_PUBLIC_SUPABASE_URL -u SUPABASE_SERVICE_ROLE_KEY -u SUPABASE_SECRET_KEY SPIELZIMMER_TESTUHR=1 npx next start -p 3100
node .claude/skills/spiel-testen/tagesbild.cjs <scratchpad>/tagesbild            # alle Phasen in allen Größen
node .claude/skills/spiel-testen/tagesbild.cjs <scratchpad>/tagesbild aufgedeckt # nur eine Phase fotografieren
curl -s http://localhost:3100/api/cron                                            # täglicher Aufruf, z.B. nach dem Stellen der Uhr
```

`tagesbild.cjs` legt vier Konten mit zwanzig Zeichen langen Namen an und spielt Malen, Abschicken, Aufdecken, Herz
und Kommentar, Tagesansicht, nächsten Morgen, Startseite, Start und „morgen geht es los“; nach jeder Phase Befunde
und ein Übersichtsblatt. Die Prüfungen aus `pruefung.cjs` gelten auch für andere Seiten als das Spiel:
`window.audit('#tagesbild-page')` (ohne Angabe nur `#game`). Begründete Befunde: In der Tagesansicht (fest über der
Seite, scrollt in sich) meldet es Text „abgeschnitten“, der nur weiter unten in der Ansicht steht. Ganzseitige
Fotos ändern kurz die Fenstergröße; was dabei rutscht, nach dem Foto verwerfen (`shifts.splice(0)` nach einer
kurzen Pause), sonst stehen falsche „verschoben“-Meldungen da.

Weitere Fallen dabei: Vor dem Messen der Malfläche (`boundingBox`) erst alle Knöpfe klicken, denn ein Klick scrollt
den Knopf ins Bild und das Blatt verschiebt sich; `navigator.sendBeacon` geht an `page.route` vorbei (ein
„ohne Netz“-Test sieht die Striche trotzdem beim Server ankommen). Gleiches Bild bei beiden: Pixel der eigenen
Malfläche und des aufgedeckten Blatts bei der anderen Person hashen und vergleichen.

## 4. Finger-Gesten

`page.mouse` und `page.click` prüfen nicht, ob die Seite beim Ziehen mit dem Finger scrollt.
`touchDrag(page, von, nach)` schickt echte Touch-Ereignisse über das DevTools-Protokoll:

```js
const y0 = await A.evaluate(() => scrollY);
await touchDrag(A, await center(A, '[data-dock="s"]'), await center(A, '.sv-cell[data-i="11"]'));
console.log(await A.evaluate(() => scrollY) === y0); // true: gezogen, nicht gescrollt
```

Immer beides prüfen: Ziehen auf dem Spielstück scrollt nicht, Wischen daneben scrollt weiterhin.
Zwei Finger (Zoomen): `pinch(A, mitte, 40, 120)` spreizt die Finger von 40 auf 120 px Abstand zur Mitte.
Tippen: `A.touchscreen.tap(x, y)`. Über mehrere Punkte (Malen, Wischgesten): `touchPath(A, [{ x, y }, …])`.

## 5. Live-Nachrichten (`game.live`)

Im Testmodus laufen sie über den Server (`t: 'live'`), sie lassen sich also wie alles andere testen.
Weil sie verloren gehen dürfen, einmal ohne sie spielen: beim Empfänger
`page.route('**/api/room', (r) => (r.request().postData() ?? '').includes('"t":"live"') ? r.abort() : r.continue())`
und neu laden. Die Ansicht muss dann allein aus dem gespeicherten Stand stimmen. Die abgebrochenen
Anfragen erscheinen als `ERR_FAILED` unter den Konsolenfehlern (erwartet). Malflächen: Skill `malflaeche`.

## 6. Eingebettete fremde Seiten (Instagram)

Racker-Jagd zeigt Instagram-Beiträge als iframe. Im Test nie die echte Seite laden: `instagram-ersatz.cjs`
in diesem Ordner leitet `instagram.com` auf eine kleine eigene Seite um, aufgebaut wie die echte Einbettung
(Kopfzeile 54 px, Medienfeld 4:5, Reel 9:16 darin mit schwarzen Rändern, Fußzeile mit Likes). Zeigt das Spiel
nur das Video, darf auf dem Foto kein Weiß der Kopfzeile und kein Schwarz der Ränder stehen. `loads` zählt, wie oft jede
Einbettung geladen wurde: Pro Phase und Seite einmal ist richtig, mehr heißt, `render` hat ein iframe
ersetzt (Beitrag lädt bei jedem Zug der anderen neu).

```js
const { routeInstagram, loads } = require('/home/user/Games/.claude/skills/spiel-testen/instagram-ersatz.cjs');
for (const [i, P] of pages.entries()) await routeInstagram(P, 'ABCDEF'[i]);   // nach start(), vor dem ersten Link
// Prüfstand: shot(…, { before: (page) => routeInstagram(page, 'S') })
```

- iframes außerhalb des sichtbaren Bereichs malt Chromium in `fullPage`-Fotos nicht (graue Kästen), auch wenn
  sie geladen sind. Ob sie laden, zeigt ein Zähler: `page.addInitScript(() => document.addEventListener('load',
  (e) => e.target.tagName === 'IFRAME' && (window.__loaded = (window.__loaded || 0) + 1), true))`, dann scrollen.
- Zwischenablage (Plus-Feld): `ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })` und
  `navigator.clipboard.writeText(…)` in der Seite.
- Wie echte Beiträge aussehen (Höhe, Reels, private Konten), lässt sich hier nicht prüfen: nach dem Online-Gang
  einmal auf dem Handy mit echten Links ansehen lassen.

## Prüfliste

- [ ] Simulation mit vielen Partien und jeder Spielerzahl: Geheimnisse, Ende, Regeln, Texte.
- [ ] Eine ganze Partie im Browser, ohne Konsolenfehler, auf 360 px ohne seitliches Scrollen, zu zweit und
      mit der größten Spielerzahl (Gruppe).
- [ ] Dichte Zustände mit sechs Spielern im Prüfstand angesehen (volle Hände, lange Namen, Endwertung).
- [ ] Bildschirmfotos von Auftakt, Zug, Höhepunkt und Ende angesehen.
- [ ] Mit `reduced: true` und mit `width: 1000` angesehen.
- [ ] Gesten (Ziehen, Tippen) mit `touchDrag` bzw. `touchscreen.tap` geprüft, falls das Spiel welche hat.
- [ ] Bei `game.live`: einmal ohne Live-Nachrichten gespielt, Ansicht stimmt trotzdem.
- [ ] Bei iframes: `loads` geprüft, nichts lädt bei Zügen der anderen neu.
- [ ] Hat das Spiel `present()`: mit `screen: true` im Browser und im Prüfstand mit `present: true` angesehen.
- [ ] Alle Größen (Abschnitt „Alle Größen“): jede Phase zu zweit und zu sechst, Handy und Bildschirm, alle
      Übersichtsblätter angesehen, keine Befunde mehr (auch kein „verschoben“ außer bei Phasenwechseln).
- [ ] `npm run check` und `npm run build` fehlerfrei.
