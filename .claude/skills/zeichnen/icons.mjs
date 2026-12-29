// Icon der App: das Würfelzimmer (Zimmerecke mit Tür, die zugleich ein Würfel ist). Schreibt alle Dateien neu:
//   app/icon.svg, app/favicon.ico (16, 32, 48), app/apple-icon.png (180), public/icon-192.png, icon-512.png, icon-maskable-512.png
//
//   node .claude/skills/zeichnen/icons.mjs [vorschau.png]
//
// Zwei Fassungen: `gross` für Home-Bildschirm und Benachrichtigungen, `klein` für den Browser-Tab (weniger und größere
// Teile, schwarzer Rand, damit der weiße Boden auf einem weißen Tab nicht verschwindet).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { loadPlaywright } = createRequire(import.meta.url)('../spiel-testen/zwei-spieler.cjs');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const [R, K, W] = ['#dc1f0f', '#0c0c0c', '#fff'];
const r = (n) => Math.round(n * 100) / 100;

// Wand und Tür reichen unter den Boden, sonst blitzt in der Fuge das Rot von ganz unten durch.
// Drei Flächen treffen sich in der Ecke (x, y). Jede hat eigene Koordinaten von null bis eins, a = Kantenlänge.
function zimmer({ x = 256, y = 268, a = 300, tuer, augen, teppich }) {
  const [dx, dy] = [r(a * 0.866), a / 2];
  const [tx, ty, tw] = tuer;
  return `<path fill="${R}" d="M0 0h512v512H0z"/>
<path fill="${K}" transform="matrix(${dx} ${-dy} 0 ${a} ${r(x - dx)} ${y - a + dy})" d="M${tx} ${ty}h${tw}V1.5h-${tw}z"/>
<g transform="matrix(${dx} ${dy} 0 ${a} ${x} ${y - a})"><path fill="${K}" d="M0-1h2v4H0z"/>${augen.map(([cx, cy, cr]) => `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="${W}"/>`).join('')}</g>
<g transform="matrix(${dx} ${dy} ${-dx} ${dy} ${x} ${y})"><path fill="${W}" d="M0 0h2v2H0z"/><circle cx="${teppich[0]}" cy="${teppich[0]}" r="${teppich[1]}" fill="${R}"/></g>`;
}
const svg = (inhalt) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">\n${inhalt}\n</svg>\n`;

const GROSS = { tuer: [0.3, 0.26, 0.44], augen: [[0.27, 0.3, 0.13], [0.66, 0.74, 0.13]], teppich: [0.44, 0.19] };
const gross = svg(zimmer(GROSS));
// Android schneidet rund zu: alles Wichtige in der inneren Kreisfläche (achtzig Prozent)
const rund = svg(zimmer({ ...GROSS, y: 264, a: 246 }));
const klein = svg(`${zimmer({ y: 256, tuer: [0.34, 0.34, 0.34], augen: [[0.46, 0.46, 0.27]], teppich: [0.42, 0.25] })}
<path fill="${K}" d="M0 0h512v512H0zM32 32v448h448V32z"/>`);

const browser = await loadPlaywright().chromium.launch();
const page = await browser.newPage();
async function png(bild, px) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${bild}`);
  return page.screenshot();
}
// Dasselbe mit Alphakanal: page.screenshot liefert für volle Flächen RGB, Next.js nimmt im favicon.ico aber nur RGBA.
async function rgba(bild, px) {
  const { deflateSync } = await import('node:zlib');
  await page.setContent(bild);
  const punkte = await page.evaluate(async ([quelle, px]) => {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(quelle);
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: px, height: px }).getContext('2d');
    c.drawImage(img, 0, 0, px, px);
    return [...c.getImageData(0, 0, px, px).data];
  }, [bild, px]);
  const crc = (b) => {
    let c = ~0;
    for (const x of b) for (let k = 0, v = (c ^ x) & 255; k < 8; k++) (v = v & 1 ? (v >>> 1) ^ 0xedb88320 : v >>> 1), k === 7 && (c = (c >>> 8) ^ v);
    return ~c >>> 0;
  };
  const teil = (art, daten) => {
    const kern = Buffer.concat([Buffer.from(art), daten]);
    const [lang, summe] = [Buffer.alloc(4), Buffer.alloc(4)];
    lang.writeUInt32BE(daten.length);
    summe.writeUInt32BE(crc(kern));
    return Buffer.concat([lang, kern, summe]);
  };
  const kopf = Buffer.alloc(13);
  kopf.writeUInt32BE(px, 0);
  kopf.writeUInt32BE(px, 4);
  kopf.set([8, 6], 8); // acht Bit, RGBA
  const zeilen = Buffer.concat(Array.from({ length: px }, (_, y) => Buffer.from([0, ...punkte.slice(y * px * 4, (y + 1) * px * 4)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), teil('IHDR', kopf), teil('IDAT', deflateSync(zeilen)), teil('IEND', Buffer.alloc(0))]);
}
// ICO mit PNG-Bildern darin (können alle heutigen Browser)
function ico(bilder) {
  const kopf = Buffer.alloc(6 + 16 * bilder.length);
  kopf.writeUInt16LE(1, 2);
  kopf.writeUInt16LE(bilder.length, 4);
  let ab = kopf.length;
  bilder.forEach(([px, daten], i) => {
    const o = 6 + 16 * i;
    kopf[o] = kopf[o + 1] = px;
    kopf.writeUInt16LE(1, o + 4);
    kopf.writeUInt16LE(32, o + 6);
    kopf.writeUInt32LE(daten.length, o + 8);
    kopf.writeUInt32LE(ab, o + 12);
    ab += daten.length;
  });
  return Buffer.concat([kopf, ...bilder.map((b) => b[1])]);
}

const schreibe = (datei, daten) => fs.writeFileSync(path.join(ROOT, datei), daten);
schreibe('app/icon.svg', klein);
schreibe('app/favicon.ico', ico([[16, await rgba(klein, 16)], [32, await rgba(klein, 32)], [48, await rgba(klein, 48)]]));
schreibe('app/apple-icon.png', await png(gross, 180));
schreibe('public/icon-192.png', await png(gross, 192));
schreibe('public/icon-512.png', await png(gross, 512));
schreibe('public/icon-maskable-512.png', await png(rund, 512));

if (process.argv[2]) {
  const b = (d, t = 'image/png') => `data:${t};base64,${Buffer.from(d).toString('base64')}`;
  const lies = (f) => fs.readFileSync(path.join(ROOT, f));
  const tab = (px, dunkel) => `<p style="background:${dunkel ? '#35363a;color:#fff' : '#fff'}"><img src="${b(klein, 'image/svg+xml')}" width="${px}" height="${px}">Spielzimmer</p>`;
  const vor = await browser.newPage({ viewport: { width: 1000, height: 420 }, deviceScaleFactor: 2 });
  await vor.setContent(`<style>*{margin:0;box-sizing:border-box}body{display:flex;gap:28px;padding:30px;background:#c9d1d8;font:14px Arial;align-items:flex-start}img{display:block}p{display:flex;gap:9px;align-items:center;padding:10px 14px;margin-bottom:12px}</style>
  <img src="${b(lies('app/apple-icon.png'))}" width="260" style="border-radius:58px"><img src="${b(lies('public/icon-maskable-512.png'))}" width="260" style="border-radius:50%">
  <div><img src="${b(lies('app/apple-icon.png'))}" width="60" style="border-radius:14px;margin-bottom:14px"><img src="${b(lies('public/icon-192.png'))}" width="38" style="border-radius:9px"></div><img src="${b(klein, 'image/svg+xml')}" width="120"><div>${tab(16)}${tab(16, true)}${tab(32)}</div>`);
  await vor.screenshot({ path: process.argv[2] });
}
await browser.close();
