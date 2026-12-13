"""SUBSTITUÍDOS — camadas de animação procedurais (sem loops evidentes).

Tudo é determinístico (semente fixa por personagem/plano) para que re-renders saiam iguais.
Tempos em SEGUNDOS do episódio; `f(t)` converte para quadro (24 fps) relativo ao início do plano.
"""
import math
import random

from mathutils import Quaternion, Vector

FPS = 24


class Plano:
    def __init__(self, inicio, fim, fps=FPS):
        self.inicio, self.fim, self.fps = inicio, fim, fps

    def f(self, t):
        return 1 + round((t - self.inicio) * self.fps)

    @property
    def quadros(self):
        return self.f(self.fim) - 1


def piscar(obj, plano, semente=1, intervalo=(2.2, 5.5), desligado=False, tempos=None):
    """Piscadas naturais com intervalos irregulares; desligado=True => nunca pisca (LUCAS_SUBSTITUTO).
    tempos=[t, ...] fixa os instantes (atuação dirigida pelo áudio). Duração de cada piscada varia
    um pouco (fecha em 2 quadros, abre em 3–5) para não parecer mecânica."""
    kb = obj.data.shape_keys.key_blocks["piscar"]
    kb.value = 0.0
    kb.keyframe_insert("value", frame=1)
    if desligado:
        return
    r = random.Random(semente)
    if tempos is None:
        tempos = []
        t = plano.inicio + r.uniform(0.3, 1.8)
        while t < plano.fim - 0.3:
            tempos.append(t)
            t += r.uniform(*intervalo)
    for t in tempos:
        q = plano.f(t)
        abre = r.choice((4, 5, 6))
        for dq, v in ((0, 0.0), (2, 1.0), (3, 1.0), (abre, 0.0)):
            kb.value = v
            kb.keyframe_insert("value", frame=q + dq)


def respirar(rig, plano, amp=1.0, periodo=(3.6, 4.6), semente=2):
    """Respiração sutil: tórax sobe/desce com período levemente variável (não é um ciclo idêntico)."""
    r = random.Random(semente)
    pb = rig.pose.bones["spine02"]
    pb.rotation_mode = "QUATERNION"
    base = pb.rotation_quaternion.copy()
    eixo = (pb.bone.matrix_local.to_3x3().inverted() @ Vector((1, 0, 0))).normalized()
    t = plano.inicio
    fase = 0
    while t <= plano.fim + 0.5:
        p = r.uniform(*periodo)
        for k, frac in ((0, 0.0), (1, 0.42), (2, 1.0)):
            ang = (0.9 if k == 1 else 0.0) * amp
            pb.rotation_quaternion = Quaternion(eixo, math.radians(-ang)) @ base
            pb.keyframe_insert("rotation_quaternion", frame=plano.f(t + p * frac))
        t += p
        fase += 1


def digitar(rig, plano, inicio, fim, ritmo=6.0, regular=False, semente=3):
    """Dedos batendo nas teclas. regular=True => ritmo exato (LUCAS_SUBSTITUTO 'sem errar uma tecla')."""
    r = random.Random(semente)
    dedos = [f"finger{d}-1.{s}" for s in "LR" for d in (2, 3, 4)]
    base = {}
    for n in dedos:
        pb = rig.pose.bones[n]
        pb.rotation_mode = "QUATERNION"
        base[n] = pb.rotation_quaternion.copy()
        pb.keyframe_insert("rotation_quaternion", frame=plano.f(inicio))
    t = inicio
    i = 0
    while t < fim:
        n = dedos[i % len(dedos)] if regular else r.choice(dedos)
        pb = rig.pose.bones[n]
        q0 = plano.f(t)
        pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(16)) @ base[n]
        pb.keyframe_insert("rotation_quaternion", frame=q0 + 1)
        pb.rotation_quaternion = base[n]
        pb.keyframe_insert("rotation_quaternion", frame=q0 + 3)
        t += (1.0 / ritmo) if regular else r.uniform(0.6, 1.6) / ritmo
        i += 1


def ruido_osso(rig, osso, plano, amp=0.6, semente=1, inicio=None, fim=None, passo=3, eixos="XYZ"):
    """Micro-movimento contínuo e NÃO periódico: soma de 3 senoides de frequências incomensuráveis
    (0,07–0,6 Hz) por eixo, aplicada sobre a pose atual do osso. amp em graus."""
    r = random.Random(semente)
    pb = rig.pose.bones[osso]
    pb.rotation_mode = "QUATERNION"
    base = pb.rotation_quaternion.copy()
    rest = pb.bone.matrix_local.to_3x3().inverted()
    comps = {e: [(r.uniform(0.07, 0.6), r.uniform(0, 6.283), r.uniform(0.5, 1.0)) for _ in range(3)] for e in eixos}
    t0 = plano.inicio if inicio is None else inicio
    t1 = plano.fim if fim is None else fim
    q = plano.f(t0)
    while q <= plano.f(t1):
        t = t0 + (q - plano.f(t0)) / plano.fps
        rot = Quaternion()
        for e, ondas in comps.items():
            ang = sum(a * math.sin(2 * math.pi * fr * t + ph) for fr, ph, a in ondas) / 2.2 * amp
            eixo = (rest @ Vector({"X": (1, 0, 0), "Y": (0, 1, 0), "Z": (0, 0, 1)}[e])).normalized()
            rot = Quaternion(eixo, math.radians(ang)) @ rot
        pb.rotation_quaternion = rot @ base
        pb.keyframe_insert("rotation_quaternion", frame=q)
        q += passo


def camera_viva(cam, forca=0.004, rot_graus=0.12, escala=60, semente=1):
    """Câmera na mão muito sutil: modificador Noise (não repete) na posição e rotação."""
    for fc in _fcurves(cam.animation_data.action):
        if fc.data_path not in ("location", "rotation_euler"):
            continue
        n = fc.modifiers.new("NOISE")
        n.scale = escala * (1.0 + 0.23 * fc.array_index)
        n.strength = forca if fc.data_path == "location" else math.radians(rot_graus)
        n.phase = semente * 17 + fc.array_index * 5 + (31 if fc.data_path == "location" else 0)
        n.blend_type = "ADD"


def cabeca(rig, plano, chaves, osso="head"):
    """chaves: [(t, yaw_graus, pitch_graus)] — virar/levantar a cabeça (eixos do mundo do personagem)."""
    pb = rig.pose.bones[osso]
    pb.rotation_mode = "QUATERNION"
    rest = pb.bone.matrix_local.to_3x3().inverted()
    up = (rest @ Vector((0, 0, 1))).normalized()
    lado = (rest @ Vector((1, 0, 0))).normalized()
    for t, yaw, pitch in chaves:
        pb.rotation_quaternion = Quaternion(up, math.radians(yaw)) @ Quaternion(lado, math.radians(pitch))
        pb.keyframe_insert("rotation_quaternion", frame=plano.f(t))


def expressao(obj, plano, chaves):
    """chaves: [(t, {shape: valor})] com interpolação suave."""
    kbs = obj.data.shape_keys.key_blocks
    for t, vals in chaves:
        for n, v in vals.items():
            kbs[n].value = v
            kbs[n].keyframe_insert("value", frame=plano.f(t))


def labios(obj, plano, palavras, inicio, fim, intensidade=0.8):
    """Lip-sync simples a partir dos tempos por palavra (palabras.json): abre/fecha por sílaba aproximada,
    com forma O/E conforme as vogais. Só para o personagem que fala e está visível."""
    kbs = obj.data.shape_keys.key_blocks
    for n in ("boca_aberta", "boca_o", "boca_e"):
        kbs[n].value = 0.0
        kbs[n].keyframe_insert("value", frame=plano.f(inicio))
    for w in palavras:
        if w["start"] < inicio or w["start"] >= fim:
            continue
        txt = w["text"].lower()
        vog = [c for c in txt if c in "aeiouáéíóúâêôãõ"] or ["a"]
        dur = max(0.08, w["end"] - w["start"])
        passo = dur / len(vog)
        for k, v in enumerate(vog):
            t = w["start"] + k * passo
            forma = "boca_o" if v in "oóôõu" else "boca_e" if v in "eéêií" else "boca_aberta"
            for n in ("boca_aberta", "boca_o", "boca_e"):
                kbs[n].value = intensidade * (0.9 if n == forma else 0.0)
                kbs[n].keyframe_insert("value", frame=plano.f(t + passo * 0.4))
        for n in ("boca_aberta", "boca_o", "boca_e"):
            kbs[n].value = 0.0
            kbs[n].keyframe_insert("value", frame=plano.f(w["end"]))


def camera_dolly(cam, plano, de, para, alvo, lens=(50, 50), ease=True):
    """Dolly/travelling linear com ease-in-out; a câmera sempre olha para `alvo`."""
    a = Vector(alvo)
    for t, pos, ln in ((plano.inicio, de, lens[0]), (plano.fim, para, lens[1])):
        cam.location = pos
        cam.rotation_euler = (a - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = ln
        q = plano.f(t)
        cam.keyframe_insert("location", frame=q)
        cam.keyframe_insert("rotation_euler", frame=q)
        cam.data.keyframe_insert("lens", frame=q)
    if not ease and cam.animation_data and cam.animation_data.action:
        for fc in _fcurves(cam.animation_data.action):
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"


def _fcurves(action):
    if hasattr(action, "fcurves"):
        return list(action.fcurves)
    out = []   # Blender 5: ações em camadas
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out
