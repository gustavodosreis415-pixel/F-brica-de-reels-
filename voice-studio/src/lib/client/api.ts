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
    throw Object.assign(new Error(body.error || `Error ${res.status}`), { status: res.status });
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
}

export function formatTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}
