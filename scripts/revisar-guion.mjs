// Revisa un guion con marcas (formato «un país por vez») y comprueba su estructura de retención.
// Uso:
//   npm run revisar-guion -- <slug|archivo.md> [--corto] [--limpio]
//   <slug>      lee reels/<slug>/entrada/guion-marcado.md
//   --corto     reglas de reel 60-90 s (si no, video largo)
//   --limpio    escribe el texto sin marcas ni fuentes (guion.txt al lado del archivo) para la voz
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { RAIZ, salir } from "./lib.mjs";

const args = process.argv.slice(2);
const corto = args.includes("--corto");
const limpio = args.includes("--limpio");
const objetivo = args.find((a) => !a.startsWith("--"));
if (!objetivo) salir("Uso: npm run revisar-guion -- <slug|archivo.md> [--corto] [--limpio]");

let archivo = objetivo;
if (!existsSync(archivo)) archivo = join(RAIZ, "reels", objetivo, "entrada", "guion-marcado.md");
if (!existsSync(archivo)) salir(`No encuentro ${objetivo} ni ${archivo}`);

const crudo = readFileSync(archivo, "utf8");
const [cuerpo] = crudo.split(/^---FUENTES---\s*$/m);
const tieneFuentes = /^---FUENTES---\s*$/m.test(crudo);

// ---------- Parseo: marcas en su línea + texto con posición en palabras ----------
// El argumento (número o nombre de bucle) va en minúsculas o cifras: así «OTRO LADO» queda entero.
const RE_MARCA = /^\s*\[([A-ZÁÉÍÓÚ_ ]+?)(?:\s+([\da-záéíóúñ][\wáéíóúñ-]*))?\]\s*$/;
const marcas = []; // { tipo, arg, pos (palabras antes) }
const textoLineas = [];
let palabras = 0;
for (const linea of cuerpo.split("\n")) {
  const m = linea.match(RE_MARCA);
  if (m) {
    const tipo = m[1].trim().replace(/\s+/g, "_").normalize("NFD").replace(/[̀-ͯ]/g, "");
    marcas.push({ tipo, arg: m[2] ?? null, pos: palabras });
    continue;
  }
  if (/^\s*\(.*\)\s*$/.test(linea)) continue; // notas entre paréntesis = indicaciones, no voz
  textoLineas.push(linea);
  palabras += contar(linea);
}
const texto = textoLineas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
const total = palabras || 1;

function tokens(s) {
  return (s.match(/\S+/g) || []).filter((t) => /[\p{L}\p{N}]/u.test(t));
}
function contar(s) {
  return tokens(s).length;
}
// Palabra o frase entera, con acentos (\b de JS no entiende «á», «ó»…)
function re(w, flags = "i") {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?![\\p{L}\\p{N}])`, flags + "u");
}
const pct = (pos) => Math.round((pos / total) * 100);
const de = (tipo) => marcas.filter((m) => m.tipo === tipo);

const errores = [];
const avisos = [];
const ok = [];
const E = (s) => errores.push(s);
const A = (s) => avisos.push(s);
const O = (s) => ok.push(s);

// ---------- Duración ----------
const ppm = 155; // palabras por minuto de narración en español
const min = total / ppm;
const rango = corto ? [150, 260] : [2500, 4800];
if (total < rango[0] || total > rango[1])
  A(`Largo: ${total} palabras (~${fmtMin(min)}). Lo esperado para ${corto ? "reel" : "video largo"}: ${rango[0]}–${rango[1]}.`);
else O(`Largo: ${total} palabras (~${fmtMin(min)}).`);

function fmtMin(m) {
  const s = Math.round(m * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min`;
}

// ---------- Gancho ----------
if (!marcas.length || marcas[0].tipo !== "GANCHO" || marcas[0].pos > 0) E("El guion tiene que abrir con [GANCHO], sin nada antes.");
const marca = de("MARCA")[0];
const finGancho = corto ? Math.min(45, total) : marca ? marca.pos : Math.min(250, total);
if (!corto) {
  if (!marca) E("Falta [MARCA] (nombre del canal + lema).");
  else if (marca.pos < 80) E(`[MARCA] está en la palabra ${marca.pos}: va después del gancho, no antes.`);
  else if (marca.pos > 330) A(`[MARCA] llega en la palabra ${marca.pos} (~${fmtMin(marca.pos / ppm)}): el gancho se está alargando.`);
  else O(`Marca en la palabra ${marca.pos}, después del gancho.`);
}
const textoGancho = palabrasHasta(finGancho);
const cifrasGancho = (textoGancho.match(/\d[\d.,]*/g) || []).length;
const minCifras = corto ? 1 : 3;
if (cifrasGancho < minCifras) E(`El gancho tiene ${cifrasGancho} cifra(s); hacen falta al menos ${minCifras} (antigüedad, población, precio…).`);
else O(`Gancho con ${cifrasGancho} cifras.`);
if (!re("pero|aunque|sin embargo").test(textoGancho)) A("El gancho no tiene un «pero»: falta el contraste (lindo/duro, barato/conflicto).");
if (!corto && !/\?/.test(textoGancho)) E("El gancho no plantea una pregunta central con «?».");
if (!re("mirá|mira|fijate|fíjate|mirá bien").test(palabrasHasta(25))) A("Las primeras palabras no mandan a mirar («Mirá…», «Fijate…»).");

// ---------- Enigmas ----------
const enigmas = de("ENIGMA");
const respuestas = de("RESPUESTA");
const minEnigmas = corto ? 1 : 3;
if (enigmas.length < minEnigmas) E(`Hay ${enigmas.length} [ENIGMA]; hacen falta ${minEnigmas}.`);
for (const en of enigmas) {
  if (!en.arg) { E("Cada [ENIGMA] lleva número: [ENIGMA 1]."); continue; }
  if (!corto && marca && en.pos > marca.pos) A(`[ENIGMA ${en.arg}] se plantea después de [MARCA]; conviene que esté en el gancho.`);
  const r = respuestas.find((x) => x.arg === en.arg);
  if (!r) E(`[ENIGMA ${en.arg}] no tiene [RESPUESTA ${en.arg}].`);
  else if (r.pos <= en.pos) E(`[RESPUESTA ${en.arg}] está antes que su enigma.`);
}
if (!corto && enigmas.length >= 2) {
  const medio = respuestas.some((r) => pct(r.pos) >= 45 && pct(r.pos) <= 85);
  const final = respuestas.some((r) => pct(r.pos) >= 85);
  if (!medio) A("Ningún enigma se responde entre el 45 % y el 85 %: uno tiene que cerrarse a mitad para premiar.");
  if (!final) E("Ningún enigma se responde en el último 15 %: el final se queda sin premio.");
  if (medio && final) O("Respuestas de enigmas repartidas (mitad y final).");
}
for (const p of de("PISTA")) {
  if (!enigmas.some((e) => e.arg === p.arg)) A(`[PISTA ${p.arg}] no corresponde a ningún enigma.`);
}

// ---------- Bucles largos ----------
for (const b of de("BUCLE")) {
  const c = de("CIERRA").find((x) => x.arg === b.arg);
  if (!c) E(`[BUCLE ${b.arg}] nunca se cierra con [CIERRA ${b.arg}].`);
  else if (!corto && pct(c.pos) - pct(b.pos) < 40) A(`[BUCLE ${b.arg}] se cierra muy rápido (${pct(c.pos) - pct(b.pos)} % del video). Lo fuerte es dejarlo abierto mucho.`);
  else O(`Bucle «${b.arg}» abierto en ${pct(b.pos)} % y cerrado en ${pct(c.pos)} %.`);
}
if (!corto && !de("BUCLE").length) A("No hay [BUCLE]: falta una amenaza/pregunta sin nombre que se resuelva cerca del final.");

// ---------- Paradas ----------
const paradas = de("PARADA");
if (!corto) {
  if (paradas.length < 6) E(`Hay ${paradas.length} paradas; un video largo necesita 6 o más (el original tiene 13).`);
  const nums = paradas.map((p) => Number(p.arg));
  nums.forEach((n, i) => { if (n !== i + 1) E(`Paradas mal numeradas: la ${i + 1}.ª está marcada como ${p(n)}.`); });
  if (paradas.length >= 6 && nums.every((n, i) => n === i + 1)) O(`${paradas.length} paradas numeradas sin saltos.`);
}
function p(n) { return Number.isNaN(n) ? "sin número" : n; }

// ---------- Bloques fijos por densidad ----------
const porMil = (n) => (n / total) * 1000;
const mitos = de("MITO").length;
if (corto) {
  if (!mitos && !de("OTRO_LADO").length) A("El reel no tiene ni [MITO] ni [OTRO LADO]: le falta el giro.");
} else {
  if (porMil(mitos) < 1.2) E(`${mitos} [MITO] para ${total} palabras: poné uno cada ~800 palabras.`); else O(`${mitos} mitos.`);
  const otros = de("OTRO_LADO").length;
  if (otros < 3) E(`${otros} [OTRO LADO]; hacen falta 3 o más para que no sea folleto turístico.`); else O(`${otros} bloques «el otro lado».`);
  if (!de("CONEXION").length) E("Falta [CONEXION] con el país del público.");
  const ctas = de("CTA");
  if (ctas.length < 3) A(`${ctas.length} [CTA]; el formato usa 3 (temprano, a 2/3 y al final).`);
  if (ctas.length && pct(ctas[0].pos) > 20) A(`El primer [CTA] llega al ${pct(ctas[0].pos)} %: va justo después de la ubicación.`);
  // Pregunta al público: hueco máximo
  const preguntas = de("PREGUNTA").map((m) => m.pos);
  const hitos = [0, ...preguntas, ...ctas.map((c) => c.pos), total].sort((a, b) => a - b);
  let hueco = 0;
  for (let i = 1; i < hitos.length; i++) hueco = Math.max(hueco, hitos[i] - hitos[i - 1]);
  if (hueco > 1000) A(`Pasan ${hueco} palabras (~${fmtMin(hueco / ppm)}) sin hablarle al público ([PREGUNTA] o [CTA]).`);
  else O("Se le habla al público al menos cada ~6 min.");
}
// Puente después de cada CTA (salvo el último)
for (const c of de("CTA")) {
  if (pct(c.pos) > 90) continue;
  const sig = palabrasDesde(c.pos, 70);
  if (!re("porque|ahora|preparate|prepárate|lo que viene|ya viene|empieza").test(sig))
    A(`El [CTA] del ${pct(c.pos)} % no tiene puente: después de pedir, adelantá lo que viene («…porque ahora…»).`);
}

// ---------- Cierre ----------
const callbacks = de("CALLBACK");
if (!callbacks.some((c) => pct(c.pos) >= (corto ? 70 : 88))) E("Falta [CALLBACK] al final que vuelva a la primera imagen (bucle).");
else O("Hay callback al final.");
if (!corto && !de("CIERRE").length) A("Falta [CIERRE].");

// ---------- Frases y datos ----------
const frases = texto.split(/(?<=[.!?…])\s+/).map((f) => f.trim()).filter((f) => contar(f) > 0);
const largos = frases.map(contar);
const media = largos.reduce((a, b) => a + b, 0) / (largos.length || 1);
if (media > 16) A(`Frases de ${media.toFixed(1)} palabras de media: acortá (objetivo ≤ 14).`); else O(`Frases de ${media.toFixed(1)} palabras de media.`);
const muyLargas = frases.filter((f) => contar(f) > 30);
for (const f of muyLargas.slice(0, 5)) A(`Frase de ${contar(f)} palabras: «${recorta(f)}»`);
const cifras = (texto.match(/\d[\d.,]*/g) || []).length;
const cifrasPorCien = (cifras / total) * 100;
const minDens = corto ? 2 : 1.5;
if (cifrasPorCien < minDens) A(`${cifrasPorCien.toFixed(1)} cifras cada 100 palabras: hace falta más dato concreto (≥ ${minDens}).`);
else O(`${cifrasPorCien.toFixed(1)} cifras cada 100 palabras.`);
const conY = frases.filter((f) => /^[«"¿¡]?(Y|E)\s/.test(f)).length;
O(`${Math.round((conY / (frases.length || 1)) * 100)} % de frases empiezan con «Y» (el original ronda un tercio).`);
const traducciones = (texto.match(re("o sea|para que te des una idea|es como si|más que|menos que|lo mismo que", "gi")) || []).length;
if (!corto && traducciones < total / 400) A(`Solo ${traducciones} traducciones de dato («o sea», «para que te des una idea», comparaciones): las cifras quedan sueltas.`);

// ---------- a-mano: estructura de IA ----------
const prohibidas = [
  "en conclusión", "en resumen", "en definitiva", "sin duda", "nos enseña", "la lección", "al final del día",
  "un recordatorio de", "se dio cuenta de que", "sintió", "un viaje inolvidable", "un tapiz", "joya escondida",
  "no es solo", "más que un simple",
];
for (const w of prohibidas) {
  const m = texto.match(re(w));
  if (m) A(`a-mano: «${w}» suena a texto de IA (cerca de «${recorta(contexto(texto, m.index))}»).`);
}
const porConfirmar = (texto.match(/\[POR CONFIRMAR\]/g) || []).length;
if (porConfirmar) A(`Quedan ${porConfirmar} [POR CONFIRMAR]: verificalos antes de grabar.`);
if (!tieneFuentes) A("No hay bloque ---FUENTES--- al final: cada cifra necesita su fuente.");

// ---------- Salida ----------
console.log(`\nRevisión de ${archivo.replace(RAIZ + "/", "")} (${corto ? "reel corto" : "video largo"})\n`);
for (const s of ok) console.log(`  ✓ ${s}`);
for (const s of avisos) console.log(`  ! ${s}`);
for (const s of errores) console.log(`  ✗ ${s}`);
console.log(`\n  Mapa: ${marcas.map((m) => `${m.tipo}${m.arg ? " " + m.arg : ""}@${pct(m.pos)}%`).join("  ")}\n`);

if (limpio) {
  const destino = join(dirname(archivo), "guion.txt");
  const sinCorchetes = texto.replace(/\[POR CONFIRMAR\]/g, "").replace(/[ \t]+\n/g, "\n");
  writeFileSync(destino, sinCorchetes + "\n");
  console.log(`  → Texto limpio para la voz: ${destino.replace(RAIZ + "/", "")}\n`);
}
process.exit(errores.length ? 1 : 0);

// ---------- utilidades ----------
function palabrasHasta(n) {
  return palabrasDesde(0, n);
}
function palabrasDesde(desde, n) {
  const todas = tokens(texto);
  return todas.slice(desde, desde + n).join(" ");
}
function recorta(s) {
  return s.length > 90 ? s.slice(0, 87) + "…" : s;
}
function contexto(s, i) {
  return s.slice(Math.max(0, i - 30), i + 40).replace(/\s+/g, " ");
}
