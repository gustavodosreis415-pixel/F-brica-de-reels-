import { checkAccess } from "@/lib/auth";
import { cancelJob, getJob, publicJob } from "@/lib/jobs";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: RouteContext<"/api/jobs/[id]">) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const job = getJob(id);
  if (!job) return Response.json({ error: "Trabajo no encontrado (puede haber expirado)." }, { status: 404 });
  return Response.json(publicJob(job), { headers: { "cache-control": "no-store" } });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/jobs/[id]">) {
  const denied = checkAccess(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return Response.json({ cancelled: cancelJob(id) });
}
