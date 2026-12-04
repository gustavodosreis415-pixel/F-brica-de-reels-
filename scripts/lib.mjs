import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

export function carpetaReel(slug) {
  if (!slug) salir("Uso: npm run <comando> -- <nombre-del-reel>");
  const dir = join(RAIZ, "reels", slug);
  if (!existsSync(dir)) salir(`No existe reels/${slug}. Créalo con: npm run nuevo -- ${slug}`);
  return dir;
}

export function salir(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

/** Busca el audio de entrada: el primer archivo de audio/vídeo en entrada/. */
export function audioEntrada(dir) {
  const ent = join(dir, "entrada");
  const ext = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".mp4", ".mov"];
  const f = existsSync(ent)
    ? readdirSync(ent).find((n) => ext.some((e) => n.toLowerCase().endsWith(e)))
    : null;
  if (!f) salir(`No hay audio en ${ent} (formatos: ${ext.join(" ")})`);
  return join(ent, f);
}

export function duracion(archivo) {
  const out = execFileSync("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", archivo,
  ]).toString().trim();
  return Number(out);
}

export function leerJSON(p) {
  return JSON.parse(readFileSync(p, "utf8"));
}

export function claveGemini() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const f = join(RAIZ, ".gemini_key");
  if (existsSync(f)) return readFileSync(f, "utf8").trim();
  // Si la clave está guardada como Network secret del entorno, el proxy la inyecta
  // y basta con enviar un valor de relleno.
  if (process.env.HTTPS_PROXY) return "proxy-injected";
  salir("Falta la clave de Gemini (GEMINI_API_KEY o archivo .gemini_key).");
}
