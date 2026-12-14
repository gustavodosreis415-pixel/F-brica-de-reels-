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
fs.writeFileSync(out, `window.WORDS=${JSON.stringify(WORDS)};\nwindow.DUR=${DUR};window.NFRAMES=${NFRAMES};\n`);
console.log(out, WORDS.length, 'palabras', DUR, 's', NFRAMES, 'frames');
