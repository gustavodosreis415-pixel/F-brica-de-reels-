"use client";

import dynamic from "next/dynamic";

// El estudio vive entero en el navegador (historial en IndexedDB, preferencias en localStorage).
export const StudioClient = dynamic(() => import("./Studio").then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-dvh place-items-center text-sm text-white/40">Cargando Voice AI Studio…</div>
  ),
});
