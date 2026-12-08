// node render.mjs stills <mode> <out-prefix> t1[:view],t2...  |  node render.mjs video out.mp4 [from] [to]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(path.join(process.env.NODE_PATH || '/usr/local/lib/node_modules', 'playwright'));
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const port = srv.address().port;
const [cmd, ...a] = process.argv.slice(2);
const W = +(process.env.W || 1080), H = +(process.env.H || 1920);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
p.on('pageerror', e => console.log('[pageerror]', e.message));
const mode = cmd === 'video' ? 'film' : a[0];
await p.goto(`http://127.0.0.1:${port}/index.html?mode=${mode}&w=${W}&h=${H}${process.env.EXTRA || ''}`);
await p.waitForFunction('window.ready === true', null, { timeout: 300000 });
const shot = async (t, view) => { await p.evaluate(([t, v]) => window.frame(t, v), [t, view]); return p.screenshot({ type: 'jpeg', quality: 93 }); };
if (cmd === 'stills') {
  for (const s of a[2].split(',')) { const [t, v] = s.split(':'); const t0 = Date.now(); fs.writeFileSync(`${a[1]}_${t}${v ? '_' + v : ''}.jpg`, await shot(+t, v)); console.log('frame', t, v || '', Date.now() - t0, 'ms'); }
} else {
  const out = a[0], from = +(a[1] ?? 0), to = +(a[2] ?? 30), fps = 30;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(from * fps), n1 = Math.round(to * fps); const t0 = Date.now();
  for (let n = n0; n < n1; n++) {
    const img = await shot(n / fps);
    if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r));
    if (n % 30 === 0) console.log('frame', n, ((Date.now() - t0) / (n - n0 + 1)).toFixed(0), 'ms/frame');
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await b.close(); srv.close();
