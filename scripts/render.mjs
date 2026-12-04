// Valida y renderiza el reel: reels/<slug>/<slug>.mp4 (1080x1920).
// Con --fotos 1,4,8 saca además capturas PNG de esos segundos para revisarlas.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, carpetaReel, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const vid = join(dir, "video");
if (!existsSync(join(vid, "index.html"))) salir(`Primero: npm run montar -- ${slug}`);
const hf = join(RAIZ, "node_modules", ".bin", "hyperframes");
const run = (args) => execFileSync(hf, args, { cwd: vid, stdio: "inherit" });

const iF = process.argv.indexOf("--fotos");
if (iF > 0) {
  run(["snapshot", "--at", process.argv[iF + 1]]);
  process.exit(0);
}
run(["lint"]);
const out = join(dir, `${slug}.mp4`);
run(["render", "-o", out, "--quiet"]);
console.log(`✓ Reel listo: ${out}`);
