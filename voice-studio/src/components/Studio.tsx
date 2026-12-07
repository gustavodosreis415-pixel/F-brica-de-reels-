"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ENGINES,
  LANGUAGES,
  MAX_CHARS,
  STYLES,
  VOICES,
  estimateSeconds,
  getStyle,
  getVoice,
  settingsFromStyle,
  type EngineId,
  type Language,
  type StyleId,
  type VoiceSettings,
} from "@/lib/tts/catalog";
import { api, fetchAudio, formatTime, getAccessKey, launchJob, setAccessKey, type JobView } from "@/lib/client/api";
import { deleteHistory, listHistory, saveHistory, type HistoryItem } from "@/lib/client/history";
import { AudioPlayer } from "./AudioPlayer";
import { Compare } from "./Compare";
import { Controls } from "./Controls";
import { MyVoicePanel } from "./MyVoicePanel";
import { ensureReference, getMyVoice, type MyVoice } from "@/lib/client/myvoice";

type Tab = "create" | "compare" | "history";
const PENDING_KEY = "vas-pending-job";
const PREFS_KEY = "vas-prefs";

interface Pending {
  jobId: string;
  text: string;
  voiceId: string;
  style: StyleId;
  speed: number;
  settings?: VoiceSettings;
}

function filenameFor(item: { title: string; createdAt: number }) {
  const slug = item.title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "narracion";
  return `${slug}-${new Date(item.createdAt).toISOString().slice(0, 10)}.mp3`;
}

function titleFor(text: string) {
  const first = text.trim().split(/\n/)[0].trim();
  return first.length > 60 ? first.slice(0, 57).trimEnd() + "…" : first;
}

function loadPrefs(): Partial<{ language: Language; voiceId: string; style: StyleId; speed: number; settings: VoiceSettings; text: string }> {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    return {
      language: p.language === "es" || p.language === "pt-br" ? p.language : undefined,
      voiceId: getVoice(p.voiceId) ? p.voiceId : undefined,
      style: getStyle(p.style) ? p.style : undefined,
      speed: typeof p.speed === "number" ? p.speed : undefined,
      settings: p.settings && typeof p.settings === "object" && getStyle(p.style) ? settingsFromStyle(p.style, sanitize(p.settings)) : undefined,
      text: typeof p.text === "string" ? p.text : undefined,
    };
  } catch {
    return {};
  }
}

// Solo valores numéricos/EQ conocidos de unas preferencias guardadas (pueden ser de otra versión).
function sanitize(o: Record<string, unknown>): Partial<VoiceSettings> {
  const out: Record<string, unknown> = {};
  for (const k of ["speed", "pauses", "pitch", "reverb", "compression", "variation"]) if (typeof o[k] === "number") out[k] = o[k];
  if (typeof o.eq === "string" && ["flat", "presence", "warm", "dark"].includes(o.eq)) out.eq = o.eq;
  if (o.ptPhonemes === "classic" || o.ptPhonemes === "brasil") out.ptPhonemes = o.ptPhonemes;
  return out as Partial<VoiceSettings>;
}

function loadPending(): Pending | null {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
  } catch {
    return null;
  }
}

// Se renderiza solo en el navegador (ver StudioClient): puede leer localStorage al iniciar.
export function Studio() {
  const [prefs] = useState(loadPrefs);
  const [tab, setTab] = useState<Tab>("create");
  const [language, setLanguage] = useState<Language>(prefs.language ?? "pt-br");
  const [chosenVoiceId, setVoiceId] = useState(prefs.voiceId ?? "mi-voz");
  const [style, setStyle] = useState<StyleId>(prefs.style ?? "documental");
  const [settings, setSettings] = useState<VoiceSettings>(
    () => prefs.settings ?? settingsFromStyle(prefs.style ?? "documental", prefs.speed ? { speed: prefs.speed } : {}),
  );
  const speed = settings.speed;
  const [engines, setEngines] = useState<EngineId[]>(["kokoro"]);
  const [brasilPhonemes, setBrasilPhonemes] = useState(false);
  const [text, setText] = useState(prefs.text ?? "");
  const [job, setJob] = useState<JobView | null>(null);
  const [eta, setEta] = useState<number | null>(null);
  const [pending, setPending] = useState<Pending | null>(loadPending);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<HistoryItem | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [previewing, setPreviewing] = useState<string | null>(null);
  const previewAudio = useRef<HTMLAudioElement | null>(null);
  const [myVoice, setMyVoice] = useState<MyVoice | null>(null);

  const voices = useMemo(() => VOICES.filter((v) => v.language === language && engines.includes(v.engine)).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)),
    [language, engines],
  );
  // Si la voz guardada no existe en este servidor (p. ej. Piper sin el backend Python), usamos otra.
  const voiceId = voices.some((v) => v.id === chosenVoiceId) ? chosenVoiceId : (voices[0]?.id ?? chosenVoiceId);
  const voice = getVoice(voiceId);
  const busy = job?.status === "queued" || job?.status === "running";

  // --- Arranque: preferencias, historial, trabajo pendiente y clave ---
  useEffect(() => {
    listHistory().then(setHistory).catch(() => {});
    getMyVoice().then(setMyVoice).catch(() => {});
    api<{ needsKey: boolean; authorized: boolean; engines?: EngineId[]; backend?: string }>("/api/health")
      .then((h) => {
        setNeedsKey(h.needsKey && !h.authorized);
        if (h.engines?.length) setEngines(h.engines.filter((e): e is EngineId => e in ENGINES));
        // La transcripción brasileña (espeak de Piper) solo existe en el servidor Python.
        setBrasilPhonemes(h.backend === "gradio" && Boolean(h.engines?.includes("piper")));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(PREFS_KEY, JSON.stringify({ language, voiceId, style, speed, settings, text })), 400);
    return () => clearTimeout(t);
  }, [language, voiceId, style, speed, settings, text]);

  // --- Seguimiento del trabajo en curso ---
  useEffect(() => {
    if (!pending) return;
    let stop = false;
    let lastLaunch = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const j = await api<JobView>(`/api/jobs/${pending.jobId}`);
        if (stop) return;
        setJob(j);
        if (j.stale && Date.now() - lastLaunch > 10_000) {
          lastLaunch = Date.now();
          launchJob(j.id).catch(() => {});
        }
        if (j.status === "running" && j.startedAt && j.progress >= 0.03) {
          const elapsed = (Date.now() - j.startedAt) / 1000;
          setEta(Math.max(0, elapsed / j.progress - elapsed));
        } else setEta(null);
        if (j.status === "done") {
          const audio = await fetchAudio(`/api/jobs/${j.id}/audio`);
          const item: HistoryItem = {
            id: j.id,
            createdAt: Date.now(),
            title: titleFor(pending.text),
            text: pending.text,
            voiceId: pending.voiceId,
            style: pending.style,
            speed: pending.speed,
            settings: pending.settings,
            engine: getVoice(pending.voiceId)?.engine,
            durationSeconds: j.durationSeconds ?? 0,
            size: audio.size,
            audio,
          };
          await saveHistory(item).catch(() => {});
          setHistory(await listHistory().catch(() => [item]));
          setCurrent(item);
          finish();
          return;
        }
        if (j.status === "error" || j.status === "cancelled") {
          if (j.status === "error") setError(j.error || "Falló la generación.");
          finish();
          return;
        }
      } catch (e) {
        if (stop) return;
        const status = (e as { status?: number }).status;
        if (status === 404 || status === 401) {
          setError(status === 404 ? "El servidor se reinició y el trabajo se perdió. Volvé a generarlo." : "Clave de acceso incorrecta.");
          finish();
          return;
        }
      }
      timer = setTimeout(tick, 1500);
    };
    const finish = () => {
      localStorage.removeItem(PENDING_KEY);
      setPending(null);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [pending]);

  // --- Acciones ---
  const generate = async () => {
    setError(null);
    try {
      const body: Record<string, unknown> = { text, voiceId, style, ...requestSettings(settings, voice) };
      const post = () => api<JobView>("/api/jobs", { method: "POST", body: JSON.stringify(body) });
      let j: JobView;
      if (voice?.needsReference) {
        if (!myVoice) throw new Error("Primero subí una muestra de tu voz (abajo de las voces).");
        body.referenceId = await ensureReference();
        // Si el servidor se reinició y perdió la muestra, la subimos de nuevo y reintentamos.
        j = await post().catch(async (e) => {
          if ((e as { code?: string }).code !== "reference") throw e;
          body.referenceId = await ensureReference(true);
          return post();
        });
      } else j = await post();
      await launchJob(j.id);
      const p: Pending = { jobId: j.id, text, voiceId, style, speed, settings };
      localStorage.setItem(PENDING_KEY, JSON.stringify(p));
      setJob(j);
      setCurrent(null);
      setPending(p);
    } catch (e) {
      setError((e as Error).message);
      if ((e as { status?: number }).status === 401) setNeedsKey(true);
    }
  };

  const cancel = async () => {
    if (!job) return;
    await api(`/api/jobs/${job.id}`, { method: "DELETE" }).catch(() => {});
  };

  const preview = async (id: string) => {
    previewAudio.current?.pause();
    if (previewing === id) {
      setPreviewing(null);
      return;
    }
    setPreviewing(id);
    try {
      const blob = await fetchAudio(`/api/preview?voice=${id}&style=${style}`);
      const a = new Audio(URL.createObjectURL(blob));
      previewAudio.current = a;
      a.onended = () => setPreviewing((p) => (p === id ? null : p));
      await a.play();
    } catch (e) {
      setError((e as Error).message);
      setPreviewing(null);
    }
  };

  const pickLanguage = (l: Language) => {
    setLanguage(l);
    const available = VOICES.filter((v) => v.language === l && engines.includes(v.engine));
    const same = (myVoice ? available.find((v) => v.engine === "clone") : undefined) ??
      available.find((v) => v.favorite && !v.needsReference) ?? available.find((v) => v.gender === voice?.gender && v.engine === voice?.engine) ?? available.find((v) => v.gender === voice?.gender);
    setVoiceId((same ?? available[0]).id);
  };

  // Un estilo solo carga valores iniciales en los controles; se mantienen las opciones del motor.
  const pickStyle = (s: StyleId) => {
    setStyle(s);
    setSettings((cur) => settingsFromStyle(s, { variation: cur.variation, ptPhonemes: cur.ptPhonemes }));
  };

  const chooseVoice = (id: string, ptPhonemes?: "classic" | "brasil") => {
    const v = getVoice(id);
    if (!v) return;
    setLanguage(v.language);
    setVoiceId(id);
    if (ptPhonemes) setSettings((cur) => ({ ...cur, ptPhonemes }));
    setTab("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (item: HistoryItem) => {
    await deleteHistory(item.id);
    setHistory((h) => h.filter((x) => x.id !== item.id));
    if (current?.id === item.id) setCurrent(null);
  };

  const reuse = (item: HistoryItem) => {
    const v = getVoice(item.voiceId);
    if (v) {
      setLanguage(v.language);
      setVoiceId(v.id);
    }
    const st = (getStyle(item.style)?.id ?? "neutral") as StyleId;
    setStyle(st);
    setSettings(item.settings ? settingsFromStyle(st, sanitize(item.settings as unknown as Record<string, unknown>)) : settingsFromStyle(st, { speed: item.speed }));
    setText(item.text);
    setTab("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const est = estimateSeconds(text, speed);
  const tooLong = text.length > MAX_CHARS;

  // --- Interfaz ---
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-[calc(env(safe-area-inset-bottom)+11rem)]">
      <header className="sticky top-0 z-20 border-b border-white/5 bg-[#09090f]/80 px-5 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/30">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" /></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Voice AI Studio</h1>
            <p className="text-xs text-white/50">Narración neural · pt-BR y español</p>
          </div>
        </div>
      </header>

      {needsKey && (
        <div className="m-5 rounded-2xl bg-amber-500/10 p-4 ring-1 ring-amber-500/30">
          <p className="text-sm font-semibold text-amber-200">Este servidor pide una clave de acceso</p>
          <div className="mt-3 flex gap-2">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Clave"
              className="min-w-0 flex-1 rounded-xl bg-black/40 px-3 py-2.5 text-base outline-none ring-1 ring-white/10 focus:ring-violet-400"
            />
            <button
              onClick={async () => {
                setAccessKey(keyInput.trim());
                const h = await api<{ authorized: boolean }>("/api/health").catch(() => ({ authorized: false }));
                setNeedsKey(!h.authorized);
                if (!h.authorized) setError("Clave incorrecta.");
                else setError(null);
              }}
              className="rounded-xl bg-amber-400 px-4 font-semibold text-black"
            >
              Entrar
            </button>
          </div>
          {getAccessKey() && <p className="mt-2 text-xs text-white/40">Clave guardada en este dispositivo.</p>}
        </div>
      )}

      {tab === "compare" ? (
        <Compare
          language={language}
          onLanguage={pickLanguage}
          engines={engines}
          brasilPhonemes={brasilPhonemes}
          style={style}
          settings={settings}
          onUse={chooseVoice}
          hasMyVoice={Boolean(myVoice)}
        />
      ) : tab === "create" ? (
        <main className="space-y-6 px-5 pt-5">
          {/* Idioma */}
          <section>
            <Label>Idioma</Label>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  onClick={() => pickLanguage(l.id)}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${language === l.id ? "bg-white text-black shadow" : "text-white/60"}`}
                >
                  {l.flag} {l.label}
                </button>
              ))}
            </div>
          </section>

          {/* Voces */}
          <section>
            <Label>Voz</Label>
            <div className="grid grid-cols-1 gap-2">
              {voices.map((v) => {
                const selected = v.id === voiceId;
                return (
                  <div
                    key={v.id}
                    onClick={() => setVoiceId(v.id)}
                    role="radio"
                    aria-checked={selected}
                    tabIndex={0}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 transition ${selected ? "bg-violet-500/15 ring-violet-400/70" : "bg-white/[0.04] ring-white/10 active:bg-white/[0.08]"}`}
                  >
                    <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-bold ${v.gender === "female" ? "bg-gradient-to-br from-rose-400 to-fuchsia-500" : "bg-gradient-to-br from-sky-400 to-indigo-500"}`}>
                      {v.name[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="whitespace-nowrap font-semibold">{v.name}</span>
                        {v.favorite && <span className="whitespace-nowrap rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">⭐ Favorita</span>}
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/60">{v.gender === "female" ? "Femenina" : "Masculina"}</span>
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${v.engine === "kokoro" ? "bg-violet-500/20 text-violet-200" : v.engine === "clone" ? "bg-amber-500/20 text-amber-200" : "bg-emerald-500/20 text-emerald-200"}`}>{ENGINES[v.engine].label}</span>
                      </div>
                      <p className="truncate text-xs text-white/50">Acento {v.accent} · {v.description}</p>
                    </div>
                    {!v.needsReference && <button
                      onClick={(e) => {
                        e.stopPropagation();
                        preview(v.id);
                      }}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 active:bg-white/20"
                      aria-label={`Escuchar ${v.name}`}
                    >
                      {previewing === v.id ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
                      )}
                    </button>}
                  </div>
                );
              })}
            </div>
            {voice?.engine === "clone" && (
              <div className="mt-2">
                <MyVoicePanel voice={myVoice} onChange={setMyVoice} />
              </div>
            )}
          </section>

          {/* Estilo */}
          <section>
            <Label>Estilo de narración</Label>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => pickStyle(s.id)}
                  className={`rounded-2xl p-3 text-left ring-1 transition ${style === s.id ? "bg-violet-500/15 ring-violet-400/70" : "bg-white/[0.04] ring-white/10"}`}
                >
                  <div className="text-sm font-semibold">{STYLE_ICONS[s.id]} {s.label}</div>
                  <div className="mt-0.5 text-xs leading-snug text-white/50">{s.description}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Controles: motor de voz y efectos de posproducción, por separado */}
          <section>
            <Label>Ajustes</Label>
            <Controls voice={voice} settings={settings} onChange={setSettings} brasilPhonemes={brasilPhonemes} />
          </section>

          {/* Guion */}
          <section>
            <div className="flex items-baseline justify-between">
              <Label>Guion</Label>
              {text && (
                <button onClick={() => setText("")} className="text-xs text-white/50">Borrar</button>
              )}
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              placeholder={language === "es" ? "Pegá aquí tu guion… Usá «…» para pausas de suspenso y párrafos para pausas largas." : "Cole aqui o seu roteiro… Use «…» para pausas de suspense e parágrafos para pausas longas."}
              className="w-full resize-y rounded-2xl bg-white/[0.04] p-4 text-base leading-relaxed outline-none ring-1 ring-white/10 placeholder:text-white/30 focus:ring-violet-400/70"
            />
            <div className={`mt-1 flex justify-between text-xs tabular-nums ${tooLong ? "text-rose-400" : "text-white/40"}`}>
              <span>{text.length.toLocaleString("es")} / {MAX_CHARS.toLocaleString("es")}</span>
              <span>≈ {formatTime(est)} de audio</span>
            </div>
          </section>

          {error && <div className="rounded-2xl bg-rose-500/10 p-4 text-sm text-rose-200 ring-1 ring-rose-500/30">{error}</div>}

          {/* Progreso */}
          {busy && job && (
            <section className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">
                  {job.status === "queued" ? `En cola (posición ${job.queuePosition})` : `Generando voz…${job.device ? (job.device === "cpu" ? " (CPU)" : " (GPU)") : ""}`}
                </span>
                <span className="tabular-nums text-white/60">{Math.round(job.progress * 100)}%</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-700" style={{ width: `${Math.max(3, job.progress * 100)}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-white/50">
                <span>{job.segmentsTotal ? `Frase ${job.segmentsDone} de ${job.segmentsTotal}` : "Preparando el modelo…"}</span>
                <span>{eta != null ? `Faltan ~${formatTime(eta)}` : ""}</span>
              </div>
              <p className="mt-3 text-xs text-white/40">Podés salir de la app: al volver, retoma el seguimiento.</p>
              <button onClick={cancel} className="mt-3 w-full rounded-xl bg-white/5 py-2.5 text-sm text-white/70 active:bg-white/10">Cancelar</button>
            </section>
          )}

          {current && !busy && (
            <section>
              <Label>Resultado</Label>
              <AudioPlayer key={current.id} audio={current.audio} filename={filenameFor(current)} autoPlay />
            </section>
          )}
        </main>
      ) : (
        <main className="space-y-3 px-5 pt-5">
          {history.length === 0 && (
            <div className="mt-20 text-center text-white/40">
              <p className="text-4xl">🎙️</p>
              <p className="mt-3 text-sm">Todavía no generaste audios.<br />Se guardan en este iPhone.</p>
            </div>
          )}
          {history.map((item) => {
            const v = getVoice(item.voiceId);
            const open = current?.id === item.id;
            return (
              <div key={item.id} className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                <button className="w-full text-left" onClick={() => setCurrent(open ? null : item)}>
                  <p className="line-clamp-2 font-semibold leading-snug">{item.title}</p>
                  <p className="mt-1 text-xs text-white/50">
                    {v?.name ?? item.voiceId}{v ? ` (${ENGINES[v.engine].label})` : ""} · {getStyle(item.style)?.label} · {item.speed.toFixed(2)}× · {formatTime(item.durationSeconds)} · {(item.size / 1e6).toFixed(1)} MB
                  </p>
                  <p className="text-xs text-white/30">{new Date(item.createdAt).toLocaleString("es")}</p>
                </button>
                {open && (
                  <div className="mt-3 space-y-2">
                    <AudioPlayer key={item.id} audio={item.audio} filename={filenameFor(item)} />
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => reuse(item)} className="rounded-xl bg-white/5 py-2.5 text-sm text-white/80 active:bg-white/10">Reusar guion</button>
                      <button onClick={() => remove(item)} className="rounded-xl bg-rose-500/10 py-2.5 text-sm text-rose-300 active:bg-rose-500/20">Eliminar</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </main>
      )}

      {/* Botón generar + barra de pestañas */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-[#09090f]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-xl px-5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-3">
          {tab === "create" && (
            <button
              onClick={generate}
              disabled={busy || !text.trim() || tooLong || needsKey || (voice?.needsReference && !myVoice)}
              className="mb-3 w-full rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-4 text-base font-bold shadow-lg shadow-violet-500/25 transition active:scale-[0.98] disabled:opacity-40"
            >
              {busy ? "Generando…" : "Generar audio"}
            </button>
          )}
          <nav className="grid grid-cols-3 text-xs">
            <TabButton active={tab === "create"} onClick={() => setTab("create")} label="Crear">
              <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm7 9a7 7 0 0 1-14 0m7 7v3" />
            </TabButton>
            <TabButton active={tab === "compare"} onClick={() => setTab("compare")} label="Comparar">
              <path d="M4 7h10M4 7l3-3M4 7l3 3M20 17H10m10 0-3-3m3 3-3 3" />
            </TabButton>
            <TabButton active={tab === "history"} onClick={() => setTab("history")} label={`Historial${history.length ? ` (${history.length})` : ""}`}>
              <path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4m5-1v5l3 2" />
            </TabButton>
          </nav>
        </div>
      </div>
    </div>
  );
}

// Solo lo que aplica a la voz elegida (variación: Piper; pronuncia: Kokoro pt-BR).
function requestSettings(s: VoiceSettings, v: ReturnType<typeof getVoice>) {
  const { variation, ptPhonemes, ...rest } = s;
  return {
    ...rest,
    ...((v?.engine === "piper" || v?.engine === "clone") && variation !== undefined ? { variation } : {}),
    ...(v?.engine === "kokoro" && v.language === "pt-br" && ptPhonemes ? { ptPhonemes } : {}),
  };
}

const STYLE_ICONS: Record<StyleId, string> = { neutral: "🎙️", documental: "🌍", misterio: "🕯️", terror: "🩸" };

function Label({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">{children}</h2>;
}

function TabButton({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 py-1 ${active ? "text-violet-300" : "text-white/45"}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
      {label}
    </button>
  );
}
