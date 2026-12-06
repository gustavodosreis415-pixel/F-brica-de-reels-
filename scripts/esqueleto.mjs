// Propone los cortes de escena a partir de palabras.json y escribe escenas.json con
// prompts vacíos y el texto que dice la voz en cada escena (campo "dice").
// Claude revisa los cortes y rellena "prompt", "movimiento" y "texto".
// Uso: npm run esqueleto -- <slug> [--min 1.5] [--max 3]
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { carpetaReel, audioEntrada, duracion, leerJSON, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const arg = (n, def) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};
const MIN = arg("--min", 1.5), MAX = arg("--max", 3);
const pEsc = join(dir, "escenas.json");
if (existsSync(pEsc) && !process.argv.includes("--forzar"))
  salir("escenas.json ya existe (usa --forzar para sobrescribirlo)");
const pal = leerJSON(join(dir, "palabras.json"));
const D = Math.round(duracion(audioEntrada(dir)) * 100) / 100;

// Puntuación del corte antes de la palabra i: mejor tras fin de frase o pausa.
const puntos = (i) => {
  const prev = pal[i - 1], w = pal[i];
  let p = 0;
  if (/[.!?…]$/.test(prev.text)) p += 3;
  else if (/[,;:]$/.test(prev.text)) p += 1.5;
  p += Math.min(2, (w.start - prev.end) * 6);
  return p;
};

const cortes = [0];
let i = 1;
while (i < pal.length) {
  const ini = cortes.at(-1);
  // candidatas: palabras que empiezan entre ini+MIN e ini+MAX
  const cand = [];
  for (let j = i; j < pal.length && pal[j].start <= ini + MAX; j++)
    if (pal[j].start >= ini + MIN) cand.push(j);
  if (!cand.length) {
    const j = pal.findIndex((w, k) => k >= i && w.start > ini + MAX);
    if (j < 0) break;
    cand.push(j);
  }
  const mejor = cand.reduce((a, b) => (puntos(b) > puntos(a) ? b : a));
  if (D - pal[mejor].start < MIN) break; // no dejar una última escena demasiado corta
  cortes.push(Math.round(pal[mejor].start * 100) / 100);
  i = mejor + 1;
}
cortes.push(D);

const escenas = cortes.slice(0, -1).map((ini, k) => ({
  id: k + 1,
  inicio: ini,
  fin: cortes[k + 1],
  dice: pal.filter((w) => w.start >= ini - 0.001 && w.start < cortes[k + 1]).map((w) => w.text).join(" "),
  idea: "",
  movimiento: "",
  prompt: "",
}));
writeFileSync(pEsc, JSON.stringify({ estilo: "", personajes: {}, escenas }, null, 2) + "\n");
console.log(`✓ ${escenas.length} escenas propuestas (${MIN}–${MAX} s) en ${pEsc}`);
for (const e of escenas) console.log(`  ${String(e.id).padStart(2)}  ${e.inicio.toFixed(2)}–${e.fin.toFixed(2)}  ${e.dice}`);
