// Monta el proyecto HyperFrames del reel a partir de:
//   entrada/<audio>, palabras.json (transcripción), escenas.json (plan), imagenes/escena-XX.png
// Escribe reels/<slug>/video/ (index.html + assets/), listo para `npm run render -- <slug>`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, copyFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, carpetaReel, audioEntrada, duracion, leerJSON, salir } from "./lib.mjs";

const slug = process.argv[2];
const dir = carpetaReel(slug);
const W = 1080, H = 1920;

const audio = audioEntrada(dir);
const D = Math.round(duracion(audio) * 100) / 100;
const pPal = join(dir, "palabras.json");
const pEsc = join(dir, "escenas.json");
if (!existsSync(pPal)) salir(`Falta palabras.json: npm run transcribir -- ${slug}`);
if (!existsSync(pEsc)) salir("Falta escenas.json");
const palabras = leerJSON(pPal);
const plan = leerJSON(pEsc);
const escenas = [...plan.escenas].sort((a, b) => a.inicio - b.inicio);

// ---- comprobaciones del plan -------------------------------------------------
const errores = [];
escenas.forEach((e, i) => {
  const img = join(dir, "imagenes", `escena-${String(e.id).padStart(2, "0")}.png`);
  if (!existsSync(img)) errores.push(`falta la imagen de la escena ${e.id}`);
  if (i === 0 && e.inicio > 0.01) errores.push("la primera escena debe empezar en 0");
  if (i > 0 && Math.abs(escenas[i - 1].fin - e.inicio) > 0.01)
    errores.push(`hueco o solape entre escenas ${escenas[i - 1].id} y ${e.id}`);
  if (e.fin - e.inicio < 0.5) errores.push(`escena ${e.id} dura menos de 0.5 s`);
});
if (Math.abs(escenas.at(-1).fin - D) > 0.05)
  errores.push(`la última escena termina en ${escenas.at(-1).fin} s y el audio dura ${D} s`);
if (errores.length) salir("Plan inválido:\n  - " + errores.join("\n  - "));

// ---- proyecto -----------------------------------------------------------------
const vid = join(dir, "video");
rmSync(vid, { recursive: true, force: true });
mkdirSync(join(vid, "assets"), { recursive: true });
copyFileSync(join(RAIZ, "plantilla", "hyperframes.json"), join(vid, "hyperframes.json"));
writeFileSync(join(vid, "meta.json"), JSON.stringify({ id: slug, name: slug, createdAt: new Date().toISOString() }, null, 2));
execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", audio, "-vn", "-ac", "2", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", join(vid, "assets", "voz.m4a")]);
for (const e of escenas) {
  const n = `escena-${String(e.id).padStart(2, "0")}.png`;
  copyFileSync(join(dir, "imagenes", n), join(vid, "assets", n));
}
// Música de fondo opcional: entrada/musica.(mp3|m4a|wav)
const musica = readdirSync(join(dir, "entrada")).find((f) => /^musica\.(mp3|m4a|wav|aac|ogg)$/i.test(f));
if (musica) execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", join(dir, "entrada", musica), "-t", String(D), "-vn", "-ac", "2", "-ar", "48000", "-c:a", "aac", join(vid, "assets", "musica.m4a")]);

// ---- subtítulos: bloques de hasta 3 palabras, sin cruzar cortes de escena ----------
const corte = new Set(escenas.slice(1).map((e) => e.inicio));
const escenaDe = (t) => escenas.findIndex((e) => t >= e.inicio - 0.001 && t < e.fin);
const bloques = [];
let actual = [];
// "subtitulos": false en escenas.json → sin subtítulos (canal Histórias Reais Incríveis).
if (plan.subtitulos !== false) palabras.forEach((w, i) => {
  actual.push({ ...w, i });
  const sig = palabras[i + 1];
  const fin =
    !sig ||
    actual.length >= 3 ||
    /[.,;:!?…]$/.test(w.text) ||
    sig.start - w.end > 0.35 ||
    escenaDe(sig.start) !== escenaDe(w.start);
  if (fin) { bloques.push(actual); actual = []; }
});
const MIN = 0.5; // el texto nunca menos de medio segundo
const subs = bloques.map((b, k) => {
  const ini = b[0].start;
  const sig = bloques[k + 1]?.[0].start ?? D;
  let fin = Math.min(sig, b.at(-1).end + 0.4);
  if (fin - ini < MIN) fin = Math.min(Math.max(sig, ini + MIN), D);
  return { ini, fin: Math.max(fin, ini + 0.2), palabras: b };
});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const r = (n) => Math.round(n * 1000) / 1000;

const MOV = {
  acercar: { from: { scale: 1.0 }, to: { scale: 1.14 } },
  alejar: { from: { scale: 1.16 }, to: { scale: 1.02 } },
  izquierda: { from: { scale: 1.14, xPercent: 4 }, to: { scale: 1.14, xPercent: -4 } },
  derecha: { from: { scale: 1.14, xPercent: -4 }, to: { scale: 1.14, xPercent: 4 } },
  subir: { from: { scale: 1.14, yPercent: 3 }, to: { scale: 1.14, yPercent: -3 } },
  bajar: { from: { scale: 1.14, yPercent: -3 }, to: { scale: 1.14, yPercent: 3 } },
};
const ciclo = ["acercar", "izquierda", "alejar", "derecha", "subir", "acercar", "bajar"];

let hEsc = "", jEsc = "", hSub = "", jSub = "";
// "golpe": false → sin golpe de zoom; movimiento de cámara suave en toda la escena.
// "transicion" por escena: "fundido" (la escena entra fundiéndose sobre la anterior) o "corte".
const FUNDIDO = 0.4;
escenas.forEach((e, k) => {
  const id = `esc-${e.id}`;
  const sig = escenas[k + 1];
  const solape = sig && sig.transicion === "fundido" ? FUNDIDO : 0;
  const d = r(e.fin - e.inicio + solape);
  const n = `escena-${String(e.id).padStart(2, "0")}.png`;
  hEsc += `
    <div id="${id}" class="clip escena" data-start="${r(e.inicio)}" data-duration="${d}" data-track-index="${k % 2}" style="z-index:${k + 1}">
      <img class="foto" src="assets/${n}" alt="" />
    </div>`;
  const m = MOV[e.movimiento] ?? MOV[ciclo[k % ciclo.length]];
  if (k > 0 && e.transicion === "fundido")
    jEsc += `
    tl.fromTo("#${id}", { opacity: 0 }, { opacity: 1, duration: ${FUNDIDO}, ease: "sine.inOut" }, ${r(e.inicio)});`;
  if (plan.golpe === false) {
    jEsc += `
    tl.fromTo("#${id} .foto", ${JSON.stringify(m.from)}, { ...${JSON.stringify(m.to)}, duration: ${d}, ease: "sine.inOut" }, ${r(e.inicio)});`;
  } else {
    const golpe = r(Math.min(0.35, d / 3));
    // Golpe de entrada (enganche en cada cambio de escena) y luego movimiento de cámara continuo.
    const desde = { ...m.from, scale: (m.from.scale ?? 1) + 0.07 };
    jEsc += `
    tl.fromTo("#${id} .foto", ${JSON.stringify(desde)}, { ...${JSON.stringify(m.from)}, duration: ${golpe}, ease: "power3.out" }, ${r(e.inicio)});
    tl.fromTo("#${id} .foto", ${JSON.stringify(m.from)}, { ...${JSON.stringify(m.to)}, duration: ${r(d - golpe)}, ease: "none", immediateRender: false }, ${r(e.inicio + golpe)});`;
  }
  if (e.texto) {
    hSub += `
    <div id="rot-${e.id}" class="clip rotulo" data-start="${r(e.inicio)}" data-duration="${r(Math.max(0.5, d))}" data-track-index="1"><span>${esc(e.texto)}</span></div>`;
    jSub += `
    tl.fromTo("#rot-${e.id} span", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }, ${r(e.inicio)});`;
  }
});

subs.forEach((s, k) => {
  const id = `sub-${k}`;
  hSub += `
    <div id="${id}" class="clip sub" data-start="${r(s.ini)}" data-duration="${r(s.fin - s.ini)}" data-track-index="0"><p>${s.palabras
      .map((w) => `<span id="pal-${w.i}">${esc(w.text)}</span>`)
      .join(" ")}</p></div>`;
  jSub += `
    tl.fromTo("#${id} p", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.12, ease: "power2.out" }, ${r(s.ini)});`;
  s.palabras.forEach((w) => {
    jSub += `
    tl.set("#pal-${w.i}", { color: "${plan.color_resalte || "#FFD60A"}", scale: 1.08 }, ${r(w.start)}); tl.set("#pal-${w.i}", { color: "#fff", scale: 1 }, ${r(Math.min(w.end, s.fin))});`;
  });
});

// "atmosfera": "polvo" → partículas de polvo flotando con luz (profundidad 2.5D).
let hAtm = "", jAtm = "";
if (plan.atmosfera === "polvo") {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 34; i++) {
    const z = rnd(), tam = r(3 + z * 8), x = r(rnd() * W), y = r(rnd() * H);
    hAtm += `
      <div id="mota-${i}" class="mota" style="left:${x}px;top:${y}px;width:${tam}px;height:${tam}px;opacity:${r(0.2 + z * 0.45)};box-shadow:0 0 ${r(tam * 1.5)}px ${r(tam * 0.6)}px rgba(255,226,170,0.45)"></div>`;
    jAtm += `
    tl.to("#mota-${i}", { x: ${r((rnd() - 0.3) * 260 * (0.4 + z))}, y: ${r(-(60 + rnd() * 220) * (0.4 + z))}, duration: ${D}, ease: "none" }, 0);`;
  }
}

const audioHtml =
  `
      <audio id="voz" class="clip" src="assets/voz.m4a" data-start="0" data-duration="${D}" data-volume="1" data-track-index="3"></audio>` +
  (musica
    ? `
      <audio id="musica" class="clip" src="assets/musica.m4a" data-start="0" data-duration="${D}" data-volume="${plan.volumen_musica ?? 0.12}" data-fade-out="1.5" data-track-index="4"></audio>`
    : "");

const resalte = plan.color_resalte || "#FFD60A";
const escena =(cid, estilo, cuerpo, js) => `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; }
${estilo}
  </style>
  <div id="root" data-composition-id="${cid}" data-width="${W}" data-height="${H}">${cuerpo}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });${js}
    window.__timelines["${cid}"] = tl;
  </script>
</template>
`;
mkdirSync(join(vid, "compositions"), { recursive: true });
writeFileSync(join(vid, "compositions", "escenas.html"), escena("escenas", `
    .escena { position: absolute; inset: 0; overflow: hidden; background: #000; }
    .foto { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 50%; }`, hEsc, jEsc));
writeFileSync(join(vid, "compositions", "subtitulos.html"), escena("subtitulos", `
    .sub { position: absolute; left: 70px; right: 70px; top: 1180px; text-align: center; }
    .sub p { font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 84px; line-height: 1.12; color: #fff;
      text-transform: uppercase; letter-spacing: -0.01em; -webkit-text-stroke: 3px #000; paint-order: stroke fill;
      text-shadow: 0 6px 18px rgba(0,0,0,0.7); }
    .sub span { display: inline-block; }
    .rotulo { position: absolute; left: 80px; right: 80px; top: 420px; text-align: center; }
    .rotulo span { display: inline-block; font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 150px; line-height: 1;
      color: #fff; text-transform: uppercase; -webkit-text-stroke: 4px #000; paint-order: stroke fill;
      text-shadow: 0 8px 30px rgba(0,0,0,0.8); }`, hSub, jSub));

if (hAtm)
  writeFileSync(join(vid, "compositions", "atmosfera.html"), escena("atmosfera", `
    .mota { position: absolute; border-radius: 50%; background: rgba(255,240,205,0.9); pointer-events: none; }`, hAtm, jAtm));

const index = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root { --resalte: ${resalte}; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; }
      #fondo { position: absolute; inset: 0; background: #000; }
      #vineta { position: absolute; inset: 0; pointer-events: none;
        background: radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%),
                    linear-gradient(to bottom, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 100%); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="${W}" data-height="${H}">
      <div id="fondo"></div>
      <div id="escenas" data-composition-id="escenas" data-composition-src="compositions/escenas.html" data-start="0" data-duration="${D}" data-track-index="0" data-width="${W}" data-height="${H}" style="z-index:1"></div>
      <div id="vineta" class="clip" data-start="0" data-duration="${D}" data-track-index="1" data-layout-ignore style="z-index:2"></div>${hAtm ? `
      <div id="atmosfera" data-composition-id="atmosfera" data-composition-src="compositions/atmosfera.html" data-start="0" data-duration="${D}" data-track-index="5" data-width="${W}" data-height="${H}" style="z-index:2"></div>` : ""}
      <div id="subtitulos" data-composition-id="subtitulos" data-composition-src="compositions/subtitulos.html" data-track-kind="captions" data-start="0" data-duration="${D}" data-track-index="2" data-width="${W}" data-height="${H}" style="z-index:3"></div>${audioHtml}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
writeFileSync(join(vid, "index.html"), index);
console.log(`✓ Proyecto montado: ${escenas.length} escenas, ${subs.length} subtítulos, ${D} s${musica ? ", con música" : ""}`);
console.log(`  ${vid}`);
