"use client";

// "Mi voz": la muestra para clonar se guarda solo en este dispositivo (IndexedDB), nunca en GitHub.
// Se sube al servidor cuando hace falta; el servidor la guarda por su huella (sha256) y la pierde al
// reiniciarse, así que la volvemos a subir sola cuando avisa (code "reference").

import { getAccessKey } from "./api";

export interface MyVoice {
  name: string;
  size: number;
  seconds: number;
  consentAt: number;
  audio: Blob;
}

const DB = "voice-ai-studio-myvoice";
const STORE = "sample";
const REF_KEY = "vas-myvoice-ref";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
  });
}

export async function getMyVoice(): Promise<MyVoice | null> {
  return ((await tx("readonly", (s) => s.get("me"))) as MyVoice | undefined) ?? null;
}

export async function deleteMyVoice(): Promise<void> {
  localStorage.removeItem(REF_KEY);
  await tx("readwrite", (s) => s.delete("me"));
}

/** Duración de un audio en el navegador (Safari decodifica MP3, M4A y WAV). */
export function audioSeconds(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const a = new Audio();
    const url = URL.createObjectURL(blob);
    a.preload = "metadata";
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(a.duration) ? a.duration : 0);
    };
    a.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    a.src = url;
  });
}

export async function saveMyVoice(file: Blob, name: string): Promise<MyVoice> {
  const seconds = await audioSeconds(file);
  const voice: MyVoice = { name, size: file.size, seconds, consentAt: Date.now(), audio: file };
  localStorage.removeItem(REF_KEY);
  await upload(voice); // valida en el servidor (duración, formato) antes de guardarla
  await tx("readwrite", (s) => s.put(voice, "me"));
  return voice;
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function upload(voice: MyVoice): Promise<string> {
  const res = await fetch("/api/voice", {
    method: "POST",
    headers: { "content-type": "application/json", "x-access-key": getAccessKey() },
    body: JSON.stringify({ audio: await toBase64(voice.audio), consent: true }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  localStorage.setItem(REF_KEY, body.referenceId);
  return body.referenceId;
}

/** Id de la muestra en el servidor; la sube si no está (o si force). */
export async function ensureReference(force = false): Promise<string> {
  const voice = await getMyVoice();
  if (!voice) throw new Error("Primero subí una muestra de tu voz.");
  const id = localStorage.getItem(REF_KEY);
  if (id && !force) return id;
  return upload(voice);
}
