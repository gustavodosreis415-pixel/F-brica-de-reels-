// Catálogo de voces y estilos. Sin dependencias de servidor: lo usan tanto la UI como la API.
// Los datos viven en catalog.json, compartido con el servidor Python del Space (space/).
import data from "./catalog.json";

export type Language = "pt-br" | "es";
export type Gender = "female" | "male";

export interface Voice {
  id: string; // id del archivo de estilo de Kokoro (voices/<id>.bin)
  name: string;
  language: Language;
  gender: Gender;
  description: string;
}

// Voces abiertas de Kokoro-82M (Apache 2.0). Fonemas generados con espeak-ng.
export const VOICES = data.voices as Voice[];

export const LANGUAGES: { id: Language; label: string; flag: string }[] = [
  { id: "pt-br", label: "Português (Brasil)", flag: "🇧🇷" },
  { id: "es", label: "Español", flag: "🇪🇸" },
];

export type StyleId = "neutral" | "documental" | "misterio" | "terror";

export interface NarrationStyle {
  id: StyleId;
  label: string;
  description: string;
  speed: number; // velocidad sugerida (el usuario la puede cambiar)
  pauseSentence: number; // segundos de silencio tras cada frase
  pauseParagraph: number; // segundos tras cada párrafo
  pauseEllipsis: number; // segundos tras "..." (suspenso)
  filters: string[]; // cadena de efectos de ffmpeg
}

export const STYLES = data.styles as NarrationStyle[];

export const MIN_SPEED = data.limits.minSpeed;
export const MAX_SPEED = data.limits.maxSpeed;
// ~25 minutos de narración a velocidad normal (≈ 15 caracteres por segundo).
export const MAX_CHARS = data.limits.maxChars;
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
