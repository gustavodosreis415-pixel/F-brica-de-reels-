"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/client/api";

interface Props {
  audio: Blob; // el MP3
  filename: string;
  autoPlay?: boolean;
}

export function AudioPlayer({ audio, filename, autoPlay }: Props) {
  const src = useMemo(() => URL.createObjectURL(audio), [audio]);
  useEffect(() => () => URL.revokeObjectURL(src), [src]);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    if (autoPlay) a.play().catch(() => {});
  }, [src, autoPlay]);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };
  const skip = (d: number) => {
    const a = ref.current;
    if (a) a.currentTime = Math.min(Math.max(0, a.currentTime + d), a.duration || 0);
  };
  const cycleRate = () => {
    const rates = [1, 1.25, 1.5, 0.75];
    const next = rates[(rates.indexOf(rate) + 1) % rates.length];
    setRate(next);
    if (ref.current) ref.current.playbackRate = next;
  };

  const share = async () => {
    try {
      const file = new File([audio], filename, { type: "audio/mpeg" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: filename });
    } catch {
      /* el usuario canceló */
    }
  };

  return (
    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
      />
      <input
        type="range"
        aria-label="Posición"
        min={0}
        max={duration || 0}
        step={0.1}
        value={time}
        onChange={(e) => {
          if (ref.current) ref.current.currentTime = Number(e.target.value);
        }}
        className="range w-full"
        style={{ ["--p" as string]: `${duration ? (time / duration) * 100 : 0}%` }}
      />
      <div className="mt-1 flex justify-between text-xs tabular-nums text-white/50">
        <span>{formatTime(time)}</span>
        <span>{formatTime(duration)}</span>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button onClick={cycleRate} className="w-14 rounded-full py-2 text-sm font-semibold text-white/70 active:bg-white/10" aria-label="Velocidad de reproducción">
          {rate}×
        </button>
        <div className="flex items-center gap-5">
          <button onClick={() => skip(-15)} className="rounded-full p-2 text-white/80 active:bg-white/10" aria-label="Atrás 15 segundos">
            <SkipIcon back />
          </button>
          <button
            onClick={toggle}
            className="grid h-16 w-16 place-items-center rounded-full bg-white text-black shadow-lg shadow-violet-500/20 active:scale-95 transition"
            aria-label={playing ? "Pausa" : "Reproducir"}
          >
            {playing ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            ) : (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
            )}
          </button>
          <button onClick={() => skip(15)} className="rounded-full p-2 text-white/80 active:bg-white/10" aria-label="Adelante 15 segundos">
            <SkipIcon />
          </button>
        </div>
        <div className="w-14" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a
          href={src}
          download={filename}
          className="flex items-center justify-center gap-2 rounded-xl bg-white/10 py-3 text-sm font-semibold active:bg-white/20"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" /></svg>
          Descargar MP3
        </a>
        <button onClick={share} className="flex items-center justify-center gap-2 rounded-xl bg-white/10 py-3 text-sm font-semibold active:bg-white/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 15V4m0 0L8 8m4-4 4 4M6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6" /></svg>
          Compartir
        </button>
      </div>
    </div>
  );
}

function SkipIcon({ back }: { back?: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" style={back ? undefined : { transform: "scaleX(-1)" }}>
      <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4" />
      <text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" style={back ? undefined : { transform: "scaleX(-1)", transformOrigin: "12px 12px" }}>15</text>
    </svg>
  );
}
