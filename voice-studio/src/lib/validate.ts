import {
  CONTROLS,
  EQ,
  MAX_CHARS,
  MAX_SPEED,
  MIN_SPEED,
  getStyle,
  getVoice,
  settingsFromStyle,
  type ControlId,
  type EqId,
  type EngineId,
  type StyleId,
  type VoiceSettings,
} from "./tts/catalog";

export interface GenerateRequest {
  text: string;
  voiceId: string;
  style: StyleId;
  speed: number;
  settings: VoiceSettings;
}

const OPTION_KEYS: ControlId[] = ["pauses", "pitch", "reverb", "compression", "variation"];

export function parseGenerateRequest(
  body: unknown,
  { maxChars = MAX_CHARS, engines = ["kokoro"] as EngineId[] } = {},
): GenerateRequest | string {
  if (!body || typeof body !== "object") return "Cuerpo inválido.";
  const b = body as Record<string, unknown>;
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text) return "Escribí o pegá un guion.";
  if (text.length > maxChars) return `El texto supera ${maxChars.toLocaleString("es")} caracteres.`;
  const voice = getVoice(String(b.voiceId ?? ""));
  if (!voice) return "Voz desconocida.";
  if (!engines.includes(voice.engine)) return `Este servidor no tiene el motor ${voice.engine}.`;
  const styleId = String(b.style ?? "neutral");
  const style = getStyle(styleId);
  if (!style) return "Estilo desconocido.";
  const speed = Number(b.speed ?? style.speed);
  if (!Number.isFinite(speed) || speed < MIN_SPEED || speed > MAX_SPEED) return `La velocidad debe estar entre ${MIN_SPEED} y ${MAX_SPEED}.`;
  const overrides: Partial<VoiceSettings> = { speed: Math.round(speed * 100) / 100 };
  for (const key of OPTION_KEYS) {
    if (b[key] === undefined || b[key] === null) continue;
    const val = Number(b[key]);
    const [lo, hi] = CONTROLS[key];
    if (!Number.isFinite(val) || val < lo || val > hi) return `${key} debe estar entre ${lo} y ${hi}.`;
    overrides[key] = Math.round(val * 1000) / 1000;
  }
  if (b.eq !== undefined && b.eq !== null) {
    if (typeof b.eq !== "string" || !(b.eq in EQ)) return "Ecualización inválida.";
    overrides.eq = b.eq as EqId;
  }
  if (b.ptPhonemes !== undefined && b.ptPhonemes !== null) {
    if (b.ptPhonemes !== "classic" && b.ptPhonemes !== "brasil") return "Pronuncia inválida.";
    overrides.ptPhonemes = b.ptPhonemes;
  }
  return { text, voiceId: voice.id, style: style.id, speed: overrides.speed!, settings: settingsFromStyle(style.id, overrides) };
}
