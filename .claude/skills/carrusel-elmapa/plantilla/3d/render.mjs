// node render.mjs escenas.json salida_dir → <nombre>.png + posiciones.json
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.dirname(new URL(import.meta.url).pathname);
const MIME = { '.js': 'text/javascript', '.html': 'text/html' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
pg.on('pageerror', e => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction('window.ready', null, { timeout: 120000 });
const esc = JSON.parse(fs.readFileSync(process.argv[2])); const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const pos = {};
for (const [n, e] of Object.entries(esc)) {
  const r = await pg.evaluate(e => window.render(e), e);
  fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r.img.split(',')[1], 'base64')); pos[n] = r.pos; console.log(n);
}
fs.writeFileSync(path.join(out, 'posiciones.json'), JSON.stringify(pos, null, 1));
await b.close(); srv.close();
