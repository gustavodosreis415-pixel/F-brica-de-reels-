// Crea la carpeta de un reel nuevo: reels/<slug>/entrada/ (audio + guion).
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, salir } from "./lib.mjs";

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) salir("Uso: npm run nuevo -- nombre-en-minusculas-con-guiones");
const dir = join(RAIZ, "reels", slug);
if (existsSync(dir)) salir(`reels/${slug} ya existe`);
mkdirSync(join(dir, "entrada"), { recursive: true });
writeFileSync(join(dir, "entrada", "guion.txt"), "");
console.log(`✓ reels/${slug}/entrada/ creado. Pon ahí el audio (voz.mp3) y el guion (guion.txt).`);
