// Uso: npx tsx scripts/demo.ts <voz> <estilo> <salida.mp3> "texto"
import fs from "node:fs";
import { narrate } from "../src/lib/tts/narrate.ts";
import { settingsFromStyle } from "../src/lib/tts/catalog.ts";
const [voice = "pf_dora", style = "neutral", out = "demo.mp3", text = "Olá! Esta é uma voz gerada no servidor."] = process.argv.slice(2);
const t0 = Date.now();
const r = await narrate({ text, voiceId: voice, settings: settingsFromStyle(style as never), onProgress: (d, t) => process.stderr.write(`\r${d}/${t}`) });
fs.writeFileSync(out, r.mp3);
const secs = (Date.now() - t0) / 1000;
console.log(`\n${out}: ${r.durationSeconds.toFixed(1)} s de audio en ${secs.toFixed(1)} s (x${(r.durationSeconds / secs).toFixed(1)} tiempo real)`);
