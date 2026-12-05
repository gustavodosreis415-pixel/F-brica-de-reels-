// Lleva imágenes propias del usuario (cualquier proporción) al vertical 1080x1920 sin recortar:
// la imagen entera centrada sobre un fondo desenfocado de sí misma.
// Entrada: reels/<slug>/originales/<NN>.(png|jpg|jpeg|webp)
// Cada escena de escenas.json indica su imagen con "original": "NN" (si falta, usa su id).
// Salida: reels/<slug>/imagenes/escena-XX.png
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { carpetaReel, leerJSON, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const orig = join(dir, "originales");
if (!existsSync(orig)) salir(`Pon las imágenes en ${orig}/ (01.png, 02.jpg, ...)`);
const plan = leerJSON(join(dir, "escenas.json"));
// Si falta una imagen, usa la de originales/provisorias/ (borrador) y avisa.
const lista = (d) => (existsSync(d) ? readdirSync(d).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : []);
const num = (f) => f.replace(/\.[^.]+$/, "").match(/\d+/)?.[0]?.padStart(2, "0");
const prov = join(orig, "provisorias");
const buscar = (nn) => {
  const f = lista(orig).find((x) => num(x) === nn);
  if (f) return join(orig, f);
  const g = lista(prov).find((x) => num(x) === nn);
  if (g) { provisorias.push(nn); return join(prov, g); }
};
const provisorias = [];
mkdirSync(join(dir, "imagenes"), { recursive: true });

const faltan = [];
for (const e of plan.escenas) {
  const nn = String(e.original ?? e.id).padStart(2, "0");
  const f = buscar(nn);
  if (!f) { faltan.push(nn); continue; }
  const sal = join(dir, "imagenes", `escena-${String(e.id).padStart(2, "0")}.png`);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", f, "-filter_complex",
    "[0:v]split[a][b];" +
    "[a]scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,gblur=sigma=40,eq=brightness=-0.08:saturation=0.85[fondo];" +
    "[b]scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos[img];" +
    "[fondo][img]overlay=(W-w)/2:(H-h)/2,format=rgb24",
    "-frames:v", "1", sal]);
  console.log(`  ✓ escena ${e.id} ← ${f.split("/").slice(-2).join("/")}`);
}
if (faltan.length) salir(`Faltan las imágenes: ${faltan.join(", ")}`);
console.log("✓ Imágenes verticales listas" + (provisorias.length ? ` (provisorias: ${provisorias.join(", ")})` : ""));
