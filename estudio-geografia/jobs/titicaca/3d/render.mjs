// node render.mjs fotos 1.0,5.2 [escala]  |  node render.mjs video desde hasta salida.mp4 [escala] [paso]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.dirname(new URL(import.meta.url).pathname);
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const p = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', m => { if (!/GPU stall|ReadPixels/.test(m.text())) console.log('C:', m.text().slice(0, 900)); });
pg.on('pageerror', e => console.log('ERR:', e.message));
const [mode, a1, a2, a3, a4, a5] = process.argv.slice(2);
await pg.goto(`http://localhost:${srv.address().port}/src/index.html${process.env.SOLO ? '?solo=' + process.env.SOLO : ''}`); await pg.waitForFunction('window.ready', null, { timeout: 120000 });
const OUT = path.join(root, 'salida'); fs.mkdirSync(OUT, { recursive: true });
const cuadro = async (f, e, tipo) => Buffer.from((await pg.evaluate(([f, e, t]) => renderFrame(f, e, t), [f, e, tipo])).split(',')[1], 'base64');
if (mode === 'fotos') for (const s of a1.split(',')) { const t0 = Date.now(); fs.writeFileSync(path.join(OUT, `foto_${s}.jpg`), await cuadro(Math.round(parseFloat(s) * 30), +(a2 || 0.5), 'image/jpeg')); console.log(s, Date.now() - t0, 'ms'); }
else {
  const f0 = Math.round(a1 * 30), f1 = Math.round(a2 * 30), e = +(a4 || 1), paso = +(a5 || 1);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(30 / paso), '-c:v', 'mjpeg', '-i', '-', '-r', '30', '-c:v', 'libx264', '-preset', e < 1 ? 'veryfast' : 'medium', '-crf', e < 1 ? '23' : '12', '-pix_fmt', 'yuv420p', a3], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f += paso) { if (!ff.stdin.write(await cuadro(f, e, 'image/jpeg'))) await new Promise(r => ff.stdin.once('drain', r)); if ((f - f0) % 60 < paso) console.log(`cuadro ${f}/${f1} ${((Date.now() - t0) / 1000) | 0}s`); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await b.close(); srv.close();
