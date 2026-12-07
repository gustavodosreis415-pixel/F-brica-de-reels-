// Integridad de narraciones largas y de la cola de trabajos, con un motor falso de tonos:
// cada fragmento suena a una frecuencia distinta, así se verifica el MP3 final de verdad.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { segmentText } from "../src/lib/tts/text.ts";
import { narrate, type SynthFn } from "../src/lib/tts/narrate.ts";
import { settingsFromStyle, type StyleId } from "../src/lib/tts/catalog.ts";
import { cancelJob, createJob, getJob, publicJob, setTestSynth } from "../src/lib/jobs.ts";
import { parseGenerateRequest } from "../src/lib/validate.ts";

const RATE = 24000;
const TONE = 0.25;
const FREQS = Array.from({ length: 45 }, (_, i) => 300 + 60 * i);

const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g) ?? [];

function longScript(paragraphs: number, sentences = 6) {
  return Array.from({ length: paragraphs }, (_, p) => {
    const f = Array.from({ length: sentences }, (_, s) => `O capítulo ${p} parte ${s} revela um segredo diferente, marcado como item${p}x${s}.`);
    if (p % 3 === 0) f[2] = f[2].slice(0, -1) + "…";
    return f.join(" ");
  }).join("\n\n");
}

function toneSynth(calls: number[], delayMs = 0): SynthFn {
  return async (batch) => {
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    return batch.map((seg) => {
      calls.push(seg.index);
      const pcm = new Float32Array(Math.round(RATE * TONE));
      const f = FREQS[seg.index % FREQS.length];
      for (let i = 0; i < pcm.length; i++) pcm[i] = 0.5 * Math.sin((2 * Math.PI * f * i) / RATE);
      return pcm;
    });
  };
}

function decode(mp3: Buffer, rate = 44100): Float32Array {
  const out = execFileSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", String(rate), "pipe:1"], { input: mp3, maxBuffer: 1 << 30 });
  return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
}

// Tramos con sonido → índice de la frecuencia dominante (Goertzel sobre las candidatas).
function toneSequence(pcm: Float32Array, rate = 44100): number[] {
  const win = Math.round(rate * 0.01);
  const env = new Float32Array(Math.ceil(pcm.length / win));
  for (let b = 0; b < env.length; b++) {
    let e = 0;
    for (let i = b * win; i < Math.min(pcm.length, (b + 1) * win); i++) e += pcm[i] * pcm[i];
    env[b] = Math.sqrt(e / win);
  }
  const max = Math.max(...env);
  const seq: number[] = [];
  for (let b = 0; b < env.length; ) {
    if (env[b] <= 0.05 * max) { b++; continue; }
    let e = b;
    while (e < env.length && env[e] > 0.05 * max) e++;
    if ((e - b) * win > rate * 0.1) {
      const block = pcm.subarray(b * win, e * win);
      let best = 0, bestPow = -1;
      FREQS.forEach((f, k) => {
        const w = (2 * Math.PI * f) / rate;
        let s1 = 0, s2 = 0;
        for (let i = 0; i < block.length; i++) { const s0 = block[i] + 2 * Math.cos(w) * s1 - s2; s2 = s1; s1 = s0; }
        const pow = s1 * s1 + s2 * s2 - 2 * Math.cos(w) * s1 * s2;
        if (pow > bestPow) { bestPow = pow; best = k; }
      });
      seq.push(best);
    }
    b = e;
  }
  return seq;
}

async function run(text: string, style: StyleId = "neutral", extra: Partial<Parameters<typeof narrate>[0]> = {}) {
  const calls: number[] = [];
  const r = await narrate({ text, voiceId: "pm_alex", settings: settingsFromStyle(style), synth: toneSynth(calls), rate: RATE, batchSize: 7, ...extra });
  return { r, calls };
}

test("guion de ~25 000 caracteres: no se pierden ni repiten palabras", () => {
  const text = longScript(60);
  assert.ok(text.length > 20000);
  const segs = segmentText(text);
  assert.deepEqual(words(segs.map((s) => s.text).join(" ")), words(text));
  assert.deepEqual(segs.map((s) => s.index), segs.map((_, i) => i));
  assert.equal(new Set(segs.map((s) => s.text)).size, segs.length, "frase duplicada");
  const paragraphs = segs.map((s) => s.paragraph);
  assert.deepEqual(paragraphs, [...paragraphs].sort((a, b) => a - b));
});

test("cada fragmento se sintetiza exactamente una vez y en orden", async () => {
  const text = longScript(30);
  const { r, calls } = await run(text);
  const n = segmentText(text).length;
  assert.deepEqual(calls, [...Array(n).keys()]);
  assert.deepEqual(r.order, [...Array(n).keys()]);
});

test("el MP3 final contiene todos los fragmentos, en orden y sin repeticiones", async () => {
  const text = longScript(5, 8); // 40 fragmentos con frecuencias únicas
  const { r } = await run(text);
  assert.deepEqual(toneSequence(decode(r.mp3)), [...Array(segmentText(text).length).keys()]);
});

test("Terror: la sala no crea tramos repetidos y la duración cuadra", async () => {
  const text = longScript(2, 8);
  const { r } = await run(text, "terror");
  const pcm = decode(r.mp3);
  assert.equal(toneSequence(pcm).length, segmentText(text).length);
  assert.ok(Math.abs(pcm.length / 44100 - r.durationSeconds) < 0.2, `${pcm.length / 44100} vs ${r.durationSeconds}`);
});

test("un motor que pierde fragmentos hace fallar la narración", async () => {
  const broken: SynthFn = async (batch) => batch.slice(1).map(() => new Float32Array(10));
  await assert.rejects(narrate({ text: "Uma. Duas. Três.", voiceId: "pm_alex", settings: settingsFromStyle("neutral"), synth: broken, rate: RATE }));
});

test("cancelación durante la narración", async () => {
  const ctrl = new AbortController();
  const calls: number[] = [];
  await assert.rejects(
    narrate({ text: longScript(10), voiceId: "pm_alex", settings: settingsFromStyle("neutral"), synth: toneSynth(calls), rate: RATE, batchSize: 5, signal: ctrl.signal, onProgress: () => ctrl.abort() }),
    /Cancelado/,
  );
  assert.deepEqual(calls, [0, 1, 2, 3, 4]);
});

const waitFor = async (fn: () => boolean, ms = 20000) => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error("timeout");
    await new Promise((r) => setTimeout(r, 20));
  }
};

function newJob(text = "Uma frase. Outra frase.\n\nFim.") {
  const p = parseGenerateRequest({ text, voiceId: "pm_alex", style: "misterio" });
  assert.ok(typeof p !== "string");
  return createJob(p);
}

test("cola: cancelar en cola y en curso, errores y recuperación", async () => {
  const calls: number[] = [];
  setTestSynth(toneSynth(calls, 30));
  try {
    const running = newJob(longScript(20));
    const queued = newJob();
    assert.equal(publicJob(queued).queuePosition, 1);
    assert.ok(cancelJob(queued.id));
    assert.equal(getJob(queued.id)!.status, "cancelled");
    await waitFor(() => running.segmentsDone > 0);
    assert.ok(cancelJob(running.id));
    await waitFor(() => running.status === "cancelled");
    assert.equal(running.file, undefined);

    // La cola sigue funcionando después de cancelar.
    const next = newJob();
    await waitFor(() => next.status === "done");
    assert.ok(fs.existsSync(next.file!));
    assert.equal(next.segmentsDone, next.segmentsTotal);

    // Un error no bloquea la cola.
    setTestSynth(async () => { throw new Error("motor caído"); });
    const bad = newJob();
    await waitFor(() => bad.status === "error");
    assert.match(bad.error!, /motor caído/);
    setTestSynth(toneSynth(calls));
    const after = newJob();
    await waitFor(() => after.status === "done");
    assert.ok(!cancelJob(after.id), "no se cancela algo terminado");
  } finally {
    setTestSynth(undefined);
  }
});
