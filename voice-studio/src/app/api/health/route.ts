import { connection } from "next/server";
import { checkAccess } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await connection();
  const denied = checkAccess(req);
  return Response.json({
    ok: true,
    needsKey: Boolean(process.env.ACCESS_KEY),
    authorized: !denied,
    backend: "next",
    engines: ["kokoro"],
    features: ["compare", "controls"],
  });
}
