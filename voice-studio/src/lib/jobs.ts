import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { StyleId, VoiceSettings } from "./tts/catalog";
import { narrate, type SynthFn } from "./tts/narrate";

// Cola de trabajos en memoria: un solo proceso, una narración a la vez (la CPU es el límite).
// El MP3 terminado se guarda en disco unas horas; el historial permanente vive en el iPhone.

export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";

export interface JobInput {
  text: string;
  voiceId: string;
  style: StyleId;
  speed: number;
  settings: VoiceSettings;
}

export interface Job extends JobInput {
  id: string;
  status: JobStatus;
  progress: number; // 0..1
  segmentsDone: number;
  segmentsTotal: number;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  durationSeconds?: number;
  error?: string;
  file?: string;
  engine?: string;
  abort: AbortController;
}

const JOBS_DIR = process.env.JOBS_DIR || path.join(os.tmpdir(), "voice-studio-jobs");
const TTL_MS = Number(process.env.JOB_TTL_HOURS || 6) * 3600_000;
const MAX_QUEUE = Number(process.env.MAX_QUEUE || 20);

interface Store {
  jobs: Map<string, Job>;
  queue: string[];
  running: boolean;
}

const g = globalThis as unknown as { __voiceStudioJobs?: Store };
const store: Store = (g.__voiceStudioJobs ??= { jobs: new Map(), queue: [], running: false });

// Pruebas: motor falso inyectable (no se usa en producción).
let testSynth: SynthFn | undefined;
export function setTestSynth(fn: SynthFn | undefined) {
  testSynth = fn;
}

export function publicJob(job: Job) {
  return {
    id: job.id,
    status: job.status,
    progress: job.progress,
    segmentsDone: job.segmentsDone,
    segmentsTotal: job.segmentsTotal,
    queuePosition: job.status === "queued" ? store.queue.indexOf(job.id) + 1 : 0,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    durationSeconds: job.durationSeconds,
    error: job.error,
    voiceId: job.voiceId,
    style: job.style,
    speed: job.speed,
    settings: job.settings,
    engine: job.engine,
    stale: false,
  };
}

export function getJob(id: string): Job | undefined {
  return store.jobs.get(id);
}

export function createJob(input: JobInput): Job {
  cleanup();
  const pending = store.queue.length + (store.running ? 1 : 0);
  if (pending >= MAX_QUEUE) throw new Error("Hay demasiados trabajos en cola. Probá en unos minutos.");
  const job: Job = {
    ...input,
    id: randomUUID(),
    status: "queued",
    progress: 0,
    segmentsDone: 0,
    segmentsTotal: 0,
    createdAt: Date.now(),
    abort: new AbortController(),
  };
  store.jobs.set(job.id, job);
  store.queue.push(job.id);
  void pump();
  return job;
}

export function cancelJob(id: string): boolean {
  const job = store.jobs.get(id);
  if (!job || (job.status !== "queued" && job.status !== "running")) return false;
  job.abort.abort();
  if (job.status === "queued") {
    store.queue = store.queue.filter((q) => q !== id);
    job.status = "cancelled";
    job.finishedAt = Date.now();
  }
  return true;
}

async function pump() {
  if (store.running) return;
  const id = store.queue.shift();
  if (!id) return;
  const job = store.jobs.get(id);
  if (!job || job.status !== "queued") return pump();
  store.running = true;
  job.status = "running";
  job.startedAt = Date.now();
  try {
    const result = await narrate({
      text: job.text,
      voiceId: job.voiceId,
      settings: job.settings,
      synth: testSynth,
      signal: job.abort.signal,
      onProgress: (done, total) => {
        job.segmentsDone = done;
        job.segmentsTotal = total;
        job.progress = done / total;
      },
    });
    await fs.mkdir(JOBS_DIR, { recursive: true });
    job.file = path.join(JOBS_DIR, `${job.id}.mp3`);
    await fs.writeFile(job.file, result.mp3);
    job.durationSeconds = result.durationSeconds;
    job.engine = result.engine;
    job.progress = 1;
    job.status = "done";
  } catch (e) {
    if (job.abort.signal.aborted) job.status = "cancelled";
    else {
      job.status = "error";
      job.error = e instanceof Error ? e.message : String(e);
      console.error(`[job ${job.id}]`, e);
    }
  } finally {
    job.finishedAt = Date.now();
    store.running = false;
    void pump();
  }
}

function cleanup() {
  const now = Date.now();
  for (const [id, job] of store.jobs) {
    if (job.finishedAt && now - job.finishedAt > TTL_MS) {
      if (job.file) fs.rm(job.file, { force: true }).catch(() => {});
      store.jobs.delete(id);
    }
  }
}
