// Mete en reels/<slug>/imagenes/ las imágenes hechas en Colab (colab/imagenes.ipynb).
// Uso: npm run importar -- <slug> <archivo.zip | carpeta>
// Cada escena-XX.png se normaliza a 1080x1920 (recorte centrado), igual que imagenes.mjs.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { carpetaReel, salir } from "./lib.mjs";

const [slug, origen] = process.argv.slice(2);
const dir = carpetaReel(slug);
if (!origen || !existsSync(origen)) salir("Uso: npm run importar -- <slug> <archivo.zip | carpeta>");
let src = origen, tmp;
if (statSync(origen).isFile()) {
  tmp = mkdtempSync(join(tmpdir(), "colab-"));
  execFileSync("python3", ["-I", "-m", "zipfile", "-e", origen, tmp]);
  src = tmp;
}
const lista = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? lista(p) : [p];
});
const fotos = lista(src).filter((p) => /escena-\d+\.(png|jpe?g|webp)$/i.test(p));
if (!fotos.length) salir("No encontré archivos escena-XX.png.");
const out = join(dir, "imagenes");
mkdirSync(out, { recursive: true });
for (const f of fotos) {
  const id = Number(f.match(/escena-(\d+)/i)[1]);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", f,
    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920",
    "-frames:v", "1", join(out, `escena-${String(id).padStart(2, "0")}.png`)]);
  console.log(`  ✓ escena ${id}`);
}
if (tmp) rmSync(tmp, { recursive: true, force: true });
console.log(`✓ ${fotos.length} imágenes en ${out}`);
