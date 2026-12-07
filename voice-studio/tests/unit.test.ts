import { test } from "node:test";
import assert from "node:assert/strict";
import { segmentText, normalizeText } from "../src/lib/tts/text.ts";
import { espeakToKokoro, phonemize } from "../src/lib/tts/phonemize.ts";
import { parseGenerateRequest } from "../src/lib/validate.ts";
import { VOICES, MAX_CHARS } from "../src/lib/tts/catalog.ts";
import { effects } from "../src/lib/tts/effects.ts";
import { STYLES, settingsFromStyle } from "../src/lib/tts/catalog.ts";

test("hay voz masculina y femenina en cada idioma (Kokoro, disponible en todos los servidores)", () => {
  for (const lang of ["pt-br", "es"]) {
    const genders = new Set(VOICES.filter((v) => v.language === lang && v.engine === "kokoro").map((v) => v.gender));
    assert.deepEqual([...genders].sort(), ["female", "male"]);
  }
});

test("normaliza puntos suspensivos y comillas", () => {
  assert.equal(normalizeText("Hola...  «mundo»"), 'Hola… "mundo"');
});

test("divide en frases y marca pausas", () => {
  const segs = segmentText("Era de noche. Nadie respondió…\n\nEl Sr. Gómez abrió la puerta!");
  assert.deepEqual(segs.map((s) => s.text), ["Era de noche.", "Nadie respondió…", "El Sr. Gómez abrió la puerta!"]);
  assert.deepEqual(segs.map((s) => s.pauseAfter), ["sentence", "paragraph", "none"]);
  assert.deepEqual(segs.map((s) => s.index), [0, 1, 2]);
  assert.deepEqual(segs.map((s) => s.paragraph), [0, 0, 1]);
});

test("parte frases muy largas en trozos manejables", () => {
  const long = Array.from({ length: 80 }, (_, i) => `palabra${i}`).join(" ") + ", " + "otra ".repeat(40) + ".";
  const segs = segmentText(long);
  assert.ok(segs.length > 1);
  assert.ok(segs.every((s) => s.text.length <= 220));
});

test("guion de 25 minutos se segmenta rápido", () => {
  const text = "Esta é uma frase de teste para o roteiro longo, com vírgulas e pausas. ".repeat(340);
  const t0 = Date.now();
  const segs = segmentText(text);
  assert.ok(segs.length >= 340);
  assert.ok(Date.now() - t0 < 500);
});

test("mapea africadas y diptongos de espeak al vocabulario de Kokoro", () => {
  assert.equal(espeakToKokoro("t^ʃˌiɲæ  e^ɪ d^ʒ"), "ʧˌiɲæ A ʤ");
});

test("fonemiza pt-BR y español conservando la puntuación", async () => {
  const pt = await phonemize("Olá, tudo bem?", "pt-br");
  assert.match(pt, /,/);
  assert.match(pt, /\?$/);
  const es = await phonemize("¡Hola, mundo!", "es");
  assert.match(es, /^ˈ?o/);
  assert.match(es, /!$/);
});

test("valida la petición", () => {
  assert.equal(typeof parseGenerateRequest({ text: "", voiceId: "pf_dora" }), "string");
  assert.equal(typeof parseGenerateRequest({ text: "x".repeat(MAX_CHARS + 1), voiceId: "pf_dora" }), "string");
  assert.equal(typeof parseGenerateRequest({ text: "Oi", voiceId: "nope" }), "string");
  assert.equal(typeof parseGenerateRequest({ text: "Oi", voiceId: "pf_dora", speed: 3 }), "string");
  const ok = parseGenerateRequest({ text: " Oi ", voiceId: "pf_dora", style: "terror", speed: 0.884, pitch: -2, reverb: 0.1 });
  assert.ok(typeof ok !== "string");
  assert.equal(ok.text, "Oi");
  assert.equal(ok.speed, 0.88);
  assert.equal(ok.settings.pitch, -2);
  assert.equal(ok.settings.reverb, 0.1);
  assert.equal(ok.settings.pauses, STYLES.find((s) => s.id === "terror")!.pauses);
  assert.equal(typeof parseGenerateRequest({ text: "Oi", voiceId: "pf_dora", reverb: 2 }), "string");
  assert.equal(typeof parseGenerateRequest({ text: "Oi", voiceId: "piper-faber" }), "string", "Node no tiene Piper");
  assert.equal(typeof parseGenerateRequest({ text: "Oi", voiceId: "piper-faber" }, { engines: ["kokoro", "piper"] }), "object");
});

test("cada estilo termina normalizando volumen y ninguno usa eco repetido", () => {
  for (const s of STYLES) {
    const { graph } = effects(24000, settingsFromStyle(s.id));
    assert.match(graph, /loudnorm/);
    assert.doesNotMatch(graph, /aecho/);
  }
  const { graph, needsIr } = effects(24000, settingsFromStyle("neutral", { pitch: -2, reverb: 0.2 }));
  assert.ok(needsIr);
  assert.match(graph, /asetrate=21382/);
});
