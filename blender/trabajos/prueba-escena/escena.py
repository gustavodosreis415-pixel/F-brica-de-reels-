"""Trabajo de prueba: una escena sencilla armada desde cero.

Suzanne (la mona de Blender) naranja sobre un piso oscuro, una esfera azul al lado,
luz principal + luz de contorno. Imagen vertical 540x960 (mitad de 1080x1920).
Salida: <carpeta>/render.png
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
from comun import configurar_gpu, leer_salida  # noqa: E402

salida = leer_salida()
scene = bpy.context.scene

# Escena vacía (sin read_factory_settings, para no perder la configuración de GPU).
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)


def material(nombre, color, rugosidad=0.4, metal=0.0):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rugosidad
    bsdf.inputs["Metallic"].default_value = metal
    return mat


# Piso
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
bpy.context.object.data.materials.append(material("Piso", (0.05, 0.05, 0.06), 0.6))

# Suzanne suavizada
bpy.ops.mesh.primitive_monkey_add(size=1.6, location=(-0.35, 0, 0.85), rotation=(math.radians(-15), 0, math.radians(20)))
mona = bpy.context.object
mona.modifiers.new("Suave", "SUBSURF").levels = 2
bpy.ops.object.shade_smooth()
mona.data.materials.append(material("Naranja", (0.9, 0.35, 0.05), 0.3))

# Esfera azul metálica
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, location=(0.55, 0.9, 0.45), segments=64, ring_count=32)
bpy.ops.object.shade_smooth()
bpy.context.object.data.materials.append(material("Azul", (0.1, 0.3, 0.9), 0.15, 1.0))

# Luces
bpy.ops.object.light_add(type="AREA", location=(-3, -3, 4))
clave = bpy.context.object
clave.data.energy = 350
clave.data.size = 3
clave.rotation_euler = (math.radians(50), 0, math.radians(-45))

bpy.ops.object.light_add(type="AREA", location=(2.5, 3, 2.5))
contorno = bpy.context.object
contorno.data.energy = 500
contorno.data.size = 2
contorno.data.color = (0.5, 0.7, 1.0)
contorno.rotation_euler = (math.radians(-60), 0, math.radians(140))

# Cámara mirando a la mona
bpy.ops.object.camera_add(location=(0.6, -6.0, 2.2))
camara = bpy.context.object
camara.data.lens = 50
mira = camara.constraints.new("TRACK_TO")
mira.target = mona
mira.track_axis = "TRACK_NEGATIVE_Z"
mira.up_axis = "UP_Y"
scene.camera = camara

# Fondo
if scene.world is None:
    scene.world = bpy.data.worlds.new("Mundo")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.02, 0.03, 1)

# Render
configurar_gpu(scene)
scene.cycles.samples = 64
scene.cycles.use_denoising = False  # el Blender de apt no trae OpenImageDenoise
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(salida, "render.png")
scene.render.use_file_extension = False

bpy.ops.render.render(write_still=True)
print("RENDER TERMINADO:", scene.render.filepath)
