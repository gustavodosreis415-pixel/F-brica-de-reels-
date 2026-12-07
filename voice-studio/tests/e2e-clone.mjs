// "Mi voz" de punta a punta en un iPhone emulado contra el servidor Python (Space):
// subir la muestra con consentimiento, generar con la voz clonada y descargar el MP3.
// Uso: BASE_URL=http://localhost:7860 CLONE_SAMPLE=/ruta/muestra.mp3 node tests/e2e-clone.mjs [capturas]
// La muestra no se guarda en el repositorio (es la voz de una persona).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL || "http://localhost:7860";
const SAMPLE = process.env.CLONE_SAMPLE;
assert.ok(SAMPLE, "Falta CLONE_SAMPLE");
const shots = process.argv[2];
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE);
await page.getByRole("button", { name: /Português/ }).click();
await page.getByRole("radio", { name: /Mi voz/ }).first().click();
const panel = page.getByTestId("myvoice");
const consent = panel.getByText("Confirmo que esta voz es mía");
await consent.evaluate((e) => e.scrollIntoView({ block: "center" })); // la barra fija de abajo lo tapa
await consent.click({ force: true }); // ya está centrado y visible: evita el autoscroll de Playwright al borde
await panel.locator("input[type=file]").setInputFiles(SAMPLE);
await panel.getByText(/guardada solo en este dispositivo/).waitFor({ timeout: 60_000 });
await page.locator("textarea").fill("Você sabia que o mar gritou mais alto que uma baleia azul? Em mil novecentos e noventa e sete, um som misterioso foi gravado no Pacífico.");
if (shots) await page.screenshot({ path: `${shots}/clone-1.png`, fullPage: true });
await page.getByRole("button", { name: "Generar audio" }).click();
await page.getByText("Resultado").waitFor({ timeout: 600_000 });
if (shots) await page.screenshot({ path: `${shots}/clone-2.png`, fullPage: true });
const dl = page.getByText("Descargar MP3");
await dl.evaluate((e) => e.scrollIntoView({ block: "center" }));
const [download] = await Promise.all([page.waitForEvent("download"), dl.click({ force: true })]);
const file = await download.path();
assert.ok(statSync(file).size > 50_000, "MP3 demasiado pequeño");

// La muestra persiste en el dispositivo tras recargar.
await page.reload();
await page.getByTestId("myvoice").getByText(/guardada solo en este dispositivo/).waitFor();
assert.deepEqual(errors, []);
console.log(`OK · ${download.suggestedFilename()} · ${statSync(file).size} bytes`);
if (process.env.KEEP) (await import("node:fs")).copyFileSync(file, process.env.KEEP);
await browser.close();
