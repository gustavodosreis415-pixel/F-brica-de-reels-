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
// Idioma: --idioma pt, o "idioma" en config.json (el canal actual es pt-BR). Sin idioma, whisper usa
// un modelo solo inglés y transcribe basura en portugués.
const cfg = leerJSON(join(RAIZ, "config.json"));
const iArg = process.argv.indexOf("--idioma");
const idioma = iArg > 0 ? process.argv[iArg + 1] : cfg.idioma;
const extra = idioma ? ["--language", idioma] : [];
const out = execFileSync(hf, ["transcribe", wav, "--dir", tmp, "--json", ...extra], {
  stdio: ["ignore", "pipe", "inherit"],
}).toString();
const res = JSON.parse(out.trim().split("\n").pop());
if (!res.ok) throw new Error(out);
copyFileSync(res.transcriptPath, join(dir, "palabras.json"));
rmSync(tmp, { recursive: true, force: true });

const palabras = leerJSON(join(dir, "palabras.json"));
console.log(`✓ ${palabras.length} palabras · ${duracion(audio).toFixed(1)} s · motor ${res.engine}`);
console.log(palabras.map((w) => w.text).join(" "));
