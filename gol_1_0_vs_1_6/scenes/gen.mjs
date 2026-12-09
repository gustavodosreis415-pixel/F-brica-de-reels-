// Gera uma ilustração com Cloudflare Workers AI (Flux 2 Klein, cota grátis).
// Uso: node gen.mjs <saida.png> <largura> <altura> <seed> "<prompt>"
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const cfg = JSON.parse(readFileSync(join(RAIZ, "config.json"), "utf8"));
const [out, w, h, seed, prompt] = process.argv.slice(2);
const fTok = join(RAIZ, ".cloudflare_token");
const token = process.env.CLOUDFLARE_API_TOKEN || (existsSync(fTok) ? readFileSync(fTok, "utf8").trim() : "proxy-injected");
const modelo = process.env.MODELO || cfg.cloudflare_modelo;
const body = new FormData();
body.append("prompt", prompt);
body.append("width", w); body.append("height", h);
if (seed) body.append("seed", seed);
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.cloudflare_account_id}/ai/run/${modelo}`, {
  method: "POST", headers: { Authorization: `Bearer ${token}` }, body,
});
let buf;
if (r.headers.get("content-type")?.startsWith("image/")) buf = Buffer.from(await r.arrayBuffer());
else { const d = await r.json().catch(() => ({})); if (d.result?.image) buf = Buffer.from(d.result.image, "base64"); else { console.error(r.status, JSON.stringify(d).slice(0, 400)); process.exit(1); } }
writeFileSync(out, buf); console.log("ok", out);
