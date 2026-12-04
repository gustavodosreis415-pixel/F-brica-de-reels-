// Transcribe el audio del reel con marcas de tiempo por palabra (Parakeet, local).
// Salida: reels/<slug>/palabras.json  ->  [{ text, start, end }, ...]
import { execFileSync } from "node:child_process";
import { mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { carpetaReel, audioEntrada, duracion, leerJSON, RAIZ } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const audio = audioEntrada(dir);
const tmp = mkdtempSync(join(tmpdir(), "transc-"));
const wav = join(tmp, "voz.wav");
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", audio, "-vn", "-ac", "1", "-ar", "16000", wav]);

const hf = join(RAIZ, "node_modules", ".bin", "hyperframes");
const out = execFileSync(hf, ["transcribe", wav, "--dir", tmp, "--json"], {
  stdio: ["ignore", "pipe", "inherit"],
}).toString();
const res = JSON.parse(out.trim().split("\n").pop());
if (!res.ok) throw new Error(out);
copyFileSync(res.transcriptPath, join(dir, "palabras.json"));
rmSync(tmp, { recursive: true, force: true });

const palabras = leerJSON(join(dir, "palabras.json"));
console.log(`✓ ${palabras.length} palabras · ${duracion(audio).toFixed(1)} s · motor ${res.engine}`);
console.log(palabras.map((w) => w.text).join(" "));
