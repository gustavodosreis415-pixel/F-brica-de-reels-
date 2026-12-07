// Prueba de punta a punta en un iPhone emulado: genera audio real desde la interfaz.
// Uso: BASE_URL=http://localhost:3000 node tests/e2e.mjs [carpeta-capturas]
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const shots = process.argv[2];
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE);
await page.getByText("Voice AI Studio").first().waitFor();
await page.getByRole("button", { name: /Español/ }).click();
await page.getByText("Mateo").click();
await page.getByRole("button", { name: /Misterio/ }).click();
await page.locator("textarea").fill("La puerta se abrió sola… Nadie había entrado en esa casa desde 1987.\n\nY sin embargo, alguien había dejado una vela encendida.");
if (shots) await page.screenshot({ path: `${shots}/1-crear.png`, fullPage: true });
await page.getByRole("button", { name: "Generar audio" }).click();
await page.getByText("Resultado").waitFor({ timeout: 120_000 });
if (shots) await page.screenshot({ path: `${shots}/2-resultado.png`, fullPage: true });

// El reproductor tiene un MP3 real con duración.
const dur = await page.locator("audio").first().evaluate(async (a) => {
  if (!a.duration || Number.isNaN(a.duration)) await new Promise((r) => a.addEventListener("loadedmetadata", r, { once: true }));
  return a.duration;
});
assert.ok(dur > 4, `duración inesperada: ${dur}`);

// Descarga.
const [download] = await Promise.all([page.waitForEvent("download"), page.getByText("Descargar MP3").click()]);
assert.match(download.suggestedFilename(), /\.mp3$/);
const path = await download.path();
const { statSync } = await import("node:fs");
assert.ok(statSync(path).size > 20_000, "MP3 demasiado pequeño");

// Historial persistente (IndexedDB) tras recargar.
await page.reload();
await page.getByRole("button", { name: /Historial \(1\)/ }).click();
await page.getByText("La puerta se abrió sola").waitFor();
if (shots) await page.screenshot({ path: `${shots}/3-historial.png`, fullPage: true });

assert.deepEqual(errors, []);
console.log(`OK · audio de ${dur.toFixed(1)} s · ${download.suggestedFilename()} · ${statSync(path).size} bytes`);
if (process.env.KEEP) {
  const { copyFileSync } = await import("node:fs");
  copyFileSync(path, process.env.KEEP);
}
await browser.close();
