import { checkAccess } from "@/lib/auth";
import { MAX_COMPARE_CHARS } from "@/lib/tts/catalog";
import { narrate } from "@/lib/tts/narrate";
import { parseGenerateRequest } from "@/lib/validate";

export const runtime = "nodejs";

// Comparación A/B: el mismo párrafo con una voz. Muestra corta y síncrona (una a la vez).
let chain: Promise<unknown> = Promise.resolve();

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const parsed = parseGenerateRequest(await req.json().catch(() => null), { maxChars: MAX_COMPARE_CHARS });
  if (typeof parsed === "string") return Response.json({ error: parsed }, { status: 400 });
  const run = chain.then(() => narrate({ text: parsed.text, voiceId: parsed.voiceId, settings: parsed.settings }));
  chain = run.catch(() => {});
  try {
    const r = await run;
    return new Response(new Uint8Array(r.mp3), {
      headers: {
        "content-type": "audio/mpeg",
        "cache-control": "no-store",
        "x-engine": r.engine,
        "x-voice": parsed.voiceId,
        "x-duration": r.durationSeconds.toFixed(2),
      },
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
