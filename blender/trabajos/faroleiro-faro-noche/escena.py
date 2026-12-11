"""O faroleiro — toma de apertura: el faro de noche con el haz girando sobre el mar.

Faro blanco de piedra sobre rocas negras (costa atlántica), casita del farero con la
ventana encendida, mar movido, cielo frío azul-gris y luz dorada del faro.
Sin personas. 4 s a 24 fps (96 cuadros), vertical 1080x1920. El haz da una vuelta
completa, así que el clip queda en bucle. La cámara se acerca despacio desde el mar.

Salida en <carpeta>:
  cuadros/c_0001.png ...   cada cuadro
  faro-noche.mp4           el video (si hay ffmpeg)
  portada.png              un cuadro de muestra
Final: 64 muestras + filtro antigrano de ffmpeg (~25 min en una T4).
Modo `borrador`: mitad de resolución, pocas muestras y un cuadro de cada dos.
"""
import math
import os
import shutil
import subprocess
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
from comun import configurar_gpu, es_borrador, leer_salida  # noqa: E402

salida = leer_salida()
borrador = es_borrador()
scene = bpy.context.scene
FPS, CUADROS = 24, 96
ALTO_LAMPARA = 15.6

# Escena vacía (sin read_factory_settings, para no perder la configuración de GPU).
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
# Animaciones lineales (giro constante del haz, avance parejo de la cámara y del mar).
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"


# ---------- materiales ----------
def entrada(nodo, *nombres):
    """Busca un input por nombre (cambian entre versiones de Blender)."""
    for n in nombres:
        if n in nodo.inputs:
            return nodo.inputs[n]
    raise KeyError(nombres)


def material(nombre, color, rugosidad=0.5, metal=0.0, transmision=0.0, emision=None, fuerza=0.0):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rugosidad
    b.inputs["Metallic"].default_value = metal
    if transmision:
        entrada(b, "Transmission Weight", "Transmission").default_value = transmision
    if emision:
        entrada(b, "Emission Color", "Emission").default_value = (*emision, 1)
        entrada(b, "Emission Strength").default_value = fuerza
    return mat


def con_relieve(mat, escala, fuerza):
    """Agrega relieve de ruido (piedra, roca)."""
    nt = mat.node_tree
    ruido = nt.nodes.new("ShaderNodeTexNoise")
    ruido.inputs["Scale"].default_value = escala
    ruido.inputs["Detail"].default_value = 8
    relieve = nt.nodes.new("ShaderNodeBump")
    relieve.inputs["Strength"].default_value = fuerza
    nt.links.new(ruido.outputs["Fac"], relieve.inputs["Height"])
    nt.links.new(relieve.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    return mat


def asignar(obj, mat):
    obj.data.materials.append(mat)
    return obj


def activo():
    return bpy.context.object


piedra = con_relieve(material("Piedra blanca", (0.72, 0.71, 0.66), 0.8), 6, 0.25)
roca = con_relieve(material("Roca negra", (0.025, 0.025, 0.028), 0.55), 3, 0.6)
hierro = material("Hierro oscuro", (0.03, 0.035, 0.04), 0.4, metal=1.0)
techo_rojo = material("Techo", (0.25, 0.03, 0.02), 0.5)
vidrio = material("Vidrio", (0.9, 0.95, 1.0), 0.05, transmision=1.0)
ventana = material("Ventana encendida", (1, 0.7, 0.35), 0.5, emision=(1.0, 0.62, 0.28), fuerza=6)
lampara = material("Lámpara", (1, 0.8, 0.5), 0.5, emision=(1.0, 0.78, 0.45), fuerza=80)

# ---------- mar ----------
bpy.ops.mesh.primitive_grid_add(x_subdivisions=400, y_subdivisions=400, size=400)
mar = activo()
mar.name = "Mar"


def oleaje(nombre, tipo, tamano, fuerza, desde, hasta):
    tex = bpy.data.textures.new(nombre, tipo)
    tex.noise_scale = tamano
    if hasattr(tex, "noise_depth"):
        tex.noise_depth = 2
    guia = bpy.data.objects.new(nombre + " guía", None)
    scene.collection.objects.link(guia)
    guia.location = desde
    guia.keyframe_insert("location", frame=1)
    guia.location = hasta
    guia.keyframe_insert("location", frame=CUADROS + 1)
    mod = mar.modifiers.new(nombre, "DISPLACE")
    mod.texture = tex
    mod.texture_coords = "OBJECT"
    mod.texture_coords_object = guia
    mod.strength = fuerza
    mod.mid_level = 0.5


oleaje("Mar de fondo", "CLOUDS", 9.0, 2.4, (0, 0, 0), (6, 3, 0))
oleaje("Picado", "CLOUDS", 1.6, 0.5, (0, 0, 0), (-3, 4, 0))
bpy.ops.object.shade_smooth()

agua = material("Agua", (0.006, 0.014, 0.022), 0.08)
nt = agua.node_tree
ruido = nt.nodes.new("ShaderNodeTexNoise")
ruido.noise_dimensions = "4D"
ruido.inputs["Scale"].default_value = 3.0
ruido.inputs["Detail"].default_value = 6
ruido.inputs["W"].default_value = 0.0
ruido.inputs["W"].keyframe_insert("default_value", frame=1)
ruido.inputs["W"].default_value = 2.0
ruido.inputs["W"].keyframe_insert("default_value", frame=CUADROS + 1)
relieve = nt.nodes.new("ShaderNodeBump")
relieve.inputs["Strength"].default_value = 0.35
nt.links.new(ruido.outputs["Fac"], relieve.inputs["Height"])
nt.links.new(relieve.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
asignar(mar, agua)

# ---------- rocas ----------
rocas_tex = bpy.data.textures.new("Roca", "VORONOI")
rocas_tex.noise_scale = 1.2


def piedra_suelta(pos, escala, giro=0.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1, location=pos)
    r = activo()
    r.scale = escala
    r.rotation_euler = (0.2 * giro, 0.1, giro)
    mod = r.modifiers.new("Forma", "DISPLACE")
    mod.texture = rocas_tex
    mod.strength = 0.6
    bpy.ops.object.shade_smooth()
    asignar(r, roca)


# isla bajo el faro y piedras alrededor
piedra_suelta((0, 0, -1.2), (9, 8, 3.2))
piedra_suelta((-5.5, -4.5, -0.6), (4, 3.5, 2.2), 0.7)
piedra_suelta((5, -5, -0.8), (3.5, 3, 2), 1.4)
piedra_suelta((-9.5, -1, -0.9), (3, 2.6, 1.6), 2.1)
piedra_suelta((8.5, 3, -0.7), (3.2, 2.8, 1.8), 2.8)
piedra_suelta((-17, -6, -0.9), (1.8, 1.5, 1.1), 1.1)

# ---------- faro ----------
BASE_Z = 1.4
bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=2.3, radius2=1.55, depth=12.5,
                                location=(0, 0, BASE_Z + 6.25))
bpy.ops.object.shade_smooth()
asignar(activo(), piedra)
TOPE = BASE_Z + 12.5

# zócalo
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=2.7, depth=1.0, location=(0, 0, BASE_Z + 0.3))
asignar(activo(), piedra)

# ventanitas de la torre (unas encendidas)
for i, (ang, z, luz) in enumerate([(-100, 4.5, False), (-80, 8.2, True), (-95, 11.0, False)]):
    a = math.radians(ang)
    radio = 2.3 - (z - BASE_Z) / 12.5 * 0.75
    bpy.ops.mesh.primitive_cube_add(size=1, location=(radio * math.cos(a), radio * math.sin(a), z))
    v = activo()
    v.scale = (0.15, 0.35, 0.6)
    v.rotation_euler = (0, 0, a)
    asignar(v, ventana if luz else hierro)

# balcón y baranda
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=2.15, depth=0.3, location=(0, 0, TOPE + 0.15))
asignar(activo(), hierro)
bpy.ops.mesh.primitive_torus_add(major_radius=2.05, minor_radius=0.04, location=(0, 0, TOPE + 1.1))
asignar(activo(), hierro)
for i in range(24):
    a = 2 * math.pi * i / 24
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.035, depth=0.8,
                                        location=(2.05 * math.cos(a), 2.05 * math.sin(a), TOPE + 0.7))
    asignar(activo(), hierro)

# sala de la lámpara: vidrio, parantes, lámpara
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.25, depth=2.2, location=(0, 0, TOPE + 1.4))
cuarto = activo()
asignar(cuarto, vidrio)
cuarto.visible_shadow = False
for i in range(8):
    a = 2 * math.pi * i / 8
    bpy.ops.mesh.primitive_cube_add(size=1, location=(1.25 * math.cos(a), 1.25 * math.sin(a), TOPE + 1.4))
    p = activo()
    p.scale = (0.07, 0.07, 2.2)
    asignar(p, hierro)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, location=(0, 0, ALTO_LAMPARA))
asignar(activo(), lampara)

# techo cónico y remate
bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=1.5, radius2=0.1, depth=1.3, location=(0, 0, TOPE + 3.15))
bpy.ops.object.shade_smooth()
asignar(activo(), techo_rojo)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.18, location=(0, 0, TOPE + 3.9))
asignar(activo(), hierro)

# casita del farero con la ventana encendida
bpy.ops.mesh.primitive_cube_add(size=1, location=(-3.6, 1.8, BASE_Z + 1.1))
casa = activo()
casa.scale = (3.2, 2.6, 2.2)
casa.rotation_euler = (0, 0, math.radians(15))
asignar(casa, piedra)
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=2.35, radius2=0, depth=1.3,
                                location=(-3.6, 1.8, BASE_Z + 2.85))
techo = activo()
techo.scale = (1.0, 0.8, 1.0)
techo.rotation_euler = (0, 0, math.radians(60))
asignar(techo, techo_rojo)
a = math.radians(15)
bpy.ops.mesh.primitive_cube_add(size=1, location=(-3.6 + 1.31 * math.sin(a) * 0, 1.8 - 1.31, BASE_Z + 1.2))
v = activo()
v.scale = (0.7, 0.05, 0.6)
v.rotation_euler = (0, 0, a)
asignar(v, ventana)
bpy.ops.object.light_add(type="POINT", location=(-3.5, 0.2, BASE_Z + 1.2))
activo().data.energy = 40
activo().data.color = (1.0, 0.62, 0.3)

# ---------- haz giratorio ----------
eje = bpy.data.objects.new("Eje del haz", None)
scene.collection.objects.link(eje)
eje.location = (0, 0, ALTO_LAMPARA)
eje.rotation_euler = (0, 0, math.radians(-60))
eje.keyframe_insert("rotation_euler", frame=1)
eje.rotation_euler = (0, 0, math.radians(-60 + 360))
eje.keyframe_insert("rotation_euler", frame=CUADROS + 1)

haz_mat = bpy.data.materials.new("Haz")
haz_mat.use_nodes = True
nt = haz_mat.node_tree
nt.nodes.clear()
sal = nt.nodes.new("ShaderNodeOutputMaterial")
suma = nt.nodes.new("ShaderNodeAddShader")
transp = nt.nodes.new("ShaderNodeBsdfTransparent")
emi = nt.nodes.new("ShaderNodeEmission")
emi.inputs["Color"].default_value = (1.0, 0.76, 0.38, 1)
coord = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
nt.links.new(coord.outputs["Object"], sep.inputs["Vector"])
# a lo largo del haz (z local: 0 en la lámpara, -46 en la punta lejana): fuerte cerca, se apaga lejos
cerca = nt.nodes.new("ShaderNodeMath")
cerca.operation = "MULTIPLY_ADD"
cerca.use_clamp = True
cerca.inputs[1].default_value = 1 / 46
cerca.inputs[2].default_value = 1.0
nt.links.new(sep.outputs["Z"], cerca.inputs[0])
largo = nt.nodes.new("ShaderNodeMath")
largo.operation = "POWER"
largo.inputs[1].default_value = 5.0
nt.links.new(cerca.outputs[0], largo.inputs[0])
# bordes suaves: menos brillo donde la superficie queda de canto
canto = nt.nodes.new("ShaderNodeLayerWeight")
canto.inputs["Blend"].default_value = 0.75
borde = nt.nodes.new("ShaderNodeMath")
borde.operation = "SUBTRACT"
borde.inputs[0].default_value = 1.0
nt.links.new(canto.outputs["Facing"], borde.inputs[1])
mult = nt.nodes.new("ShaderNodeMath")
mult.operation = "MULTIPLY"
nt.links.new(largo.outputs[0], mult.inputs[0])
nt.links.new(borde.outputs[0], mult.inputs[1])
fuerza = nt.nodes.new("ShaderNodeMath")
fuerza.operation = "MULTIPLY"
fuerza.inputs[1].default_value = 0.35
nt.links.new(mult.outputs[0], fuerza.inputs[0])
nt.links.new(fuerza.outputs[0], emi.inputs["Strength"])
nt.links.new(transp.outputs[0], suma.inputs[0])
nt.links.new(emi.outputs[0], suma.inputs[1])
nt.links.new(suma.outputs[0], sal.inputs["Surface"])
if hasattr(haz_mat, "blend_method"):
    haz_mat.blend_method = "BLEND"

for lado in (0, 180):  # dos haces opuestos, como un faro real
    # cono con la punta en el origen y la boca hacia -Z; después lo acuesto hacia +X
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=5.0, radius2=0.35, depth=46,
                                    end_fill_type="NOTHING", location=(0, 0, -23))
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    haz = activo()
    haz.name = f"Haz {lado}"
    haz.parent = eje
    haz.location = (0, 0, 0)
    haz.rotation_euler = (0, math.radians(-88.5), math.radians(lado))  # 1,5° hacia abajo
    asignar(haz, haz_mat)
    for prop in ("visible_shadow", "visible_diffuse", "visible_volume_scatter", "visible_transmission"):
        setattr(haz, prop, False)

    bpy.ops.object.light_add(type="SPOT", location=(0, 0, 0))
    foco = activo()
    foco.data.energy = 250000
    foco.data.spot_size = math.radians(12)
    foco.data.spot_blend = 0.6
    foco.data.color = (1.0, 0.8, 0.5)
    foco.data.shadow_soft_size = 0.3
    foco.parent = eje
    foco.rotation_euler = (0, math.radians(-88.5), math.radians(lado))

# ---------- cielo y luna ----------
if scene.world is None:
    scene.world = bpy.data.worlds.new("Mundo")
mundo = scene.world
mundo.use_nodes = True
nt = mundo.node_tree
fondo = nt.nodes["Background"]
grad = nt.nodes.new("ShaderNodeTexGradient")
coord = nt.nodes.new("ShaderNodeTexCoord")
mapeo = nt.nodes.new("ShaderNodeMapping")
mapeo.inputs["Rotation"].default_value = (0, math.radians(90), 0)
rampa = nt.nodes.new("ShaderNodeValToRGB")
rampa.color_ramp.elements[0].position = 0.0
rampa.color_ramp.elements[0].color = (0.016, 0.024, 0.038, 1)  # horizonte gris azulado
rampa.color_ramp.elements[1].position = 0.45
rampa.color_ramp.elements[1].color = (0.002, 0.003, 0.007, 1)  # cielo alto casi negro
nt.links.new(coord.outputs["Generated"], mapeo.inputs["Vector"])
nt.links.new(mapeo.outputs["Vector"], grad.inputs["Vector"])
nt.links.new(grad.outputs["Fac"], rampa.inputs["Fac"])
nt.links.new(rampa.outputs["Color"], fondo.inputs["Color"])
fondo.inputs["Strength"].default_value = 1.0

bpy.ops.object.light_add(type="SUN", location=(0, 0, 30))
luna = activo()
luna.data.energy = 0.25
luna.data.color = (0.6, 0.72, 1.0)
luna.data.angle = math.radians(1)
luna.rotation_euler = (math.radians(75), 0, math.radians(160))  # de atrás: brillo frío en el agua

# ---------- cámara ----------
mira = bpy.data.objects.new("Mira", None)
scene.collection.objects.link(mira)
mira.location = (0, 0, 9.5)
bpy.ops.object.camera_add(location=(-13, -29, 3.4))
camara = activo()
camara.data.lens = 32
camara.keyframe_insert("location", frame=1)
camara.location = (-11, -24.5, 3.8)
camara.keyframe_insert("location", frame=CUADROS)
seg = camara.constraints.new("TRACK_TO")
seg.target = mira
seg.track_axis = "TRACK_NEGATIVE_Z"
seg.up_axis = "UP_Y"
scene.camera = camara

# ---------- render ----------
configurar_gpu(scene)
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = CUADROS
scene.frame_step = 2 if borrador else 1
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = 50 if borrador else 100
scene.cycles.samples = 24 if borrador else 64
scene.cycles.use_denoising = False  # el Blender de apt no trae OpenImageDenoise
scene.cycles.max_bounces = 4
scene.cycles.sample_clamp_indirect = 3.0
scene.cycles.blur_glossy = 1.0
scene.render.image_settings.file_format = "PNG"
cuadros = os.path.join(salida, "cuadros")
shutil.rmtree(cuadros, ignore_errors=True)
os.makedirs(cuadros)
scene.render.filepath = os.path.join(cuadros, "c_####")
scene.render.use_file_extension = True

if "--solo-cuadro" in sys.argv:  # prueba local: un cuadro suelto
    n = int(sys.argv[sys.argv.index("--solo-cuadro") + 1])
    scene.frame_set(n)
    scene.render.filepath = os.path.join(salida, f"cuadro_{n:03d}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDER TERMINADO:", scene.render.filepath)
    raise SystemExit

bpy.ops.render.render(animation=True)

# portada y video
hechos = sorted(f for f in os.listdir(cuadros) if f.endswith(".png"))
if hechos:
    shutil.copy(os.path.join(cuadros, hechos[len(hechos) // 3]), os.path.join(salida, "portada.png"))
if hechos and shutil.which("ffmpeg"):
    video = os.path.join(salida, "faro-noche.mp4")
    fps = FPS // scene.frame_step
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps),
                    "-pattern_type", "glob", "-i", os.path.join(cuadros, "c_*.png"),
                    "-vf", "hqdn3d=4:3:6:4.5",  # quita el grano (el Blender de apt no trae denoiser)
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-r", str(fps), video],
                   check=True)
    print("VIDEO:", video)
print("RENDER TERMINADO:", salida)
