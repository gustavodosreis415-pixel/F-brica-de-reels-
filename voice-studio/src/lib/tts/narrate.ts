import { spawn } from "node:child_process";
import { MAX_SPEED, MIN_SPEED, PAUSES, clampControl, getVoice, type Voice, type VoiceSettings } from "./catalog";
import { SAMPLE_RATE, synthesize } from "./engine";
import { effects, impulseResponse, trimSilence } from "./effects";
import { segmentText, type Segment } from "./text";

// Narración completa: guion → frases → voz → pausas → posproducción → MP3.
// El servidor Node solo incluye el motor Kokoro; Piper vive en el servidor Python (space/).

const FFMPEG_BIN = process.env.FFMPEG_BIN || "ffmpeg";

/** Sintetiza un lote de fragmentos. Debe devolver exactamente un audio por fragmento. */
export type SynthFn = (batch: Segment[], voice: Voice, settings: VoiceSettings) => Promise<Float32Array[]>;

const kokoroSynth: SynthFn = async (batch, voice, s) => {
  const out: Float32Array[] = [];
  for (const seg of batch) out.push(await synthesize(seg.text, voice.id, s.speed));
  return out;
};

export interface NarrateOptions {
  text: string;
  voiceId: string;
  settings: VoiceSettings;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
  synth?: SynthFn; // pruebas
  rate?: number;
  batchSize?: number;
}

export interface NarrateResult {
  mp3: Buffer;
  durationSeconds: number;
  segments: number;
  engine: string;
  order: number[]; // índices sintetizados en orden (pruebas de integridad)
}

export async function narrate(opts: NarrateOptions): Promise<NarrateResult> {
  const voice = getVoice(opts.voiceId);
  if (!voice) throw new Error(`Voz desconocida: ${opts.voiceId}`);
  if (!opts.synth && voice.engine !== "kokoro") throw new Error(`El motor ${voice.engine} solo está en el servidor Python.`);
  const segments = segmentText(opts.text);
  if (segments.length === 0) throw new Error("El guion está vacío.");
  const settings = { ...opts.settings, speed: Math.min(MAX_SPEED, Math.max(MIN_SPEED, opts.settings.speed)) };
  const pauseScale = clampControl("pauses", settings.pauses);
  const rate = opts.rate ?? SAMPLE_RATE;
  const synth = opts.synth ?? kokoroSynth;
  const batchSize = opts.batchSize ?? 8;

  const { graph, needsIr } = effects(rate, settings);
  const args = ["-hide_banner", "-loglevel", "error", "-f", "f32le", "-ar", String(rate), "-ac", "1", "-i", "pipe:0"];
  if (needsIr) args.push("-i", impulseResponse(rate));
  args.push("-filter_complex", graph, "-map", "[out]", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1");
  const ff = spawn(/*turbopackIgnore: true*/ FFMPEG_BIN, args, { stdio: ["pipe", "pipe", "pipe"] });
  const chunks: Buffer[] = [];
  let stderr = "";
  ff.stdout.on("data", (d: Buffer) => chunks.push(d));
  ff.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
  const finished = new Promise<void>((resolve, reject) => {
    ff.on("error", (e) => reject(new Error(`No se pudo ejecutar ffmpeg: ${e.message}`)));
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg falló (${code}): ${stderr}`))));
  });
  ff.stdin.on("error", () => {}); // si ffmpeg muere, el error sale por "close"

  const write = (pcm: Float32Array) =>
    new Promise<void>((resolve) => {
      const ok = ff.stdin.write(Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
      if (ok) resolve();
      else ff.stdin.once("drain", resolve);
    });

  let samples = 0;
  const order: number[] = [];
  const emit = async (pcm: Float32Array) => {
    await write(pcm);
    samples += pcm.length;
  };
  try {
    await emit(new Float32Array(Math.round(rate * 0.15)));
    for (let start = 0; start < segments.length; start += batchSize) {
      if (opts.signal?.aborted) throw new Error("Cancelado");
      const batch = segments.slice(start, start + batchSize);
      const audio = await synth(batch, voice, settings);
      if (audio.length !== batch.length) throw new Error("El motor devolvió un número de fragmentos distinto al pedido.");
      for (let i = 0; i < batch.length; i++) {
        const seg = batch[i];
        order.push(seg.index);
        await emit(trimSilence(audio[i], rate));
        const last = seg.index === segments.length - 1;
        const gap = last ? 0.6 : PAUSES[seg.pauseAfter] * (seg.pauseAfter === "none" ? 1 : pauseScale);
        await emit(new Float32Array(Math.round(rate * gap)));
      }
      opts.onProgress?.(Math.min(start + batchSize, segments.length), segments.length);
    }
  } catch (e) {
    ff.kill("SIGKILL");
    await finished.catch(() => {});
    throw e;
  }
  ff.stdin.end();
  await finished;
  return { mp3: Buffer.concat(chunks), durationSeconds: samples / rate, segments: segments.length, engine: voice.engine, order };
}
