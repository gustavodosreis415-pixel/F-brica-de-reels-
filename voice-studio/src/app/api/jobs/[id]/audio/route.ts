import fs from "node:fs/promises";
import { checkAccess } from "@/lib/auth";
import { getJob } from "@/lib/jobs";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: RouteContext<"/api/jobs/[id]/audio">) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const job = getJob(id);
  if (!job || job.status !== "done" || !job.file) {
    return Response.json({ error: "Audio no disponible." }, { status: 404 });
  }
  const data = await fs.readFile(job.file).catch(() => null);
  if (!data) return Response.json({ error: "El audio expiró en el servidor." }, { status: 410 });
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": "audio/mpeg",
      "content-length": String(data.length),
      "content-disposition": `attachment; filename="voice-ai-studio-${id.slice(0, 8)}.mp3"`,
      "cache-control": "private, max-age=3600",
    },
  });
}
