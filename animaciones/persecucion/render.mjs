// Uso: node render.mjs fotos 1.0,5.2,...  |  node render.mjs video [desde] [hasta] [salida.mp4]  |  node render.mjs audio plan.json
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.dirname(new URL(import.meta.url).pathname);
const port = 8700 + Math.floor(Math.random() * 200);
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); s.end(d); }); }).listen(port);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', m => { if (!m.text().includes('GPU stall')) console.log('C:', m.text()); });
pg.on('pageerror', e => console.log('ERR:', e.message));
await pg.goto(`http://localhost:${port}/src/index.html`); await pg.waitForFunction('window.ready', null, { timeout: 120000 });
const [mode, a1, a2, a3] = process.argv.slice(2);
const OUT = path.join(root, 'salida'); fs.mkdirSync(OUT, { recursive: true });
if (mode === 'fotos') {
  for (const s of a1.split(',')) { const f = Math.round(parseFloat(s) * 30); const d = await pg.evaluate(f => renderFrame(f), f); fs.writeFileSync(path.join(OUT, `foto_${s}.jpg`), Buffer.from(d.split(',')[1], 'base64')); }
} else if (mode === 'audio') {
  const plan = await pg.evaluate(() => audioPlan()); fs.writeFileSync(a1 || path.join(OUT, 'plan.json'), JSON.stringify(plan));
} else if (mode === 'video') {
  const f0 = Math.round(parseFloat(a1 || 0) * 30), f1 = Math.round(parseFloat(a2 || 62.5) * 30), out = a3 || path.join(OUT, 'video.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const d = await pg.evaluate(f => renderFrame(f), f);
    if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 60 === 0) console.log(`cuadro ${f}/${f1}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await b.close(); srv.close();
