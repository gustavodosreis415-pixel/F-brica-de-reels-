import { MAX_CHARS, MAX_SPEED, MIN_SPEED, getStyle, getVoice, type StyleId } from "./tts/catalog";

export interface GenerateRequest {
  text: string;
  voiceId: string;
  style: StyleId;
  speed: number;
}

export function parseGenerateRequest(body: unknown): GenerateRequest | string {
  if (!body || typeof body !== "object") return "Cuerpo inválido.";
  const b = body as Record<string, unknown>;
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text) return "Escribí o pegá un guion.";
  if (text.length > MAX_CHARS) return `El guion supera ${MAX_CHARS.toLocaleString("es")} caracteres (~25 min).`;
  const voiceId = String(b.voiceId ?? "");
  if (!getVoice(voiceId)) return "Voz desconocida.";
  const style = String(b.style ?? "neutral");
  if (!getStyle(style)) return "Estilo desconocido.";
  const speed = Number(b.speed ?? 1);
  if (!Number.isFinite(speed) || speed < MIN_SPEED || speed > MAX_SPEED) return `La velocidad debe estar entre ${MIN_SPEED} y ${MAX_SPEED}.`;
  return { text, voiceId, style: style as StyleId, speed: Math.round(speed * 100) / 100 };
}
