// Crea la carpeta de un episodio de SUBSTITUÍDOS: npm run substituidos:episodio -- 2 [ruta/al/audio]
import fs from "node:fs";
import path from "node:path";

const [num, audio] = process.argv.slice(2);
if (!num || !/^\d+$/.test(num)) {
  console.error("Uso: npm run substituidos:episodio -- <número> [audio]");
  process.exit(1);
}
const nn = num.padStart(2, "0");
const base = path.join("substituidos", "episodios", `episodio_${nn}`);
const carpetas = ["audio", "transcricoes", "storyboards", "animatics", "cenas_blender",
  "renders_teste", "renders_finais", "videos", "relatorios_qualidade"];
for (const c of carpetas) fs.mkdirSync(path.join(base, c), { recursive: true });
if (audio) {
  if (!fs.existsSync(audio)) { console.error(`No existe el audio: ${audio}`); process.exit(1); }
  const destino = path.join(base, "audio", "original" + path.extname(audio).toLowerCase());
  if (fs.existsSync(destino)) { console.error(`Ya hay un audio original: ${destino} (no lo piso)`); process.exit(1); }
  fs.copyFileSync(audio, destino);
  console.log(`Audio copiado a ${destino}`);
}
console.log(`Episodio listo: ${base}/`);
