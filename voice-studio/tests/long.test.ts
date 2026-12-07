// Guion largo real (8 párrafos distintos) con Kokoro: Whisper debe oír cada párrafo una vez y en orden.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { narrate } from "../src/lib/tts/narrate.ts";
import { settingsFromStyle } from "../src/lib/tts/catalog.ts";
import { checkLong } from "../scripts/check-long.mts";

for (const [lang, voiceId, style] of [["pt", "pm_alex", "documental"], ["es", "em_alex", "terror"]] as const) {
  test(`guion largo ${lang} (${voiceId}, ${style}) completo y sin repeticiones`, { timeout: 900_000 }, async () => {
    const text = fs.readFileSync(path.join(import.meta.dirname, "fixtures", `long_${lang}.txt`), "utf8");
    const r = await narrate({ text, voiceId, settings: settingsFromStyle(style) });
    const file = path.join(os.tmpdir(), `vas-long-${lang}.mp3`);
    fs.writeFileSync(file, r.mp3);
    assert.deepEqual(r.order, [...Array(r.segments).keys()]);
    const c = await checkLong(file, lang);
    console.log(`  ${lang}: ${r.durationSeconds.toFixed(0)} s · cobertura ${(c.coverage * 100).toFixed(0)}% · claves ${c.counts.join(",")}`);
    assert.ok(c.counts.every((n) => n === 1), `claves: ${c.counts}`);
    assert.ok(c.ordered, "párrafos fuera de orden");
    assert.ok(c.coverage >= 0.85, `cobertura ${c.coverage}`);
  });
}
