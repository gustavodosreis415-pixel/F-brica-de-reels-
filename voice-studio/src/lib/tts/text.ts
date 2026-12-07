// Prepara el guion: limpia, lo divide en frases y marca dónde van las pausas.

export interface Segment {
  text: string;
  pauseAfter: "sentence" | "paragraph" | "ellipsis" | "none";
  index: number; // posición en el guion (0..n-1)
  paragraph: number;
}

const MAX_SEGMENT_CHARS = 220; // Kokoro admite ~510 fonemas; frases más cortas suenan mejor.

export function normalizeText(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/[‘’´`]/g, "'")
    .replace(/[«»„“”]/g, '"')
    .replace(/\.{3,}/g, "…")
    .replace(/[–]/g, "—")
    .replace(/[\t  ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Divide un texto en frases terminadas en . ! ? … (respeta "Sr." y números como 3.5).
function splitSentences(paragraph: string): string[] {
  const out: string[] = [];
  const re = /[^.!?…]+(?:[.!?…]+["')\]]*|$)/g;
  let buffer = "";
  for (const m of paragraph.match(re) ?? []) {
    buffer += m;
    const trimmed = buffer.trim();
    // Abreviaturas comunes: no cortar.
    if (/\b(Sr|Sra|Dr|Dra|Prof|Sto|Sta|etc|vs|nº|n)\.$/i.test(trimmed)) continue;
    if (trimmed) out.push(trimmed);
    buffer = "";
  }
  if (buffer.trim()) out.push(buffer.trim());
  return out;
}

// Parte una frase demasiado larga por comas, punto y coma o, en último caso, por palabras.
function splitLong(sentence: string): string[] {
  if (sentence.length <= MAX_SEGMENT_CHARS) return [sentence];
  const parts = sentence.split(/(?<=[,;:—])\s+/);
  const out: string[] = [];
  let cur = "";
  for (const part of parts) {
    if ((cur + " " + part).trim().length > MAX_SEGMENT_CHARS && cur) {
      out.push(cur.trim());
      cur = part;
    } else {
      cur = (cur + " " + part).trim();
    }
  }
  if (cur) out.push(cur.trim());
  // Si alguna parte sigue siendo larga (sin comas), cortar por palabras.
  return out.flatMap((p) => {
    if (p.length <= MAX_SEGMENT_CHARS) return [p];
    const words = p.split(" ");
    const chunks: string[] = [];
    let c = "";
    for (const w of words) {
      if ((c + " " + w).length > MAX_SEGMENT_CHARS && c) {
        chunks.push(c.trim());
        c = w;
      } else c = (c + " " + w).trim();
    }
    if (c) chunks.push(c);
    return chunks;
  });
}

export function segmentText(input: string): Segment[] {
  const text = normalizeText(input);
  const segments: Segment[] = [];
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  for (const [pi, paragraph] of paragraphs.entries()) {
    const sentences = splitSentences(paragraph).flatMap(splitLong);
    sentences.forEach((s, i) => {
      if (!/[\p{L}\p{N}]/u.test(s)) return; // solo puntuación
      const last = i === sentences.length - 1;
      const pauseAfter: Segment["pauseAfter"] = last
        ? "paragraph"
        : /…["')\]]*$/.test(s)
          ? "ellipsis"
          : /[.!?]["')\]]*$/.test(s)
            ? "sentence"
            : "none";
      segments.push({ text: s, pauseAfter, index: segments.length, paragraph: pi });
    });
  }
  if (segments.length) segments[segments.length - 1].pauseAfter = "none";
  return segments;
}
