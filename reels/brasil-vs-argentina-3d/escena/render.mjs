// Uso: node render.mjs <dir_trabajo> [--fotos 1,5,9] [--desde N --hasta M] [--fps 30] [--sin-build]
// Para renderizar en paralelo: un primer proceso arma www/, los demás con --sin-build.
// <dir_trabajo> tiene node_modules (three, esbuild...) y glb/ con los modelos exportados de Sculta.
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawn } from 'child_process';
import { createRequire } from 'module';
const AQUI = path.dirname(new URL(import.meta.url).pathname);
const WORK = path.resolve(process.argv[2]);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const req = createRequire(path.join(WORK, 'package.json'));
const esbuild = req('esbuild');
const WWW = path.join(WORK, 'www');
const BUILD = !process.argv.includes('--sin-build');
if (BUILD) {
fs.mkdirSync(path.join(WWW, 'fonts'), { recursive: true });
await esbuild.build({ entryPoints: [path.join(AQUI, 'escena.js')], bundle: true, outfile: path.join(WWW, 'bundle.js'),
  nodePaths: [path.join(WORK, 'node_modules')], format: 'iife', logLevel: 'error' });
fs.copyFileSync(path.join(AQUI, 'index.html'), path.join(WWW, 'index.html'));
for (const w of [800, 900]) fs.copyFileSync(path.join(WORK, `node_modules/@fontsource/montserrat/files/montserrat-latin-${w}-normal.woff2`), path.join(WWW, `fonts/montserrat-latin-${w}-normal.woff2`));
fs.rmSync(path.join(WWW, 'glb'), { recursive: true, force: true });
fs.cpSync(path.join(WORK, 'glb'), path.join(WWW, 'glb'), { recursive: true, filter: f => !/\.(png|sculta|jpg)$/.test(f) });
}
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const port = srv.address().port;
const { chromium } = req('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.evaluate(() => window.ready);
const OUT = path.join(WORK, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const fotos = arg('--fotos');
if (fotos) {
  for (const s of fotos.split(',').map(Number)) {
    await page.evaluate(t => window.renderAt(t), s);
    await page.screenshot({ path: path.join(OUT, `foto_${s}.jpg`), type: 'jpeg', quality: 85 });
  }
} else {
  const fps = +arg('--fps', 30), D = 61.776;
  const desde = +arg('--desde', 0), hasta = +arg('--hasta', Math.ceil(D * fps));
  const dir = path.join(OUT, 'cuadros'); fs.mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  for (let i = desde; i < hasta; i++) {
    await page.evaluate(t => window.renderAt(t), i / fps);
    await page.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 60 === 0) console.log(`cuadro ${i}/${hasta} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
}
await browser.close(); srv.close();
