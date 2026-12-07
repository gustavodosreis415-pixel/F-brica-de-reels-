"use client";

const KEY_STORAGE = "vas-access-key";

export function getAccessKey(): string {
  return typeof localStorage === "undefined" ? "" : (localStorage.getItem(KEY_STORAGE) ?? "");
}

export function setAccessKey(key: string) {
  localStorage.setItem(KEY_STORAGE, key);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", "x-access-key": getAccessKey(), ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || `Error ${res.status}`), { status: res.status, code: body.code });
  }
  return res.json() as Promise<T>;
}

export async function fetchAudio(path: string): Promise<Blob> {
  const res = await fetch(path, { headers: { "x-access-key": getAccessKey() }, cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error ${res.status}`);
  }
  return new Blob([await res.arrayBuffer()], { type: "audio/mpeg" });
}

// En el Space de Hugging Face (ZeroGPU) los trabajos se ejecutan dentro de un evento de Gradio:
// la web crea el trabajo por REST y lo lanza con la API de Gradio sin esperar la respuesta.
export const BACKEND = process.env.NEXT_PUBLIC_BACKEND === "gradio" ? "gradio" : "next";

export async function launchJob(id: string): Promise<void> {
  if (BACKEND !== "gradio") return;
  const res = await fetch("/gradio/gradio_api/call/run_job", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data: [id] }),
  });
  if (!res.ok) throw new Error(`No se pudo lanzar el trabajo (${res.status})`);
}

export interface JobView {
  id: string;
  status: "queued" | "running" | "done" | "error" | "cancelled";
  progress: number;
  segmentsDone: number;
  segmentsTotal: number;
  queuePosition: number;
  createdAt: number;
  startedAt?: number;
  durationSeconds?: number;
  error?: string;
  stale?: boolean; // Space: el trabajo quedó en cola sin ejecutarse y hay que relanzarlo
  device?: string; // Space: "gpu", "cpu" o "gpu+cpu"
}

export function formatTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

/** POST que devuelve un MP3 (comparación A/B) con sus cabeceras. */
export async function postAudio(path: string, body: unknown): Promise<{ blob: Blob; headers: Headers }> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-access-key": getAccessKey() },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw Object.assign(new Error(b.error || `Error ${res.status}`), { status: res.status, code: b.code });
  }
  return { blob: new Blob([await res.arrayBuffer()], { type: "audio/mpeg" }), headers: res.headers };
}
