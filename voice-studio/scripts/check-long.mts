// Verifica con Whisper que un MP3 contiene el guion largo completo, en orden y sin párrafos repetidos.
// Uso: npx tsx scripts/check-long.mts <archivo.mp3> <pt|es>
import fs from "node:fs";
import path from "node:path";
import { transcribe } from "./transcribe.mts";

// Una palabra clave única por párrafo de tests/fixtures/long_<lang>.txt.
export const MARKERS = {
  pt: ["santos", "florianopolis", "cozinha", "bartolomeu", "janeiro", "tempestade", "bahia", "segredo"],
  es: ["montevideo", "plata", "cocina", "bartolome", "buenos", "tormenta", "patagonia", "secreto"],
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]+/g) ?? [];

export async function checkLong(file: string, lang: "pt" | "es") {
  const text = await transcribe(file, lang === "pt" ? "portuguese" : "spanish");
  const heard = norm(text);
  const ref = norm(fs.readFileSync(path.join(import.meta.dirname, "..", "tests", "fixtures", `long_${lang}.txt`), "utf8"));
  const positions = MARKERS[lang].map((m) => heard.flatMap((w, i) => (w.startsWith(m) ? [i] : [])));
  const heardSet = new Set(heard);
  const coverage = ref.filter((w) => heardSet.has(w)).length / ref.length;
  return {
    text,
    coverage,
    counts: positions.map((p) => p.length),
    ordered: positions.every((p, i) => i === 0 || (p[0] ?? -1) > (positions[i - 1][0] ?? Infinity)),
    words: heard.length,
    refWords: ref.length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, lang = "pt"] = process.argv.slice(2);
  const r = await checkLong(file, lang as "pt" | "es");
  console.log(JSON.stringify({ ...r, text: undefined }, null, 0));
  const ok = r.counts.every((c) => c === 1) && r.ordered && r.coverage >= 0.85;
  console.log(ok ? "OK: guion completo, en orden, sin repeticiones" : "FALLO");
  process.exit(ok ? 0 : 1);
}
