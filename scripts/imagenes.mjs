// Genera una imagen fotorrealista vertical por escena con Gemini.
// Lee reels/<slug>/escenas.json y escribe reels/<slug>/imagenes/escena-XX.png.
// Las imágenes que ya existen no se regeneran (bórralas para rehacerlas),
// salvo que pases --rehacer 3,5 para rehacer escenas concretas.
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { carpetaReel, leerJSON, claveGemini, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const iRe = process.argv.indexOf("--rehacer");
const rehacer = iRe > 0 ? process.argv[iRe + 1].split(",").map(Number) : [];
const pEsc = join(dir, "escenas.json");
if (!existsSync(pEsc)) salir("Falta escenas.json (lo escribe Claude a partir del guion y la transcripción).");
const plan = leerJSON(pEsc);
const vacias = plan.escenas.filter((e) => !e.prompt?.trim()).map((e) => e.id);
if (vacias.length) salir(`Escenas sin prompt: ${vacias.join(", ")}`);
const modelo = plan.modelo_imagen || process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const clave = claveGemini();
const outDir = join(dir, "imagenes");
mkdirSync(outDir, { recursive: true });

const estiloBase =
  "Photorealistic cinematic photograph, vertical 9:16 frame, shot on 35mm film, natural skin texture, " +
  "anatomically correct hands with five fingers, realistic eyes, subtle film grain. " +
  "No text, no captions, no logos, no watermarks. Fictional anonymous people only, no real or famous people.";

async function generar(esc, intento = 1) {
  const prompt = [esc.prompt, plan.estilo, estiloBase].filter(Boolean).join(" ");
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "9:16" } },
      }),
    },
  );
  const d = await r.json();
  if (d.error) {
    if ((d.error.code === 429 || d.error.code >= 500) && intento < 4 && !/FreeTier/.test(JSON.stringify(d.error))) {
      await new Promise((ok) => setTimeout(ok, 5000 * intento));
      return generar(esc, intento + 1);
    }
    throw new Error(`Gemini ${d.error.code}: ${d.error.message.split("\n")[0]}`);
  }
  const parte = d.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!parte) {
    if (intento < 3) return generar(esc, intento + 1);
    throw new Error(`Gemini no devolvió imagen (${d.candidates?.[0]?.finishReason ?? "sin motivo"})`);
  }
  return Buffer.from(parte.inlineData.data, "base64");
}

const pendientes = plan.escenas.filter((e) => {
  const f = join(outDir, `escena-${String(e.id).padStart(2, "0")}.png`);
  if (rehacer.includes(e.id) && existsSync(f)) unlinkSync(f);
  return !existsSync(f);
});
console.log(`${pendientes.length} imágenes por generar con ${modelo}`);

// De 3 en 3 para no chocar con el límite por minuto.
for (let i = 0; i < pendientes.length; i += 3) {
  await Promise.all(
    pendientes.slice(i, i + 3).map(async (e) => {
      const f = join(outDir, `escena-${String(e.id).padStart(2, "0")}.png`);
      const buf = await generar(e);
      writeFileSync(f, buf);
      console.log(`  ✓ escena ${e.id}`);
    }),
  );
}
console.log("✓ Imágenes listas en", outDir);
