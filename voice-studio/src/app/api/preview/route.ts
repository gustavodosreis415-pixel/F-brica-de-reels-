import { checkAccess } from "@/lib/auth";
import { getStyle, getVoice, settingsFromStyle } from "@/lib/tts/catalog";
import { narrate } from "@/lib/tts/narrate";

export const runtime = "nodejs";

// Muestra corta y real de cada voz (se genera la primera vez y queda en memoria).
const SAMPLES = {
  "pt-br": "Às vezes, a verdade é mais estranha do que qualquer ficção. E esta história… é real.",
  es: "A veces, la verdad es más extraña que cualquier ficción. Y esta historia… es real.",
};
const cache = new Map<string, Promise<Buffer>>();

export async function GET(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const url = new URL(req.url);
  const voice = getVoice(url.searchParams.get("voice") ?? "");
  const style = getStyle(url.searchParams.get("style") ?? "neutral");
  if (!voice || !style || voice.engine !== "kokoro") return Response.json({ error: "Voz o estilo inválido." }, { status: 400 });
  const key = `${voice.id}:${style.id}`;
  let p = cache.get(key);
  if (!p) {
    p = narrate({ text: SAMPLES[voice.language], voiceId: voice.id, settings: settingsFromStyle(style.id) }).then((r) => r.mp3);
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  try {
    const mp3 = await p;
    return new Response(new Uint8Array(mp3), {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=86400" },
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
