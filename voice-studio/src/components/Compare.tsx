"use client";

import { useEffect, useRef, useState } from "react";
import { ENGINES, LANGUAGES, MAX_COMPARE_CHARS, STYLES, VOICES, type EngineId, type Language, type StyleId, type VoiceSettings } from "@/lib/tts/catalog";
import { formatTime, postAudio } from "@/lib/client/api";
import { ensureReference } from "@/lib/client/myvoice";

// Comparación A/B: el mismo párrafo con varias voces y motores, para elegir de oído.
// Cada muestra es una síntesis real (POST /api/compare), una tras otra.

const DEFAULT_TEXT: Record<Language, string> = {
  "pt-br":
    "Naquela noite, o farol da ilha apagou pela primeira vez em cem anos. O guarda subiu a escada devagar… e lá em cima encontrou a porta trancada por dentro.",
  es: "Esa noche, el faro de la isla se apagó por primera vez en cien años. El guardián subió la escalera despacio… y arriba encontró la puerta cerrada por dentro.",
};

interface Entry {
  key: string; // voiceId, o voiceId|brasil para la pronuncia brasileña de Kokoro
  voiceId: string;
  ptPhonemes?: "classic" | "brasil";
}

interface Result {
  status: "pending" | "running" | "done" | "error";
  url?: string;
  duration?: number;
  ms?: number;
  error?: string;
}

interface Props {
  language: Language;
  onLanguage: (l: Language) => void;
  engines: EngineId[];
  brasilPhonemes: boolean;
  style: StyleId;
  settings: VoiceSettings;
  onUse: (voiceId: string, ptPhonemes?: "classic" | "brasil") => void;
  hasMyVoice: boolean; // el clon solo aparece si hay muestra subida
}

export function Compare({ language, onLanguage, engines, brasilPhonemes, style, settings, onUse, hasMyVoice }: Props) {
  const voices = VOICES.filter((v) => v.language === language && engines.includes(v.engine) && (!v.needsReference || hasMyVoice)).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  const entries: Entry[] = voices.flatMap((v) =>
    v.engine === "kokoro" && v.language === "pt-br" && brasilPhonemes
      ? [
          { key: v.id, voiceId: v.id, ptPhonemes: "classic" as const },
          { key: `${v.id}|brasil`, voiceId: v.id, ptPhonemes: "brasil" as const },
        ]
      : [{ key: v.id, voiceId: v.id }],
  );
  const [text, setText] = useState(DEFAULT_TEXT[language]);
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [running, setRunning] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const stopRef = useRef(false);

  // Al cambiar de idioma: texto de ejemplo y dos voces de motores distintos si hay.
  useEffect(() => {
    setText((t) => (Object.values(DEFAULT_TEXT).includes(t) || !t.trim() ? DEFAULT_TEXT[language] : t));
    const eng = (e?: Entry) => VOICES.find((v) => v.id === e?.voiceId)?.engine;
    const fav = entries.filter((e) => VOICES.find((v) => v.id === e.voiceId)?.favorite && e.ptPhonemes !== "brasil");
    const first = fav[0] ?? entries.find((e) => eng(e) === "kokoro");
    const other = entries.find((e) => e !== first && eng(e) !== eng(first)) ?? entries.find((e) => e !== first);
    setSelected([first, other].filter(Boolean).map((e) => e!.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, engines.join(), brasilPhonemes, hasMyVoice]);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = (key: string) => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  const run = async () => {
    audio.current?.pause();
    setPlaying(null);
    stopRef.current = false;
    setRunning(true);
    const chosen = entries.filter((e) => selected.includes(e.key));
    setResults((r) => {
      const next = { ...r };
      for (const e of chosen) {
        if (next[e.key]?.url) URL.revokeObjectURL(next[e.key].url!);
        next[e.key] = { status: "pending" };
      }
      return next;
    });
    for (const e of chosen) {
      if (stopRef.current) break;
      setResults((r) => ({ ...r, [e.key]: { status: "running" } }));
      const t0 = performance.now();
      try {
        const body: Record<string, unknown> = { text, voiceId: e.voiceId, style, ...settings, ...(e.ptPhonemes ? { ptPhonemes: e.ptPhonemes } : { ptPhonemes: undefined }) };
        const isClone = VOICES.find((v) => v.id === e.voiceId)?.needsReference;
        if (isClone) body.referenceId = await ensureReference();
        const { blob, headers } = await postAudio("/api/compare", body).catch(async (err) => {
          if (!isClone || (err as { code?: string }).code !== "reference") throw err;
          body.referenceId = await ensureReference(true);
          return postAudio("/api/compare", body);
        });
        const url = URL.createObjectURL(blob);
        setResults((r) => ({ ...r, [e.key]: { status: "done", url, duration: Number(headers.get("x-duration")) || undefined, ms: performance.now() - t0 } }));
      } catch (err) {
        setResults((r) => ({ ...r, [e.key]: { status: "error", error: (err as Error).message } }));
      }
    }
    setRunning(false);
  };

  const play = (key: string, at = 0) => {
    const r = results[key];
    if (!r?.url) return;
    if (playing === key) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    // Un solo <audio> reutilizado: Safari en iPhone permite reproducir tras el toque.
    const a = audio.current ?? new Audio();
    audio.current = a;
    a.pause();
    a.src = r.url;
    if (at > 0) a.addEventListener("loadedmetadata", () => (a.currentTime = Math.min(at, a.duration || at)), { once: true });
    a.onended = () => setPlaying(null);
    a.play().then(() => setPlaying(key)).catch(() => setPlaying(null));
  };

  const done = entries.filter((e) => results[e.key]?.status === "done");
  // A/B: alterna entre las dos primeras muestras listas, en el mismo punto de reproducción.
  const ab = () => {
    if (done.length < 2) return;
    const [a, b] = done;
    const next = playing === a.key ? b.key : a.key;
    const pos = audio.current?.currentTime ?? 0;
    play(next, pos);
  };

  const styleLabel = STYLES.find((s) => s.id === style)?.label ?? style;
  const langLabel = LANGUAGES.find((l) => l.id === language)?.label;

  return (
    <main className="space-y-5 px-5 pt-5">
      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/45">Comparar voces (A/B)</h2>
        <p className="text-xs text-white/50">
          El mismo párrafo con cada voz elegida. Estilo y efectos: los de la pestaña Crear (<b className="text-white/70">{styleLabel}</b>).
        </p>
      </section>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10">
        {LANGUAGES.map((l) => (
          <button key={l.id} onClick={() => onLanguage(l.id)} className={`rounded-xl py-2.5 text-sm font-semibold ${language === l.id ? "bg-white text-black" : "text-white/60"}`}>
            {l.flag} {l.label}
          </button>
        ))}
      </div>

      <section>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={MAX_COMPARE_CHARS}
          className="w-full resize-y rounded-2xl bg-white/[0.04] p-4 text-base leading-relaxed outline-none ring-1 ring-white/10 focus:ring-violet-400/70"
          aria-label="Párrafo de prueba"
        />
        <p className="text-right text-xs tabular-nums text-white/40">{text.length} / {MAX_COMPARE_CHARS}</p>
      </section>

      <section className="space-y-2">
        {entries.map((e) => {
          const v = VOICES.find((x) => x.id === e.voiceId)!;
          const r = results[e.key];
          const on = selected.includes(e.key);
          return (
            <div key={e.key} className={`rounded-2xl p-3 ring-1 ${on ? "bg-violet-500/10 ring-violet-400/50" : "bg-white/[0.04] ring-white/10"}`} data-testid={`cmp-${e.key}`}>
              <div className="flex items-center gap-3">
                <input type="checkbox" checked={on} onChange={() => toggle(e.key)} className="h-5 w-5 accent-violet-400" aria-label={`Incluir ${v.name}`} />
                <div className="min-w-0 flex-1" onClick={() => toggle(e.key)}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{v.name}</span>
                    {v.favorite && <Badge tone="amber">⭐ Favorita</Badge>}
                    <Badge tone={v.engine === "kokoro" ? "violet" : v.engine === "clone" ? "amber" : "emerald"}>{ENGINES[v.engine].label}</Badge>
                    <Badge>{v.gender === "female" ? "Femenina" : "Masculina"}</Badge>
                    {e.ptPhonemes && <Badge tone="amber">{e.ptPhonemes === "brasil" ? "Pronuncia Brasil" : "Pronuncia clásica"}</Badge>}
                  </div>
                  <p className="text-[11px] text-white/45">
                    {langLabel} · acento {v.accent} · estilo {styleLabel}
                  </p>
                </div>
                {r?.status === "done" ? (
                  <button onClick={() => play(e.key)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black" aria-label={`Reproducir ${v.name}`}>
                    {playing === e.key ? "❚❚" : "▶"}
                  </button>
                ) : r?.status === "running" ? (
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : r?.status === "pending" ? (
                  <span className="text-[11px] text-white/40">en cola</span>
                ) : null}
              </div>
              {r?.status === "done" && (
                <div className="mt-2 flex items-center justify-between pl-8 text-[11px] text-white/45">
                  <span>{r.duration ? formatTime(r.duration) : ""} · generado en {((r.ms ?? 0) / 1000).toFixed(1)} s</span>
                  <button onClick={() => onUse(e.voiceId, e.ptPhonemes)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white active:bg-white/20">
                    Usar esta voz
                  </button>
                </div>
              )}
              {r?.status === "error" && <p className="mt-2 pl-8 text-xs text-rose-300">{r.error}</p>}
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={run}
          disabled={running || selected.length === 0 || !text.trim()}
          className="col-span-1 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-3.5 text-sm font-bold disabled:opacity-40"
        >
          {running ? "Generando…" : `Generar ${selected.length} muestra${selected.length === 1 ? "" : "s"}`}
        </button>
        {running ? (
          <button onClick={() => (stopRef.current = true)} className="rounded-2xl bg-white/5 py-3.5 text-sm text-white/70">Detener</button>
        ) : (
          <button onClick={ab} disabled={done.length < 2} className="rounded-2xl bg-white/10 py-3.5 text-sm font-semibold disabled:opacity-40">
            Alternar A/B
          </button>
        )}
      </div>
      <p className="pb-4 text-center text-[11px] text-white/35">«Alternar A/B» salta entre las dos primeras muestras listas en el mismo segundo.</p>
    </main>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone?: "violet" | "emerald" | "amber" }) {
  const cls = tone === "violet" ? "bg-violet-500/20 text-violet-200" : tone === "emerald" ? "bg-emerald-500/20 text-emerald-200" : tone === "amber" ? "bg-amber-500/20 text-amber-200" : "bg-white/10 text-white/60";
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cls}`}>{children}</span>;
}
