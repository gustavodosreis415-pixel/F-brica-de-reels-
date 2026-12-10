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
