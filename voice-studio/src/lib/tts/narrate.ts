import { spawn } from "node:child_process";
import { LOUDNORM, getStyle, getVoice, type StyleId } from "./catalog";
import { SAMPLE_RATE, synthesize } from "./engine";
import { segmentText } from "./text";

// Narración completa: guion → frases → voz → pausas → efectos del estilo → MP3.

const FFMPEG_BIN = process.env.FFMPEG_BIN || "ffmpeg";

export interface NarrateOptions {
  text: string;
  voiceId: string;
  style: StyleId;
  speed: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export interface NarrateResult {
  mp3: Buffer;
  durationSeconds: number;
  segments: number;
}

export function filterChain(style: StyleId): string {
  return [...getStyle(style)!.filters, LOUDNORM].join(",");
}

export async function narrate(opts: NarrateOptions): Promise<NarrateResult> {
  const style = getStyle(opts.style);
  if (!style) throw new Error(`Estilo desconocido: ${opts.style}`);
  if (!getVoice(opts.voiceId)) throw new Error(`Voz desconocida: ${opts.voiceId}`);
  const segments = segmentText(opts.text);
  if (segments.length === 0) throw new Error("El guion está vacío.");

  const ff = spawn(/*turbopackIgnore: true*/
    FFMPEG_BIN,
    [
      "-hide_banner", "-loglevel", "error",
      "-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "pipe:0",
      "-af", filterChain(style.id),
      "-ar", "44100", "-ac", "1",
      "-c:a", "libmp3lame", "-b:a", "128k",
      "-f", "mp3", "pipe:1",
    ],
    { stdio: ["pipe", "pipe", "pipe"] },
  );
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

  const pauseFor = (kind: (typeof segments)[number]["pauseAfter"]) =>
    kind === "paragraph" ? style.pauseParagraph
      : kind === "ellipsis" ? style.pauseEllipsis
        : kind === "sentence" ? style.pauseSentence
          : 0.12;

  let samples = 0;
  try {
    // Pequeño silencio inicial para que el reproductor no corte la primera sílaba.
    const lead = new Float32Array(Math.round(SAMPLE_RATE * 0.15));
    await write(lead);
    samples += lead.length;
    for (let i = 0; i < segments.length; i++) {
      if (opts.signal?.aborted) throw new Error("Cancelado");
      const seg = segments[i];
      const pcm = await synthesize(seg.text, opts.voiceId, opts.speed);
      await write(pcm);
      samples += pcm.length;
      const pause = new Float32Array(Math.round(SAMPLE_RATE * (i === segments.length - 1 ? 0.6 : pauseFor(seg.pauseAfter))));
      await write(pause);
      samples += pause.length;
      opts.onProgress?.(i + 1, segments.length);
    }
  } catch (e) {
    ff.kill("SIGKILL");
    await finished.catch(() => {});
    throw e;
  }
  ff.stdin.end();
  await finished;
  return { mp3: Buffer.concat(chunks), durationSeconds: samples / SAMPLE_RATE, segments: segments.length };
}
