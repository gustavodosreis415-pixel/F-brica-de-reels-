// Uso: node sprites.cjs chave1 chave2 ...  -> images/<chave>.png (transparente, recortado)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.png': 'image/png' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const k of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    p.on('pageerror', e => console.log('pageerror:', k, e.message));
    await p.route('http://local/**', r => {
      const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
    });
    const [kk, wh] = k.split('@'); await p.goto('http://local/scenes/sprite.html?k=' + kk + (wh ? '&w=' + wh.split('x')[0] + '&h=' + wh.split('x')[1] : ''));
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
    const out = path.join(ROOT, 'images', k.split('@')[0] + '.png');
    await p.locator('#cv').screenshot({ path: out, omitBackground: true });
    if (!k.startsWith('vin')) execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${out}'); b=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); im.crop((max(0,b[0]-12),max(0,b[1]-12),b[2]+12,b[3]+12)).save('${out}')`]);
    console.log('ok', k); await p.close();
  }
  await b.close();
})();
