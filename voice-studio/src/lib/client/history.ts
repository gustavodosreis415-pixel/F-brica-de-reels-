"use client";

import type { VoiceSettings } from "@/lib/tts/catalog";

// Historial guardado en el propio iPhone (IndexedDB): texto, ajustes y el MP3.
// No depende del servidor, así que sobrevive a reinicios del backend gratuito.

export interface HistoryItem {
  id: string;
  createdAt: number;
  title: string;
  text: string;
  voiceId: string;
  style: string;
  speed: number;
  settings?: VoiceSettings; // ajustes completos (versiones nuevas)
  engine?: string;
  durationSeconds: number;
  size: number;
  audio: Blob;
}

const DB = "voice-ai-studio";
const STORE = "history";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" }).createIndex("createdAt", "createdAt");
      }
    };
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
    t.onabort = () => reject(t.error);
  });
}

export async function listHistory(): Promise<HistoryItem[]> {
  const items = await tx<HistoryItem[]>("readonly", (s) => s.getAll() as IDBRequest<HistoryItem[]>);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveHistory(item: HistoryItem): Promise<void> {
  // iOS: las Blobs en IndexedDB funcionan, pero guardamos ArrayBuffer por compatibilidad.
  await tx("readwrite", (s) => s.put(item));
}

export async function deleteHistory(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}

export async function clearHistory(): Promise<void> {
  await tx("readwrite", (s) => s.clear());
}
