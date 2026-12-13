"""SUBSTITUÍDOS ep. 1 — sequência S01 (planos P001–P002): Lucas que não pisca.

Uso (Blender 4.x/5.x ou módulo bpy):
  blender -b --python s01_abertura.py -- <saida> [borrador] [--de 0.0] [--ate 14.0] [--mpfb <pasta data do mpfb2>]
Gera PNGs <saida>/q_000001.png ... (quadro 1 = t=0 do episódio).
"""
import math
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(RAIZ, ".claude", "skills", "substituidos", "blender"))

import json

import bpy
from mathutils import Vector

from anim import Plano, camera_dolly, cabeca, digitar, piscar, respirar
from cenarios import escritorio, iluminar_escritorio, outline_cenario
from humano import ESPECS, construir_personagem, outline_personagem
from pose import maos_no_teclado, pose_neutra, sentar
from toon import configurar_render

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAIDA = args[0] if args else "/tmp/s01"
BORRADOR = "borrador" in args
DE = float(args[args.index("--de") + 1]) if "--de" in args else 0.0
ATE = float(args[args.index("--ate") + 1]) if "--ate" in args else 14.0
MPFB = args[args.index("--mpfb") + 1] if "--mpfb" in args else os.environ.get("MPFB_DATA", "mpfb2/src/mpfb/data")
os.makedirs(SAIDA, exist_ok=True)

sb = json.load(open(os.path.join(AQUI, "..", "storyboards", "storyboard.json")))
P = {p["id"]: p for p in sb["planos"]}
p1, p2 = P["P001"], P["P002"]
EP = Plano(0.0, sb["duracao_audio"])          # quadros contados desde o início do episódio

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
configurar_render(sc, borrador=BORRADOR)
if BORRADOR and hasattr(sc.eevee, "taa_render_samples"):
    sc.eevee.taa_render_samples = 12
escritorio()
iluminar_escritorio(sc)

rp, op = construir_personagem(ESPECS["PROTAGONISTA"], MPFB, "PROTAGONISTA")
rl, ol = construir_personagem(ESPECS["LUCAS"], MPFB, "LUCAS")    # LUCAS_SUBSTITUTO = mesmo modelo
for r, o in ((rp, op), (rl, ol)):
    outline_personagem(o, 0.003)
    pose_neutra(r)
sentar(rp, (4.0, 4.95, 0.47), frente=(0, -1, 0))
maos_no_teclado(rp, (4.0, 4.52, 0.75), frente=(0, -1, 0))
sentar(rl, (4.0, 3.05, 0.47), frente=(0, 1, 0))
maos_no_teclado(rl, (4.0, 3.48, 0.75), frente=(0, 1, 0))
outline_cenario()

# luz fria do monitor no rosto de Lucas
luz = bpy.data.lights.new("luz_monitor_lucas", "AREA")
luz.energy, luz.color, luz.size = 6, (0.75, 0.85, 1.0), 0.4
lo = bpy.data.objects.new("luz_monitor_lucas", luz)
lo.location = (4.0, 3.9, 1.0)
lo.rotation_euler = (math.radians(-90), 0, 0)
sc.collection.objects.link(lo)

# ---------------- atuação
# Lucas substituto: NÃO pisca, respiração quase imperceptível, olhar fixo na tela, digitação de ritmo exato
piscar(ol, EP, desligado=True)
respirar(rl, EP, amp=0.35, semente=11)
cabeca(rl, EP, [(0.0, 0, -9), (14.0, 0, -9)])
digitar(rl, EP, 7.9, 14.0, ritmo=5.0, regular=True)
# Protagonista: pisca normal, respira, alterna olhar entre a própria tela e Lucas
piscar(op, EP, semente=5)
respirar(rp, EP, amp=1.0, semente=6)
cabeca(rp, EP, [(7.4, 0, -10), (8.6, 0, -10), (9.3, 0, 2), (11.8, 0, 2), (12.4, 0, -10), (14.0, 0, -10)])
digitar(rp, EP, 7.4, 9.2, ritmo=4.0, semente=7)

# ---------------- câmeras (marcadores trocam a câmera no corte)
def nova_cam(nome):
    d = bpy.data.cameras.new(nome)
    o = bpy.data.objects.new(nome, d)
    sc.collection.objects.link(o)
    return o

c1 = nova_cam("cam_P001")   # sobre o ombro do protagonista, dolly-in lento até Lucas
camera_dolly(c1, Plano(p1["inicio"], p1["fim"]), (4.42, 5.6, 1.52), (4.34, 5.4, 1.48), (4.0, 3.05, 1.18), lens=(45, 52))
c2 = nova_cam("cam_P002")   # perfil dos dois, câmera fixa
camera_dolly(c2, Plano(p2["inicio"], p2["fim"]), (1.0, 4.0, 1.3), (1.0, 4.0, 1.3), (4.0, 4.0, 0.95), lens=(40, 40))
for cam, p in ((c1, p1), (c2, p2)):
    m = sc.timeline_markers.new(p["id"], frame=EP.f(p["inicio"]))
    m.camera = cam
sc.camera = c1
if "--cam" in args:   # câmera de inspeção: --cam x,y,z,tx,ty,tz[,lente]
    v = [float(x) for x in args[args.index("--cam") + 1].split(",")]
    sc.timeline_markers.clear()
    cd = nova_cam("cam_debug")
    camera_dolly(cd, EP, tuple(v[0:3]), tuple(v[0:3]), tuple(v[3:6]), lens=(v[6] if len(v) > 6 else 35,) * 2)
    sc.camera = cd

sc.frame_start = EP.f(DE)
sc.frame_end = EP.f(ATE) - 1
sc.render.filepath = os.path.join(SAIDA, "q_######")
sc.render.image_settings.file_format = "PNG"
bpy.ops.render.render(animation=True)
print("FIM", sc.frame_start, sc.frame_end)
