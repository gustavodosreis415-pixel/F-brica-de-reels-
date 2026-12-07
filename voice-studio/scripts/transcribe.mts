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
  const out = await asr(audio, { language, task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
  return (Array.isArray(out) ? out[0] : out).text.trim();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, lang = "pt"] = process.argv.slice(2);
  console.log(await transcribe(file, lang === "es" ? "spanish" : "portuguese"));
}
