// Descarga el modelo Kokoro y las voces a MODEL_CACHE_DIR (o ./.models).
import { prefetchAll, synthesize } from "../src/lib/tts/engine.ts";
await prefetchAll();
const pcm = await synthesize("Olá.", "pf_dora", 1);
console.log(`Modelo listo (${pcm.length} muestras de prueba).`);
