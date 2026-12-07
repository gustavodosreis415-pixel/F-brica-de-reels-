"use client";

import { useState } from "react";
import { CONTROLS, EQ, MAX_SPEED, MIN_SPEED, type EqId, type Voice, type VoiceSettings } from "@/lib/tts/catalog";

// Controles separados por lo que hacen de verdad:
//  - Motor de voz: lo que cambia el modelo al sintetizar (velocidad, variación de Piper, pronuncia).
//  - Efectos de audio: posproducción con ffmpeg sobre la voz ya generada. No son emociones del modelo.

const EQ_LABELS: Record<EqId, string> = { flat: "Plana", presence: "Presencia", warm: "Cálida", dark: "Oscura" };

interface Props {
  voice: Voice | undefined;
  settings: VoiceSettings;
  onChange: (s: VoiceSettings) => void;
  brasilPhonemes: boolean; // el servidor ofrece la transcripción brasileña para Kokoro pt
}

export function Controls({ voice, settings, onChange, brasilPhonemes }: Props) {
  const [openFx, setOpenFx] = useState(false);
  const set = (patch: Partial<VoiceSettings>) => onChange({ ...settings, ...patch });
  const piper = voice?.engine === "piper";
  const clone = voice?.engine === "clone";
  const kokoroPt = voice?.engine === "kokoro" && voice.language === "pt-br";

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
        <p className="text-sm font-semibold">Motor de voz</p>
        <p className="mb-2 text-[11px] text-white/40">Lo cambia el modelo al generar la voz.</p>
        <Slider
          label="Velocidad"
          value={settings.speed}
          min={MIN_SPEED}
          max={MAX_SPEED}
          step={0.01}
          format={(v) => `${v.toFixed(2)}×`}
          onChange={(speed) => set({ speed })}
          ends={["Lenta", "Rápida"]}
        />
        {(piper || clone) && (
          <Slider
            label={clone ? "Expresividad" : "Variación de entonación"}
            value={settings.variation ?? 0.5}
            min={CONTROLS.variation[0]}
            max={CONTROLS.variation[1]}
            step={0.05}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(variation) => set({ variation })}
            ends={["Estable", "Más viva"]}
            hint={clone ? "Clon: exageración de Chatterbox (50% = como tu muestra)." : "Piper: ruido del modelo (prosodia menos monótona)."}
          />
        )}
        {kokoroPt && brasilPhonemes && (
          <div className="mt-3">
            <p className="text-xs text-white/60">Pronuncia (Kokoro pt-BR)</p>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
              {(["classic", "brasil"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => set({ ptPhonemes: p })}
                  className={`rounded-lg py-2 text-xs font-semibold ${(settings.ptPhonemes ?? "classic") === p ? "bg-white text-black" : "text-white/60"}`}
                >
                  {p === "classic" ? "Clásica (espeak)" : "Brasil (Piper espeak)"}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
        <button onClick={() => setOpenFx((o) => !o)} className="flex w-full items-center justify-between p-4 text-left" aria-expanded={openFx}>
          <span>
            <span className="block text-sm font-semibold">Efectos de audio (posproducción)</span>
            <span className="block text-[11px] text-white/40">
              Pausas {settings.pauses.toFixed(1)}× · Tono {fmtSemi(settings.pitch)} · Sala {Math.round(settings.reverb * 100)}% · EQ {EQ_LABELS[settings.eq]}
            </span>
          </span>
          <span className={`text-white/50 transition ${openFx ? "rotate-180" : ""}`}>⌄</span>
        </button>
        {openFx && (
          <div className="px-4 pb-4">
            <p className="mb-2 rounded-lg bg-black/30 p-2 text-[11px] leading-snug text-white/50">
              Se aplican al audio ya generado. Cambian cómo suena (pausas, tono, sala, ecualización), no la emoción del modelo.
            </p>
            <Slider label="Pausas entre frases" value={settings.pauses} min={CONTROLS.pauses[0]} max={CONTROLS.pauses[1]} step={0.05} format={(v) => `${v.toFixed(2)}×`} onChange={(pauses) => set({ pauses })} ends={["Cortas", "Dramáticas"]} />
            <Slider label="Tono" value={settings.pitch} min={CONTROLS.pitch[0]} max={CONTROLS.pitch[1]} step={0.25} format={fmtSemi} onChange={(pitch) => set({ pitch })} ends={["Grave", "Agudo"]} />
            <Slider label="Sala (reverberación)" value={settings.reverb} min={CONTROLS.reverb[0]} max={CONTROLS.reverb[1]} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(reverb) => set({ reverb })} ends={["Seca", "Amplia"]} />
            <Slider label="Compresión" value={settings.compression} min={CONTROLS.compression[0]} max={CONTROLS.compression[1]} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(compression) => set({ compression })} ends={["Natural", "Densa"]} />
            <p className="mt-3 text-xs text-white/60">Ecualización</p>
            <div className="mt-1 grid grid-cols-4 gap-1 rounded-xl bg-black/30 p-1">
              {(Object.keys(EQ) as EqId[]).map((id) => (
                <button key={id} onClick={() => set({ eq: id })} className={`rounded-lg py-2 text-xs font-semibold ${settings.eq === id ? "bg-white text-black" : "text-white/60"}`}>
                  {EQ_LABELS[id]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function fmtSemi(v: number) {
  return `${v > 0 ? "+" : ""}${v.toFixed(2).replace(/\.?0+$/, "") || "0"} st`;
}

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  ends: [string, string];
  hint?: string;
}) {
  const { label, value, min, max, step, format, onChange, ends, hint } = props;
  return (
    <div className="mt-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-white/60">{label}</span>
        <span className="text-sm font-semibold tabular-nums text-violet-300">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range w-full"
        style={{ ["--p" as string]: `${((value - min) / (max - min)) * 100}%` }}
        aria-label={label}
      />
      <div className="flex justify-between text-[11px] text-white/35">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
      {hint && <p className="text-[11px] text-white/35">{hint}</p>}
    </div>
  );
}
