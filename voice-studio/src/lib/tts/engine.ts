import fs from "node:fs/promises";
import path from "node:path";
import { StyleTextToSpeech2Model, AutoTokenizer, Tensor, env } from "@huggingface/transformers";
import type { PreTrainedTokenizer } from "@huggingface/transformers";
import { getVoice } from "./catalog";
import { phonemize } from "./phonemize";

// Motor TTS: Kokoro-82M (Apache 2.0) en ONNX, ejecutado en la CPU del servidor.

export const SAMPLE_RATE = 24_000;
const MODEL_ID = process.env.KOKORO_MODEL || "onnx-community/Kokoro-82M-v1.0-ONNX";
const DTYPE = (process.env.KOKORO_DTYPE || "fp32") as "fp32" | "q8" | "fp16" | "q4";
const CACHE_DIR = process.env.MODEL_CACHE_DIR || path.join(process.cwd(), ".models");
const MAX_TOKENS = 510;

env.cacheDir = CACHE_DIR;

interface Loaded {
  model: StyleTextToSpeech2Model;
  tokenizer: PreTrainedTokenizer;
}

let loading: Promise<Loaded> | null = null;
const voiceCache = new Map<string, Float32Array>();

export function loadModel(): Promise<Loaded> {
  if (!loading) {
    loading = (async () => {
      const [model, tokenizer] = await Promise.all([
        StyleTextToSpeech2Model.from_pretrained(MODEL_ID, { dtype: DTYPE, device: "cpu" }),
        AutoTokenizer.from_pretrained(MODEL_ID),
      ]);
      return { model, tokenizer };
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

async function loadVoice(id: string): Promise<Float32Array> {
  const cached = voiceCache.get(id);
  if (cached) return cached;
  if (!getVoice(id)) throw new Error(`Voz desconocida: ${id}`);
  const file = path.join(CACHE_DIR, "voices", `${id}.bin`);
  let buf: Buffer;
  try {
    buf = await fs.readFile(file);
  } catch {
    const res = await fetch(`https://huggingface.co/${MODEL_ID}/resolve/main/voices/${id}.bin`);
    if (!res.ok) throw new Error(`No se pudo descargar la voz ${id} (${res.status})`);
    buf = Buffer.from(await res.arrayBuffer());
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buf);
  }
  const data = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4).slice();
  voiceCache.set(id, data);
  return data;
}

/** Sintetiza una frase. Devuelve PCM float32 mono a 24 kHz. */
export async function synthesize(text: string, voiceId: string, speed: number): Promise<Float32Array> {
  const voice = getVoice(voiceId);
  if (!voice) throw new Error(`Voz desconocida: ${voiceId}`);
  const [{ model, tokenizer }, style] = await Promise.all([loadModel(), loadVoice(voiceId)]);
  const phonemes = await phonemize(text, voice.language);
  if (!phonemes) return new Float32Array(0);
  const { input_ids } = tokenizer(phonemes, { truncation: true, max_length: MAX_TOKENS });
  const n = Math.min(Math.max(input_ids.dims.at(-1)! - 2, 0), 509);
  const ref = style.slice(256 * n, 256 * n + 256);
  const { waveform } = await model({
    input_ids,
    style: new Tensor("float32", ref, [1, 256]),
    speed: new Tensor("float32", [speed], [1]),
  });
  return trimSilence(waveform.data as Float32Array);
}

// Quita el silencio que Kokoro deja al principio y al final (las pausas las ponemos nosotros).
function trimSilence(pcm: Float32Array, threshold = 0.004): Float32Array {
  let start = 0;
  let end = pcm.length - 1;
  while (start < end && Math.abs(pcm[start]) < threshold) start++;
  while (end > start && Math.abs(pcm[end]) < threshold) end--;
  const pad = Math.round(SAMPLE_RATE * 0.03);
  return pcm.slice(Math.max(0, start - pad), Math.min(pcm.length, end + pad));
}

/** Descarga el modelo y todas las voces (se usa al construir la imagen Docker). */
export async function prefetchAll(): Promise<void> {
  await loadModel();
  const { VOICES } = await import("./catalog");
  for (const v of VOICES) await loadVoice(v.id);
}
