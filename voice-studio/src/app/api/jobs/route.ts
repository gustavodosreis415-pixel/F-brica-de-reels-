import { checkAccess } from "@/lib/auth";
import { createJob, publicJob } from "@/lib/jobs";
import { parseGenerateRequest } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const parsed = parseGenerateRequest(await req.json().catch(() => null));
  if (typeof parsed === "string") return Response.json({ error: parsed }, { status: 400 });
  try {
    const job = createJob(parsed);
    return Response.json(publicJob(job), { status: 202 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 429 });
  }
}
