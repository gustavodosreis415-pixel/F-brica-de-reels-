import { timingSafeEqual } from "node:crypto";

// Clave de acceso opcional. Si defines ACCESS_KEY en el servidor, la API solo responde a quien
// la envíe en la cabecera "x-access-key" (evita que desconocidos gasten la CPU de tu servidor).

export function checkAccess(req: Request): Response | null {
  const expected = process.env.ACCESS_KEY;
  if (!expected) return null;
  const given = req.headers.get("x-access-key") ?? new URL(req.url).searchParams.get("key") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && timingSafeEqual(a, b)) return null;
  return Response.json({ error: "Clave de acceso incorrecta." }, { status: 401 });
}
