"""Utilidades comunes para los trabajos de Blender (Blender 4.0 de apt en Colab).

Uso dentro de un trabajo:
    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    from comun import leer_salida, configurar_gpu
"""
import os
import sys

import bpy


def _args():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def leer_salida(por_defecto="/content/resultados"):
    """Carpeta de salida: el primer argumento después de `--`."""
    args = _args()
    salida = args[0] if args else por_defecto
    os.makedirs(salida, exist_ok=True)
    return salida


def es_borrador():
    """True si después de la carpeta viene la palabra `borrador` (render rápido de prueba)."""
    return "borrador" in _args()[1:]


def configurar_gpu(scene):
    """Cycles en GPU (OptiX o CUDA). Si no hay GPU, sigue en CPU y lo avisa."""
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for tipo in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = tipo
        except TypeError:
            continue  # este Blender no trae ese tipo
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == tipo]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == tipo
            scene.cycles.device = "GPU"
            print(f"[GPU] {tipo}: {', '.join(d.name for d in gpus)}")
            return tipo
    prefs.compute_device_type = "NONE"
    scene.cycles.device = "CPU"
    print("[GPU] No hay GPU disponible: renderizo en CPU (más lento).")
    return "CPU"
