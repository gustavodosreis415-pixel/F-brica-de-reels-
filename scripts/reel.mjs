// Monta y renderiza en un paso: npm run reel -- <slug>
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { RAIZ, carpetaReel } from "./lib.mjs";

const slug = process.argv[2];
carpetaReel(slug);
for (const s of ["montar", "render"])
  execFileSync(process.execPath, [join(RAIZ, "scripts", `${s}.mjs`), slug], { stdio: "inherit" });
