// Integración: genera audio real y lo transcribe con Whisper para comprobar que dice el texto.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { narrate } from "../src/lib/tts/narrate.ts";
import { settingsFromStyle } from "../src/lib/tts/catalog.ts";
import { transcribe } from "../scripts/transcribe.mts";

const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g) ?? [];
function overlap(expected: string, got: string) {
  const g = new Set(words(got));
  const e = words(expected);
  return e.filter((w) => g.has(w)).length / e.length;
}

const cases = [
  { voiceId: "pm_alex", style: "documental", lang: "portuguese", text: "O farol ficou aceso durante quarenta anos. Ninguém sabia quem cuidava dele." },
  { voiceId: "pf_dora", style: "terror", lang: "portuguese", text: "Ela ouviu passos no corredor. Mas estava sozinha em casa." },
  { voiceId: "ef_dora", style: "misterio", lang: "spanish", text: "El mensaje llegó a medianoche. Nadie sabía quién lo había enviado." },
  { voiceId: "em_santa", style: "neutral", lang: "spanish", text: "Durante siglos, este bosque guardó un secreto que nadie pudo explicar." },
] as const;

for (const c of cases) {
  test(`${c.voiceId} (${c.style}) dice el texto`, { timeout: 300_000 }, async () => {
    const r = await narrate({ text: c.text, voiceId: c.voiceId, settings: settingsFromStyle(c.style, { speed: 1 }) });
    assert.ok(r.durationSeconds > 2, "audio demasiado corto");
    const file = path.join(os.tmpdir(), `vas-test-${c.voiceId}.mp3`);
    fs.writeFileSync(file, r.mp3);
    const heard = await transcribe(file, c.lang);
    const score = overlap(c.text, heard);
    console.log(`  ${c.voiceId}: ${(score * 100).toFixed(0)}% · "${heard}"`);
    assert.ok(score >= 0.8, `solo coincide el ${(score * 100).toFixed(0)}%: "${heard}"`);
  });
}
