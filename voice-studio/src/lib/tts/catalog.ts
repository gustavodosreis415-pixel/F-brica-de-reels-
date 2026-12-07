// Catálogo de voces y estilos. Sin dependencias de servidor: lo usan tanto la UI como la API.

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
export const VOICES: Voice[] = [
  { id: "pf_dora", name: "Dora", language: "pt-br", gender: "female", description: "Feminina, clara e calma" },
  { id: "pm_alex", name: "Alex", language: "pt-br", gender: "male", description: "Masculina, grave e firme" },
  { id: "pm_santa", name: "Santos", language: "pt-br", gender: "male", description: "Masculina, madura e lenta" },
  { id: "ef_dora", name: "Lucía", language: "es", gender: "female", description: "Femenina, cálida y cercana" },
  { id: "em_alex", name: "Mateo", language: "es", gender: "male", description: "Masculina, profunda y segura" },
  { id: "em_santa", name: "Ramón", language: "es", gender: "male", description: "Masculina, madura y pausada" },
];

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
}

export const STYLES: NarrationStyle[] = [
  { id: "neutral", label: "Natural", description: "Lectura limpia, sin efectos", speed: 1.0, pauseSentence: 0.3, pauseParagraph: 0.7, pauseEllipsis: 0.6 },
  { id: "documental", label: "Documental", description: "Voz presente y comprimida, ritmo firme", speed: 0.97, pauseSentence: 0.4, pauseParagraph: 0.9, pauseEllipsis: 0.7 },
  { id: "misterio", label: "Misterio", description: "Más lenta, pausas largas y algo de sala", speed: 0.92, pauseSentence: 0.55, pauseParagraph: 1.2, pauseEllipsis: 1.0 },
  { id: "terror", label: "Terror", description: "Grave, lenta, eco oscuro y silencios", speed: 0.88, pauseSentence: 0.7, pauseParagraph: 1.5, pauseEllipsis: 1.3 },
];

export const MIN_SPEED = 0.6;
export const MAX_SPEED = 1.4;
// ~25 minutos de narración a velocidad normal (≈ 15 caracteres por segundo).
export const MAX_CHARS = 25_000;
export const CHARS_PER_SECOND = 15;

export function getVoice(id: string): Voice | undefined {
  return VOICES.find((v) => v.id === id);
}

export function getStyle(id: string): NarrationStyle | undefined {
  return STYLES.find((s) => s.id === id);
}

export function estimateSeconds(text: string, speed: number): number {
  return Math.round(text.trim().length / CHARS_PER_SECOND / speed);
}
