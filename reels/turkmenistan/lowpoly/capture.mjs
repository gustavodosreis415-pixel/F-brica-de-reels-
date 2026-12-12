// Uso: node capture.mjs fotos 0,3.2,10   -> fotos/t_<s>.jpg
//      node capture.mjs video [inicio fin parte]  -> segmentos mp4 (sin audio)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import http from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..', '..');
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = join(RAIZ, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipos[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(ok => srv.listen(0, ok));
const url = `http://127.0.0.1:${srv.address().port}/reels/turkmenistan/lowpoly/index.html`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[web]', m.text()); });
page.on('pageerror', e => console.log('[err]', e.message));
await page.goto(url);
await page.evaluate(() => window.ready);
const frame = async t => Buffer.from((await page.evaluate(t => { window.renderAt(t); return document.getElementById('out').toDataURL('image/jpeg', .93); }, t)).split(',')[1], 'base64');

const [modo, a, b, c] = process.argv.slice(2);
if (modo === 'fotos') {
  const dir = join(AQUI, 'fotos'); mkdirSync(dir, { recursive: true });
  const { writeFileSync } = await import('node:fs');
  for (const t of a.split(',').map(Number)) { const t0 = Date.now(); writeFileSync(join(dir, `t_${t}.jpg`), await frame(t)); console.log(t, Date.now() - t0, 'ms'); }
} else {
  const FPS = 30, ini = Number(a ?? 0), fin = Number(b ?? 62), parte = c ?? 'todo';
  const dir = join(AQUI, 'partes'); mkdirSync(dir, { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', join(dir, `${parte}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(ini * FPS), n1 = Math.round(fin * FPS); const t0 = Date.now();
  for (let n = n0; n < n1; n++) {
    const buf = await frame(n / FPS);
    if (!ff.stdin.write(buf)) await new Promise(ok => ff.stdin.once('drain', ok));
    if ((n - n0) % 60 === 0) console.log(`${parte}: ${n - n0}/${n1 - n0} · ${((Date.now() - t0) / (n - n0 + 1)).toFixed(0)} ms/cuadro`);
  }
  ff.stdin.end(); await new Promise(ok => ff.on('close', ok));
}
await browser.close(); srv.close();
