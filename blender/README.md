# Renders de Blender en Google Colab (GPU gratis)

Cada trabajo es una carpeta `blender/trabajos/<nombre>/` con un `escena.py` que arma la escena
desde cero y renderiza. Recibe la carpeta de salida después de `--`:

```bash
blender -b --python blender/trabajos/<nombre>/escena.py -- /content/resultados/<nombre>
```

`comun.py` tiene `leer_salida()` y `configurar_gpu(scene)` (OptiX o CUDA; si no hay GPU, CPU).
El Blender de apt en Colab (4.0.2) no trae OpenImageDenoise: usar `scene.cycles.use_denoising = False`.

En Colab, la última celda de `Untitled1.ipynb` ("Trabajador") baja la carpeta `blender/` del repo
público (sin token), renderiza el trabajo elegido y lo muestra. Por ahora es manual: sin
vigilancia continua ni subida de resultados.

## Trabajos

- `prueba-escena` — la mona y la esfera (prueba de GPU).
- `faroleiro-faro-noche` — O faroleiro: el faro de noche con el haz girando, 4 s en bucle,
  1080x1920 a 24 fps. Deja `cuadros/`, `portada.png` y `faro-noche.mp4`.
  Final: 64 muestras + filtro antigrano de ffmpeg (~25 min en una T4; el primer cuadro de cada
  sesión tarda ~6 min más porque compila el kernel de CUDA).
  Con `borrador` (casilla BORRADOR en Colab): mitad de resolución, 24 muestras, 12 fps (~2 s por cuadro).
