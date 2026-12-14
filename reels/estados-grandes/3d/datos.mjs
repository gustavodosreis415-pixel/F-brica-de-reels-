// palabras.json -> web/data.js (subtítulos palabra por palabra y duración del video)
// uso: node datos.mjs <palabras.json> <audio> [web/data.js]
import fs from 'fs';
import { execFileSync } from 'child_process';
const [pal, audio, out = new URL('./web/data.js', import.meta.url).pathname] = process.argv.slice(2);
const P = JSON.parse(fs.readFileSync(pal, 'utf8'));
const lista = Array.isArray(P) ? P : (P.palabras || P.words);
const WORDS = lista.map(w => [w.texto ?? w.word ?? w.text, +(w.inicio ?? w.start), +(w.fin ?? w.end)]);
const DUR = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio]).toString().trim();
const NFRAMES = Math.ceil(DUR * 30);
// AMP: volumen de la voz por cuadro (0..1), sirve para mover bocas o pulsar cosas con la voz
const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', audio, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
const S = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1), per = 16000 / 30, AMP = [];
for (let f = 0; f < NFRAMES; f++) { let s = 0, n = 0; for (let i = Math.floor(f * per); i < Math.min(S.length, (f + 1) * per); i++) { s += S[i] * S[i]; n++; } AMP.push(n ? Math.sqrt(s / n) / 32768 : 0); }
const mx = Math.max(...AMP, 1e-6), AMPn = AMP.map(a => +(a / mx).toFixed(3));
fs.writeFileSync(out, `window.WORDS=${JSON.stringify(WORDS)};\nwindow.DUR=${DUR};window.NFRAMES=${NFRAMES};\nwindow.AMP=${JSON.stringify(AMPn)};\n`);
console.log(out, WORDS.length, 'palabras', DUR, 's', NFRAMES, 'frames');
