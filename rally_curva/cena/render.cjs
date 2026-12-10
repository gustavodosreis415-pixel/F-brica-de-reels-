// Uso: node render.cjs fotos t1,t2,...   |   node render.cjs video [t0 t1]   |   node render.cjs eval "<js>"
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), FPS = 30, DUR = 13.66;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const OUT = path.join(__dirname, '..', 'output');
(async () => {
  const [modo, a1, a2] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('pageerror:', e.message));
  p.on('console', m => { if (m.type() === 'error' || m.text().startsWith('LOG')) console.log(m.text()); });
  await p.route('http://local/**', r => {
    const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
  });
  await p.goto('http://local/rally_curva/cena/index.html' + (process.env.QS ? '?' + process.env.QS : ''));
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
  fs.mkdirSync(OUT, { recursive: true });
  if (modo === 'eval') console.log(await p.evaluate(a1));
  else if (modo === 'fotos') {
    for (const t of a1.split(',').map(Number)) {
      const t0 = Date.now(); await p.evaluate(t => window.setT(t), t);
      await p.screenshot({ path: path.join(OUT, `foto_${t.toFixed(2)}.png`) }); console.log(t, Date.now() - t0, 'ms');
    }
  } else {
    const f0 = Math.round((+a1 || 0) * FPS), f1 = Math.round((+a2 || DUR) * FPS);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', path.join(OUT, `parte_${f0}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const T0 = Date.now();
    for (let i = f0; i < f1; i++) {
      await p.evaluate(t => window.setT(t), i / FPS);
      const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((i - f0) % 30 === 0) console.log('quadro', i, ((Date.now() - T0) / 1000).toFixed(0) + 's');
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await b.close();
})();
