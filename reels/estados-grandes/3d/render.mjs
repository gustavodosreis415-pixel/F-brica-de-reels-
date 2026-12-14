import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
const args = process.argv.slice(2);
const mode = args[0];
const browser = await chromium.launch({ executablePath: process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files', '--ignore-gpu-blocklist'] });
const SS = +(process.env.SS || 1); // SS=2: supersampling (render a 2160x3840 y reducción a 1080x1920)
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: SS });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('file://' + new URL('./web/index.html', import.meta.url).pathname + '?ss=' + SS);
await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
await page.evaluate('document.fonts.ready');
if (mode === 'stills') {
  const out = args[1]; fs.mkdirSync(out, { recursive: true });
  const times = args[2].split(',').map(Number);
  for (const t of times) {
    const f = Math.round(t * 30); const t0 = Date.now();
    await page.evaluate(`setFrame(${f})`);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.screenshot({ path: `${out}/f${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 85 });
    console.log('frame', f, Date.now() - t0, 'ms');
  }
} else if (mode === 'range') {
  const [a, b, outFile] = [Number(args[1]), Number(args[2]), args[3]];
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-preset', SS > 1 ? 'slow' : 'medium', '-crf', SS > 1 ? '16' : '18', '-pix_fmt', 'yuv420p', '-r', '30', outFile + '.tmp.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = a; f < b; f++) {
    await page.evaluate(`setFrame(${f})`);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const buf = await page.screenshot({ type: 'jpeg', quality: SS > 1 ? 96 : 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - a) % 50 === 0) console.log(`[${a}-${b}] frame ${f} ${((Date.now() - t0) / (f - a + 1)).toFixed(0)} ms/f`);
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  if (code === 0) fs.renameSync(outFile + '.tmp.mp4', outFile);
  console.log('done', a, b, code);
}
await browser.close();
