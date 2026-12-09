// Renderiza la escena fotograma a fotograma (tiempo determinista) y la codifica con ffmpeg.
// Uso: node render.mjs [--fotos 0,6.2,9] [--desde 0 --hasta 12.56] [--escala 0.5] [--salida video.mp4]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { FPS, DURACION, ANCHO, ALTO } from './pista.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = path.dirname(new URL(import.meta.url).pathname);
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };

const tipos = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const f = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const puerto = server.address().port;

const escala = Number(arg('escala', 1));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[nav]', m.text()); });
page.on('pageerror', (e) => console.log('[nav error]', e.message));
await page.goto(`http://127.0.0.1:${puerto}/index.html`);
await page.waitForFunction(() => window.__listo === true, null, { timeout: 180000 });

async function captura(t) {
  await page.evaluate((tt) => window.__fotograma(tt), t);
  return page.screenshot({ type: 'jpeg', quality: 94 });
}

const fotos = arg('fotos');
if (fotos) {
  fs.mkdirSync(path.join(dir, 'salida'), { recursive: true });
  for (const t of fotos.split(',').map(Number)) {
    const buf = await captura(t);
    const f = path.join(dir, 'salida', `foto_${t.toFixed(2)}.jpg`);
    if (escala !== 1) {
      fs.writeFileSync(f + '.tmp.jpg', buf);
      await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.tmp.jpg', '-vf', `scale=iw*${escala}:-1`, f]).on('close', r));
      fs.unlinkSync(f + '.tmp.jpg');
    } else fs.writeFileSync(f, buf);
    console.log('foto', f);
  }
} else {
  const desde = Number(arg('desde', 0)), hasta = Number(arg('hasta', DURACION));
  const salida = arg('salida', path.join(dir, 'salida', 'video_mudo.mp4'));
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  const n0 = Math.round(desde * FPS), n1 = Math.round(hasta * FPS);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', salida], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let n = n0; n < n1; n++) {
    const buf = await captura(n / FPS);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (n % 30 === 0) console.log(`fotograma ${n}/${n1} (${((Date.now() - t0) / 1000 / (n - n0 + 1)).toFixed(2)} s/fot)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('listo', salida);
}
await browser.close();
server.close();
