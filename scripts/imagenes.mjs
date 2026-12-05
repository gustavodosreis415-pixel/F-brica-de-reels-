// Genera una imagen fotorrealista vertical por escena.
// Proveedores: "omniroute" (por defecto: pasa por el router OmniRoute en localhost:20128,
// que reparte entre los proveedores conectados), "cloudflare" (directo) y "gemini".
// Se elige con "proveedor" en escenas.json, en config.json o con --proveedor.
// Lee reels/<slug>/escenas.json y escribe reels/<slug>/imagenes/escena-XX.png (1080x1920).
// Las imágenes que ya existen no se regeneran, salvo --rehacer 3,5.
import { existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from "node:fs";
import { execFileSync, execSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { RAIZ, carpetaReel, leerJSON, claveGemini, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const arg = (n) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const rehacer = (arg("--rehacer") ?? "").split(",").filter(Boolean).map(Number);
const pEsc = join(dir, "escenas.json");
if (!existsSync(pEsc)) salir("Falta escenas.json (npm run esqueleto y luego rellenar los prompts).");
const plan = leerJSON(pEsc);
// Escenas con "original" y sin prompt usan una imagen propia del usuario (npm run vertical).
const vacias = plan.escenas.filter((e) => !e.prompt?.trim() && e.original == null).map((e) => e.id);
if (vacias.length) salir(`Escenas sin prompt: ${vacias.join(", ")}`);
const cfg = existsSync(join(RAIZ, "config.json")) ? leerJSON(join(RAIZ, "config.json")) : {};
const proveedor = arg("--proveedor") || plan.proveedor || cfg.proveedor || "omniroute";
const outDir = join(dir, "imagenes");
mkdirSync(outDir, { recursive: true });

// "estilo_base" de escenas.json (estilo propio de un reel) o de config.json (estilo del canal); si no hay, fotorrealismo.
const estiloBase = plan.estilo_base || cfg.estilo_base ||
  "Photorealistic cinematic photograph, vertical portrait composition with the subject centered, shot on 35mm film, " +
  "natural skin texture, anatomically correct hands with five fingers, realistic eyes, subtle film grain. " +
  "No text, no captions, no logos, no watermarks. Fictional anonymous people only, no real or famous people.";

const agotados = new Set(); // modelos de OmniRoute que fallaron en esta corrida
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---- proveedores: devuelven un Buffer con la imagen (png/jpg) ----
const PROVEEDORES = {
  // Prueba los modelos de config.json → omniroute_cadena en orden. Si uno se queda sin cupo,
  // no tiene cuenta o falla, salta al siguiente y no lo vuelve a usar en esta corrida.
  async omniroute(prompt) {
    const base = process.env.OMNIROUTE_BASE_URL || cfg.omniroute_url || "http://127.0.0.1:20128/v1";
    const cadena = plan.modelo_imagen ? [plan.modelo_imagen] : cfg.omniroute_cadena || [];
    if (!cadena.length) salir("config.json → omniroute_cadena está vacía.");
    const headers = { "Content-Type": "application/json" };
    if (process.env.OMNIROUTE_API_KEY) headers.Authorization = `Bearer ${process.env.OMNIROUTE_API_KEY}`;
    const errores = [];
    // Cada paso es "<proveedor>/<modelo>" o { "modelo": ..., "tamano": "768x1344" } si el
    // proveedor no acepta 1088x1920 (después se recorta a 1080x1920 igual).
    for (const paso of cadena) {
      const modelo = typeof paso === "string" ? paso : paso.modelo;
      const tamano = (typeof paso === "object" && paso.tamano) || "1088x1920";
      if (agotados.has(modelo)) continue;
      const r = await fetch(`${base}/images/generations`, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: modelo, prompt, size: tamano, n: 1, response_format: "b64_json" }),
      }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: e.message } }) }));
      const d = await r.json().catch(() => ({}));
      const img = d.data?.[0];
      if (r.ok && img?.b64_json) return Buffer.from(img.b64_json, "base64");
      if (r.ok && img?.url) return Buffer.from(await (await fetch(img.url)).arrayBuffer());
      errores.push(`${modelo}: ${d.error?.code ?? d.error?.message ?? `HTTP ${r.status}`}`);
      // Sin cupo, sin cuenta o pedido inválido: no tiene sentido insistir con ese modelo.
      if ([400, 401, 402, 403, 404, 429].includes(r.status)) {
        if (!agotados.has(modelo)) console.log(`  ↪ ${modelo} no disponible (${d.error?.code ?? r.status}), sigo con el próximo`);
        agotados.add(modelo);
      }
    }
    const err = new Error(`OmniRoute: ningún proveedor pudo generar la imagen (${errores.join("; ")})`);
    err.reintentar = cadena.some((p) => !agotados.has(typeof p === "string" ? p : p.modelo)); // quedan proveedores con fallas pasajeras
    throw err;
  },

  async cloudflare(prompt) {
    const cuenta = process.env.CLOUDFLARE_ACCOUNT_ID || cfg.cloudflare_account_id;
    if (!cuenta) salir("Falta el Account ID de Cloudflare (config.json → cloudflare_account_id).");
    // El token va como Network secret del entorno (el proxy lo inyecta) o en CLOUDFLARE_API_TOKEN.
    const fTok = join(RAIZ, ".cloudflare_token");
    const token =
      process.env.CLOUDFLARE_API_TOKEN ||
      (existsSync(fTok) ? readFileSync(fTok, "utf8").trim() : "proxy-injected");
    const modelo = plan.modelo_imagen || cfg.cloudflare_modelo || "@cf/black-forest-labs/flux-2-klein-9b";
    // Cada familia de modelos pide los datos de una forma distinta.
    let body, headers = { Authorization: `Bearer ${token}` };
    if (modelo.includes("flux-2")) {
      body = new FormData(); // multipart; tamaño vertical nativo
      body.append("prompt", prompt);
      body.append("width", "1088");
      body.append("height", "1920");
    } else if (modelo.includes("lucid-origin") || modelo.includes("phoenix")) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify({ prompt, width: 1088, height: 1920, steps: 25 });
    } else {
      headers["Content-Type"] = "application/json"; // flux-1-schnell: solo cuadrado
      body = JSON.stringify({ prompt, steps: 8 });
    }
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cuenta}/ai/run/${modelo}`, {
      method: "POST",
      headers,
      body,
    });
    if (r.headers.get("content-type")?.startsWith("image/")) return Buffer.from(await r.arrayBuffer());
    const d = await r.json().catch(() => ({}));
    const img = d.result?.image;
    if (r.ok && img) return Buffer.from(img, "base64");
    const msg = d.errors?.map((e) => `${e.code} ${e.message}`).join("; ") || `HTTP ${r.status}`;
    const err = new Error(`Cloudflare: ${msg}`);
    err.reintentar = r.status === 429 || r.status >= 500;
    throw err;
  },

  async gemini(prompt) {
    const modelo = plan.modelo_imagen || cfg.gemini_modelo || "gemini-3.1-flash-image";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": claveGemini() },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "9:16" } },
      }),
    });
    const d = await r.json();
    if (d.error) {
      const err = new Error(`Gemini ${d.error.code}: ${d.error.message.split("\n")[0]}`);
      err.reintentar = (d.error.code === 429 || d.error.code >= 500) && !/FreeTier/.test(JSON.stringify(d.error));
      throw err;
    }
    const parte = d.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!parte) {
      const err = new Error(`Gemini no devolvió imagen (${d.candidates?.[0]?.finishReason ?? "sin motivo"})`);
      err.reintentar = true;
      throw err;
    }
    return Buffer.from(parte.inlineData.data, "base64");
  },
};
if (!PROVEEDORES[proveedor]) salir(`Proveedor desconocido: ${proveedor}`);
// OmniRoute vive solo mientras dura el contenedor: si no está corriendo, se arranca solo.
if (proveedor === "omniroute") execSync(`bash "${join(RAIZ, "scripts", "omniroute.sh")}"`, { stdio: "inherit" });

async function generar(esc) {
  const prompt = [esc.prompt, plan.estilo, estiloBase].filter(Boolean).join(" ");
  for (let intento = 1; ; intento++) {
    try {
      return await PROVEEDORES[proveedor](prompt);
    } catch (e) {
      if (!e.reintentar || intento >= 4) throw e;
      await espera(4000 * intento);
    }
  }
}

// Normaliza cualquier salida a PNG 1080x1920 (recorte centrado, sin deformar).
function guardarVertical(buf, destino) {
  const tmp = join(tmpdir(), `img-${process.pid}-${Math.random().toString(36).slice(2)}`);
  writeFileSync(tmp, buf);
  execFileSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-i", tmp,
    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920",
    "-frames:v", "1", destino,
  ]);
  unlinkSync(tmp);
}

// Escenas con "original": la imagen generada va a originales/NN.png, junto a las del usuario.
const destino = (e) =>
  e.original != null
    ? join(dir, "originales", `${String(e.original).padStart(2, "0")}.png`)
    : join(outDir, `escena-${String(e.id).padStart(2, "0")}.png`);
if (plan.escenas.some((e) => e.original != null)) mkdirSync(join(dir, "originales"), { recursive: true });
const pendientes = plan.escenas.filter((e) => {
  if (!e.prompt?.trim()) return false;
  const f = destino(e);
  if (rehacer.includes(e.id) && existsSync(f)) unlinkSync(f);
  return !existsSync(f);
});
console.log(`${pendientes.length} imágenes por generar con ${proveedor}`);

// De 3 en 3 para no chocar con el límite por minuto.
const fallos = [];
for (let i = 0; i < pendientes.length; i += 3) {
  await Promise.allSettled(
    pendientes.slice(i, i + 3).map(async (e) => {
      const f = destino(e);
      try {
        guardarVertical(await generar(e), f);
        console.log(`  ✓ escena ${e.id}`);
      } catch (err) {
        fallos.push(e.id);
        console.error(`  ✗ escena ${e.id}: ${err.message}`);
      }
    }),
  );
}
if (fallos.length) salir(`Fallaron las escenas ${fallos.join(", ")}. Vuelve a correr el comando para reintentarlas.`);
console.log("✓ Imágenes listas en", outDir);
