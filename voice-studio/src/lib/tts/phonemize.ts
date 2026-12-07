import { spawn } from "node:child_process";
import type { Language } from "./catalog";

// Texto → fonemas IPA con espeak-ng (el mismo método que usa Kokoro para pt-BR y español),
// conservando la puntuación para que el modelo haga las pausas y la entonación.

const ESPEAK_BIN = process.env.ESPEAK_BIN || "espeak-ng";
// Español: seseo latinoamericano (es-419) en lugar del castellano con θ.
const ESPEAK_VOICE: Record<Language, string> = { "pt-br": "pt-br", es: "es-419" };

// Puntuación que entiende el vocabulario de Kokoro.
const KEEP_PUNCT = new Set([";", ":", ",", ".", "!", "?", "—", "…", '"', "(", ")"]);
const PUNCT_RE = /([;:,.!?—…"()¡¿]+)/;

// Diptongos y africadas de espeak (con tie "^") → símbolos de Kokoro (igual que misaki).
const E2M: [string, string][] = Object.entries({
  "a^ɪ": "I",
  "a^ʊ": "W",
  "d^z": "ʣ",
  "d^ʒ": "ʤ",
  "e^ɪ": "A",
  "o^ʊ": "O",
  "ə^ʊ": "Q",
  "s^s": "S",
  "t^s": "ʦ",
  "t^ʃ": "ʧ",
  "ɔ^ɪ": "Y",
}).sort((a, b) => b[0].length - a[0].length);

function runEspeak(text: string, language: Language): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(/*turbopackIgnore: true*/ ESPEAK_BIN, ["-q", "--ipa", "--tie=^", "-v", ESPEAK_VOICE[language]], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    p.stdout.setEncoding("utf8").on("data", (d) => (out += d));
    p.stderr.setEncoding("utf8").on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`No se pudo ejecutar espeak-ng (${e.message}). ¿Está instalado?`)));
    p.on("close", (code) => {
      if (code !== 0) return reject(new Error(`espeak-ng terminó con código ${code}: ${err}`));
      resolve(out.split("\n").map((l) => l.trim()).filter(Boolean).join(" "));
    });
    p.stdin.end(text);
  });
}

export function espeakToKokoro(ipa: string): string {
  let ps = ipa;
  for (const [from, to] of E2M) ps = ps.split(from).join(to);
  return ps
    .replace(/\^/g, "")
    .replace(/-/g, "") // igual que misaki (espeak < 2.0)
    .replace(/[‍̩̪]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPunct(p: string): string {
  return [...p].filter((c) => KEEP_PUNCT.has(c)).join("");
}

export async function phonemize(text: string, language: Language): Promise<string> {
  const parts = text.split(PUNCT_RE).filter((p) => p.length > 0);
  const converted = await Promise.all(
    parts.map(async (part) => {
      if (PUNCT_RE.test(part) && part.match(PUNCT_RE)?.[0] === part) {
        return { punct: true, value: cleanPunct(part) };
      }
      if (!/[\p{L}\p{N}]/u.test(part)) return { punct: false, value: "" };
      return { punct: false, value: espeakToKokoro(await runEspeak(part.trim(), language)) };
    }),
  );
  let out = "";
  for (const c of converted) {
    if (!c.value) continue;
    if (c.punct) out = out.trimEnd() + c.value + " ";
    else out += c.value + " ";
  }
  return out.replace(/\s+/g, " ").trim();
}
