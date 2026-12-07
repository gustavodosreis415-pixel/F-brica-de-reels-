// Transcribe un MP3 con Whisper (transformers.js) para comprobar que la voz dice el texto.
// Uso: npx tsx scripts/transcribe.mts <archivo.mp3> <pt|es>
import { execFileSync } from "node:child_process";
import { pipeline, env } from "@huggingface/transformers";
import path from "node:path";

env.cacheDir = process.env.MODEL_CACHE_DIR || path.join(process.cwd(), ".models");

export async function transcribe(file: string, language: "portuguese" | "spanish"): Promise<string> {
  const pcm = execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", "16000", "pipe:1"], { maxBuffer: 1 << 30 });
  const audio = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
  const asr = await pipeline("automatic-speech-recognition", process.env.WHISPER_MODEL || "onnx-community/whisper-base");
  // El troceado propio de Whisper (chunk_length_s) a veces salta frases enteras en audios largos
  // con pausas. Cortamos nosotros en ventanas de ≤ 28 s por el punto más silencioso, sin solapar.
  const texts: string[] = [];
  for (const [a, b] of windows(audio, 16000)) {
    const out = await asr(audio.subarray(a, b), { language, task: "transcribe" });
    texts.push((Array.isArray(out) ? out[0] : out).text.trim());
  }
  return texts.join(" ").replace(/\s+/g, " ").trim();
}

function windows(audio: Float32Array, rate: number, min = 18, max = 28): [number, number][] {
  const frame = Math.round(rate * 0.05);
  const res: [number, number][] = [];
  let start = 0;
  while (audio.length - start > max * rate) {
    let best = start + max * rate;
    let bestE = Infinity;
    for (let f = start + min * rate; f + frame <= start + max * rate; f += frame) {
      let e = 0;
      for (let i = f; i < f + frame; i++) e += audio[i] * audio[i];
      if (e < bestE) [bestE, best] = [e, f + (frame >> 1)];
    }
    res.push([start, best]);
    start = best;
  }
  res.push([start, audio.length]);
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, lang = "pt"] = process.argv.slice(2);
  console.log(await transcribe(file, lang === "es" ? "spanish" : "portuguese"));
}
