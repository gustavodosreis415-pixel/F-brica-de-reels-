// Catálogo de voces, motores y estilos. Sin dependencias de servidor: lo usan la UI y la API.
// Los datos viven en catalog.json, compartido con el servidor Python del Space (space/).
import data from "./catalog.json";

export type Language = "pt-br" | "es";
export type Gender = "female" | "male";
export type EngineId = "kokoro" | "piper" | "clone";

export interface Voice {
  id: string;
  name: string;
  language: Language;
  gender: Gender;
  engine: EngineId;
  description: string;
  accent: string;
  model?: string; // Piper: ruta del modelo en rhasspy/piper-voices
  speaker?: number; // Piper multi-hablante
  needsReference?: boolean; // clon: necesita la muestra de voz del usuario
  favorite?: boolean; // elegida por el usuario al comparar (va primero y viene preseleccionada)
}

export interface EngineInfo {
  label: string;
  license: string;
  description: string;
}

export const VOICES = data.voices as Voice[];
export const ENGINES = data.engines as Record<EngineId, EngineInfo>;

export const LANGUAGES: { id: Language; label: string; flag: string }[] = [
  { id: "pt-br", label: "Português (Brasil)", flag: "🇧🇷" },
  { id: "es", label: "Español", flag: "🇪🇸" },
];

export type StyleId = "neutral" | "documental" | "misterio" | "terror";
export type EqId = "flat" | "presence" | "warm" | "dark";

// Un estilo es solo un conjunto de valores iniciales para los controles: no es una emoción del modelo.
export interface NarrationStyle {
  id: StyleId;
  label: string;
  description: string;
  speed: number; // motor TTS
  pauses: number; // multiplicador de silencios entre frases
  pitch: number; // semitonos (posproducción)
  reverb: number; // 0..0.5 proporción de sala (posproducción)
  compression: number; // 0..1 (posproducción)
  eq: EqId;
}

export const STYLES = data.styles as NarrationStyle[];
export const PAUSES = data.pauses as Record<"sentence" | "paragraph" | "ellipsis" | "none", number>;
export const EQ = data.eq as Record<EqId, string[]>;
export type ControlId = "pauses" | "pitch" | "reverb" | "compression" | "variation";
export const CONTROLS = data.controls as Record<ControlId, [number, number]>;

export const MIN_SPEED = data.limits.minSpeed;
export const MAX_SPEED = data.limits.maxSpeed;
// ~25 minutos de narración a velocidad normal (≈ 15 caracteres por segundo).
export const MAX_CHARS = data.limits.maxChars;
export const MAX_COMPARE_CHARS = data.limits.maxCompareChars;
export const MAX_SEGMENT_CHARS = data.limits.maxSegmentChars;
export const CHARS_PER_SECOND = data.limits.charsPerSecond;
export const LOUDNORM = data.loudnorm;

export function getVoice(id: string): Voice | undefined {
  return VOICES.find((v) => v.id === id);
}

export function getStyle(id: string): NarrationStyle | undefined {
  return STYLES.find((s) => s.id === id);
}

export function estimateSeconds(text: string, speed: number): number {
  return Math.round(text.trim().length / CHARS_PER_SECOND / speed);
}

export function clampControl(id: ControlId, value: number): number {
  const [lo, hi] = CONTROLS[id];
  return Math.min(hi, Math.max(lo, value));
}

/** Ajustes de una narración: los del estilo, con lo que el usuario haya cambiado encima. */
export interface VoiceSettings {
  speed: number;
  pauses: number;
  pitch: number;
  reverb: number;
  compression: number;
  eq: EqId;
  variation?: number; // solo Piper
  ptPhonemes?: "classic" | "brasil"; // solo Kokoro pt-BR en el servidor Python
}

export function settingsFromStyle(id: StyleId, overrides: Partial<VoiceSettings> = {}): VoiceSettings {
  const s = getStyle(id) ?? STYLES[0];
  const base: VoiceSettings = { speed: s.speed, pauses: s.pauses, pitch: s.pitch, reverb: s.reverb, compression: s.compression, eq: s.eq };
  for (const [k, v] of Object.entries(overrides)) if (v !== undefined && v !== null) (base as unknown as Record<string, unknown>)[k] = v;
  return base;
}
