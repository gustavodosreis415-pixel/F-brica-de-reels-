// Uso: node render.mjs carrusel.html [carpeta_salida]  → 01.png, 02.png… (una por <section class="slide">) + hoja.png
import path from 'path'; import fs from 'fs'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const html = path.resolve(process.argv[2] || 'carrusel.html');
const out = path.resolve(process.argv[3] || path.join(path.dirname(html), 'salida'));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
await pg.goto('file://' + html); await pg.evaluate(() => document.fonts.ready);
const slides = await pg.$$('.slide');
for (let i = 0; i < slides.length; i++) await slides[i].screenshot({ path: path.join(out, String(i + 1).padStart(2, '0') + '.png') });
// hoja de revisión: todas en miniatura
await pg.setContent(`<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;width:1620px">${slides.map((_, i) =>
  `<img src="file://${out}/${String(i + 1).padStart(2, '0')}.png" style="width:324px;height:405px;border:2px solid #222">`).join('')}</body>`);
await pg.setViewportSize({ width: 1620, height: 405 * Math.ceil(slides.length / 5) + 8 });
await pg.waitForLoadState('load'); await pg.screenshot({ path: path.join(out, 'hoja.png'), fullPage: true });
console.log(`${slides.length} diapositivas en ${out}`);
await b.close();
