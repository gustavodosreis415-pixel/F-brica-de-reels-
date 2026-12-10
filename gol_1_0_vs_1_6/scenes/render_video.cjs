// Uso: node render_video.cjs [n1,n2,...] [--fotos]
// Renderiza cada cena quadro a quadro (30 fps) com Playwright e manda as capturas ao ffmpeg.
// Saída: ../output/partes/cenaNN.mp4 (sem áudio). Com --fotos só tira 3 quadros por cena.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), FPS = 30;
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };
const { cenas } = JSON.parse(fs.readFileSync(path.join(__dirname, 'tempos.json')));
const args = process.argv.slice(2), FOTOS = args.includes('--fotos');
const pick = args.find(a => /^\d/.test(a));
const lista = pick ? cenas.filter(c => pick.split(',').map(Number).includes(c.n)) : cenas;
const OUT = path.join(ROOT, 'output', FOTOS ? 'fotos' : 'partes'); fs.mkdirSync(OUT, { recursive: true });

async function cena(b, c) {
  const nn = String(c.n).padStart(2, '0');
  const f0 = Math.round(c.inicio * FPS), f1 = Math.round(c.fim * FPS), N = f1 - f0, dur = N / FPS;
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log(`cena${nn} pageerror:`, e.message));
  await p.route('http://local/**', r => {
    const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
  });
  await p.goto(`http://local/scenes/cena${nn}.html?g=${f0 / FPS}&d=${dur}`);
  await p.waitForFunction(() => window.__ready === true && window.setT, null, { timeout: 120000 });
  const t0 = Date.now();
  if (FOTOS) {
    for (const t of [0.2, dur * 0.5, dur - 0.1]) { await p.evaluate(t => window.setT(t), t); await p.screenshot({ path: path.join(OUT, `cena${nn}_${t.toFixed(1)}.png`) }); }
  } else {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), path.join(OUT, `cena${nn}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < N; i++) {
      await p.evaluate(t => window.setT(t), i / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  console.log(`cena${nn}: ${N} quadros em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await p.close();
}
(async () => {
  const CONC = +(process.env.CONC || 3), fila = [...lista];
  await Promise.all(Array.from({ length: CONC }, async () => {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    while (fila.length) await cena(b, fila.shift());
    await b.close();
  }));
})();
