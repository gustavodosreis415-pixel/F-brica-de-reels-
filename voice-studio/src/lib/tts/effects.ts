import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EQ, LOUDNORM, clampControl, type VoiceSettings } from "./catalog";

// Posproducción (efectos de audio, no emociones del modelo). Igual que effects() en space/tts.py.

const FFMPEG_BIN = process.env.FFMPEG_BIN || "ffmpeg";
const CACHE = process.env.TTS_CACHE_DIR || path.join(os.tmpdir(), "voice-studio-cache");

/** Cadena de filtros de ffmpeg. needsIr: requiere la respuesta al impulso como 2.ª entrada. */
export function effects(rate: number, s: VoiceSettings): { graph: string; needsIr: boolean } {
  const chain: string[] = [];
  const pitch = clampControl("pitch", s.pitch);
  if (Math.abs(pitch) >= 0.05) {
    const f = 2 ** (pitch / 12);
    chain.push(`asetrate=${Math.round(rate * f)}`, `aresample=${rate}`, `atempo=${(1 / f).toFixed(5)}`);
  }
  chain.push(...(EQ[s.eq] ?? EQ.flat));
  const comp = clampControl("compression", s.compression);
  if (comp > 0) {
    chain.push(
      `acompressor=threshold=${(-12 - 10 * comp).toFixed(1)}dB:ratio=${(1 + 2.5 * comp).toFixed(2)}` +
        `:attack=20:release=250:knee=6:makeup=${(1 + 0.5 * comp).toFixed(2)}`,
    );
  }
  const rev = clampControl("reverb", s.reverb);
  const tail = `${LOUDNORM},aresample=44100`;
  if (rev <= 0) return { graph: `[0:a]${chain.join(",")},${tail}[out]`, needsIr: false };
  return {
    graph:
      `[0:a]${chain.join(",")},asplit=2[dry][wsrc];` +
      `[wsrc][1:a]afir=gtype=peak[wet];` +
      `[dry][wet]amix=inputs=2:weights='1 ${rev.toFixed(3)}':normalize=0:duration=first,${tail}[out]`,
    needsIr: true,
  };
}

/** Respuesta al impulso sintética de sala: ruido rosa con caída exponencial y predelay. */
export function impulseResponse(rate: number): string {
  const file = path.join(CACHE, `ir_${rate}.wav`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp.wav`;
    execFileSync(FFMPEG_BIN, [
      "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
      "-i", `anoisesrc=d=1.4:c=pink:r=${rate}:a=0.6:s=7`,
      "-af", "afade=t=out:st=0:d=1.4:curve=exp,highpass=f=300,lowpass=f=4200,adelay=22,volume=0.6",
      "-ac", "1", tmp,
    ]);
    fs.renameSync(tmp, file);
  }
  return file;
}

/** Quita silencios del borde sin cortar finales suaves (margen + fundido de 20 ms). */
export function trimSilence(pcm: Float32Array, rate: number, threshold = 0.002): Float32Array {
  let start = 0;
  let end = pcm.length - 1;
  while (start <= end && Math.abs(pcm[start]) < threshold) start++;
  while (end >= start && Math.abs(pcm[end]) < threshold) end--;
  if (start > end) return new Float32Array(0);
  const out = pcm.slice(Math.max(0, start - Math.round(rate * 0.03)), Math.min(pcm.length, end + Math.round(rate * 0.09)));
  const fade = Math.min(out.length, Math.round(rate * 0.02));
  for (let i = 0; i < fade; i++) {
    out[i] *= i / fade;
    out[out.length - 1 - i] *= i / fade;
  }
  return out;
}
