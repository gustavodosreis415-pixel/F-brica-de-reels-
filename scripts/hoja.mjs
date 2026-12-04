// Hoja de contacto: todas las imágenes del reel numeradas en un solo JPG, para revisarlas
// de un vistazo (manos, ojos, texto colado, coherencia del personaje).
// Salida: reels/<slug>/hoja.jpg
import { execFileSync } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { carpetaReel, salir } from "./lib.mjs";

const dir = carpetaReel(process.argv[2]);
const img = join(dir, "imagenes");
const n = existsSync(img) ? readdirSync(img).filter((f) => /^escena-\d+\.png$/.test(f)).length : 0;
if (!n) salir("No hay imágenes todavía");
const cols = Math.min(5, n), filas = Math.ceil(n / cols);
const out = join(dir, "hoja.jpg");
execFileSync("ffmpeg", [
  "-hide_banner", "-loglevel", "error", "-y",
  "-framerate", "1", "-pattern_type", "glob", "-i", join(img, "escena-*.png"),
  "-vf",
  `scale=324:576:force_original_aspect_ratio=increase,crop=324:576,` +
    `drawtext=text='%{eif\\:n+1\\:d}':x=14:y=10:fontsize=44:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=8,` +
    `tile=${cols}x${filas}:padding=6:color=black`,
  "-frames:v", "1", "-q:v", "3", out,
]);
console.log(`✓ ${out} (${n} imágenes)`);
