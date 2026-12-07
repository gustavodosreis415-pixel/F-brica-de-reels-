"use client";

import { useRef, useState } from "react";
import { deleteMyVoice, saveMyVoice, type MyVoice } from "@/lib/client/myvoice";
import { formatTime } from "@/lib/client/api";

// Subir / cambiar / borrar la muestra para clonar tu voz. Exige consentimiento explícito.

interface Props {
  voice: MyVoice | null;
  onChange: (v: MyVoice | null) => void;
}

export function MyVoicePanel({ voice, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onChange(await saveMyVoice(file, file.name));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const listen = () => {
    if (!voice) return;
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
      return;
    }
    const a = audio.current ?? new Audio();
    audio.current = a;
    a.src = URL.createObjectURL(voice.audio);
    a.onended = () => setPlaying(false);
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  return (
    <div className="rounded-2xl bg-amber-400/[0.06] p-4 ring-1 ring-amber-300/25" data-testid="myvoice">
      <p className="text-sm font-semibold">🎤 Mi voz (clonada)</p>
      {voice ? (
        <>
          <p className="mt-1 text-xs text-white/55">
            Muestra: {voice.name} · {formatTime(voice.seconds)} · guardada solo en este dispositivo
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <button onClick={listen} className="rounded-xl bg-white/10 py-2 font-semibold">{playing ? "Pausar" : "Escuchar"}</button>
            <button onClick={() => input.current?.click()} disabled={busy} className="rounded-xl bg-white/10 py-2 font-semibold">{busy ? "Subiendo…" : "Cambiar"}</button>
            <button
              onClick={async () => {
                audio.current?.pause();
                await deleteMyVoice();
                onChange(null);
              }}
              className="rounded-xl bg-rose-500/15 py-2 font-semibold text-rose-200"
            >
              Borrar
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-xs leading-snug text-white/55">
            Subí un audio de 10 a 30 s con tu voz, sin música ni ruido. En el iPhone podés elegir un archivo o una nota de voz guardada en Archivos.
          </p>
          <label className="mt-3 flex items-start gap-2 text-xs text-white/75">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-400" />
            Confirmo que esta voz es mía o que tengo permiso de su dueño para clonarla.
          </label>
          <button
            onClick={() => input.current?.click()}
            disabled={!consent || busy}
            className="mt-3 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-black disabled:opacity-40"
          >
            {busy ? "Subiendo y verificando…" : "Elegir muestra de voz"}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      <input ref={input} type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg" className="hidden" onChange={(e) => pick(e.target.files?.[0])} aria-label="Muestra de voz" />
    </div>
  );
}
