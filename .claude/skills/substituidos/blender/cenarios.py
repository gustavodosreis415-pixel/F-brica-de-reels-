"""SUBSTITUÍDOS — cenários 3D (escritório principal). Posições = substituidos/cenarios/<id>/layout.json.

Convenção do escritório (metros): x ao longo da parede das janelas (0..14), y para dentro (0..10), z para cima.
Parede das janelas em y=0, porta do corredor na parede x=0.
Mesas do protagonista e de Lucas FRENTE A FRENTE: protagonista olha para -Y (para a janela), Lucas para +Y.
"""
import math

import bmesh
import bpy
from mathutils import Euler, Vector

from toon import material_toon


def _hex(c):
    c = c.lstrip("#")
    s = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in s)


def mat(nome, cor, sombra=0.62):
    lin = _hex(cor)
    return material_toon("CEN_" + nome, lin, cor_sombra=tuple(x * sombra for x in lin),
                         cor_meia=tuple(x * (sombra + (1 - sombra) * 0.55) for x in lin))


def mat_emissao(nome, cor, forca=1.0):
    n = "CEN_" + nome
    if n in bpy.data.materials:
        return bpy.data.materials[n]
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*_hex(cor), 1)
    e.inputs["Strength"].default_value = forca
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def mat_vidro(nome="vidro", cor="#BFD3DA", alfa=0.18):
    n = "CEN_" + nome
    if n in bpy.data.materials:
        return bpy.data.materials[n]
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    t = nt.nodes.new("ShaderNodeBsdfTransparent")
    g = nt.nodes.new("ShaderNodeBsdfGlossy")
    g.inputs["Roughness"].default_value = 0.05
    g.inputs["Color"].default_value = (*_hex(cor), 1)
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = alfa
    nt.links.new(t.outputs[0], mix.inputs[1])
    nt.links.new(g.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], o.inputs[0])
    for attr, val in (("blend_method", "BLEND"), ("surface_render_method", "BLENDED")):
        if hasattr(m, attr):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    return m


class Construtor:
    def __init__(self, colecao_nome):
        self.col = bpy.data.collections.new(colecao_nome)
        bpy.context.scene.collection.children.link(self.col)
        self.objs = {}

    def caixa(self, nome, centro, tamanho, material, rot_z=0.0, bevel=0.004, outline=True):
        me = bpy.data.meshes.new(nome)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * tamanho[0], v.co.y * tamanho[1], v.co.z * tamanho[2]))
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nome, me)
        o.location = centro
        o.rotation_euler = (0, 0, rot_z)
        o.data.materials.append(material)
        self.col.objects.link(o)
        o["outline"] = outline
        self.objs[nome] = o
        return o

    def cilindro(self, nome, centro, raio, altura, material, seg=24, rot=(0, 0, 0), outline=True, raio2=None):
        me = bpy.data.meshes.new(nome)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=raio, radius2=raio if raio2 is None else raio2,
                              depth=altura)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = len(p.vertices) == 4
        o = bpy.data.objects.new(nome, me)
        o.location = centro
        o.rotation_euler = rot
        o.data.materials.append(material)
        self.col.objects.link(o)
        o["outline"] = outline
        self.objs[nome] = o
        return o

    def plano(self, nome, centro, tamanho, material, rot=(0, 0, 0), outline=False):
        me = bpy.data.meshes.new(nome)
        sx, sy = tamanho[0] / 2, tamanho[1] / 2
        me.from_pydata([(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0)], [], [(0, 1, 2, 3)])
        me.uv_layers.new()
        o = bpy.data.objects.new(nome, me)
        o.location = centro
        o.rotation_euler = rot
        o.data.materials.append(material)
        self.col.objects.link(o)
        o["outline"] = outline
        self.objs[nome] = o
        return o

    def juntar(self, nome, objs):
        """Agrupa peças num Empty (para mover o conjunto sem perder posições relativas)."""
        e = bpy.data.objects.new(nome, None)
        self.col.objects.link(e)
        for o in objs:
            o.parent = e
        self.objs[nome] = e
        return e


# ------------------------------------------------------------------ móveis
def mesa(c, nome, pos, rot_z, M, monitor=True, tela_cor="#9FC4E8", caneca=False, celular=False, papeis=True):
    """Mesa de escritório 1,40 x 0,70 x 0,74. pos = centro do tampo no chão; rot_z: 0 = usuário senta em +Y olhando -Y."""
    pecas = []
    sx, sy, h = 1.40, 0.70, 0.74
    pecas.append(c.caixa(f"{nome}_tampo", (0, 0, h - 0.0125), (sx, sy, 0.025), M["tampo"]))
    for dx in (-sx / 2 + 0.03, sx / 2 - 0.03):
        pecas.append(c.caixa(f"{nome}_lateral{dx:+.1f}", (dx, 0, (h - 0.025) / 2), (0.03, sy - 0.04, h - 0.025), M["metal"]))
    pecas.append(c.caixa(f"{nome}_painel", (0, -sy / 2 + 0.02, 0.45), (sx - 0.08, 0.018, 0.45), M["metal"]))
    if monitor:
        pecas.append(c.caixa(f"{nome}_mon_base", (0, -0.16, h + 0.006), (0.22, 0.16, 0.012), M["plastico"]))
        pecas.append(c.caixa(f"{nome}_mon_haste", (0, -0.2, h + 0.06), (0.05, 0.025, 0.11), M["plastico"]))
        pecas.append(c.caixa(f"{nome}_mon_corpo", (0, -0.215, h + 0.235), (0.58, 0.03, 0.34), M["plastico"]))
        tela = c.plano(f"{nome}_mon_tela", (0, -0.199, h + 0.24), (0.545, 0.305), mat_emissao("tela_" + nome, tela_cor, 1.2),
                       rot=(math.radians(90), 0, 0))
        tela.rotation_euler = (math.radians(90), 0, math.radians(180))
        pecas.append(tela)
        pecas.append(c.caixa(f"{nome}_teclado", (0, 0.17, h + 0.011), (0.44, 0.14, 0.022), M["plastico_claro"], bevel=0.003))
        pecas.append(c.caixa(f"{nome}_mouse", (0.32, 0.17, h + 0.015), (0.06, 0.1, 0.03), M["plastico_claro"], bevel=0.012))
    if caneca:
        pecas.append(c.cilindro(f"{nome}_caneca", (-0.45, 0.02, h + 0.05), 0.04, 0.10, M["caneca"]))
        pecas.append(c.cilindro(f"{nome}_cafe", (-0.45, 0.02, h + 0.093), 0.034, 0.004, M["cafe"], outline=False))
    if celular:
        pecas.append(c.caixa(f"{nome}_celular", (0.48, -0.05, h + 0.005), (0.075, 0.155, 0.009), M["celular"], bevel=0.006, rot_z=0.15))
    if papeis:
        pecas.append(c.caixa(f"{nome}_papeis", (0.5, -0.2, h + 0.006), (0.21, 0.297, 0.012), M["papel"], bevel=0.0, rot_z=-0.1))
    g = c.juntar(nome, pecas)
    g.location = pos
    g.rotation_euler = (0, 0, rot_z)
    return g


def cadeira(c, nome, pos, rot_z, M, cor="estofado"):
    """Cadeira giratória; assento a 0,47 m. rot_z: 0 = encosto em +Y (pessoa olha -Y)."""
    pecas = [c.caixa(f"{nome}_assento", (0, 0, 0.45), (0.48, 0.46, 0.07), M[cor], bevel=0.02),
             c.caixa(f"{nome}_encosto", (0, 0.24, 0.80), (0.46, 0.06, 0.52), M[cor], bevel=0.025),
             c.caixa(f"{nome}_suporte", (0, 0.23, 0.52), (0.06, 0.03, 0.2), M["metal"]),
             c.cilindro(f"{nome}_coluna", (0, 0, 0.27), 0.025, 0.30, M["metal"])]
    for i in range(5):
        a = i * 2 * math.pi / 5
        pecas.append(c.caixa(f"{nome}_pe{i}", (0.14 * math.cos(a), 0.14 * math.sin(a), 0.09), (0.28, 0.035, 0.03), M["plastico"],
                             rot_z=a))
        pecas.append(c.cilindro(f"{nome}_roda{i}", (0.27 * math.cos(a), 0.27 * math.sin(a), 0.03), 0.028, 0.025, M["plastico"],
                                rot=(math.radians(90), 0, a + math.pi / 2), seg=12))
    g = c.juntar(nome, pecas)
    g.location = pos
    g.rotation_euler = (0, 0, rot_z)
    return g


def escritorio(layout=None, noite=False):
    c = Construtor("escritorio_principal")
    M = {
        "piso": mat("piso", "#7C8085", 0.7), "parede": mat("parede", "#D8D4CC", 0.72), "teto": mat("teto", "#E6E4DF", 0.8),
        "tampo": mat("tampo", "#C9B28F", 0.62), "metal": mat("metal", "#4B4F55", 0.6), "plastico": mat("plastico", "#2A2C30", 0.6),
        "plastico_claro": mat("plastico_claro", "#D6D6D2", 0.7), "estofado": mat("estofado", "#3D4655", 0.6),
        "caneca": mat("caneca", "#E9E4DA", 0.7), "cafe": mat("cafe", "#3B2414", 0.8), "celular": mat("celular", "#151517", 0.7),
        "papel": mat("papel", "#F4F2EC", 0.8), "caixilho": mat("caixilho", "#3C4046", 0.6),
        "planta": mat("planta", "#4F7A46", 0.6), "vaso": mat("vaso", "#B5703F", 0.6), "porta": mat("porta", "#8A6B4E", 0.62),
        "armario": mat("armario", "#BFC3C7", 0.7), "bancada": mat("bancada", "#5B6168", 0.62), "relogio": mat("relogio_parede", "#F2F0EA", 0.8),
    }
    L = 14.0, 10.0, 2.9
    c.caixa("piso", (L[0] / 2, L[1] / 2, -0.05), (L[0], L[1], 0.1), M["piso"], bevel=0, outline=False)
    c.caixa("teto", (L[0] / 2, L[1] / 2, L[2] + 0.05), (L[0], L[1], 0.1), M["teto"], bevel=0, outline=False)
    c.caixa("parede_fundo", (L[0] / 2, L[1] + 0.05, L[2] / 2), (L[0], 0.1, L[2]), M["parede"], bevel=0, outline=False)
    c.caixa("parede_porta", (-0.05, L[1] / 2, L[2] / 2), (0.1, L[1], L[2]), M["parede"], bevel=0, outline=False)
    c.caixa("parede_dir", (L[0] + 0.05, L[1] / 2, L[2] / 2), (0.1, L[1], L[2]), M["parede"], bevel=0, outline=False)
    # parede das janelas: peitoril + verga + montantes; vidro; céu e prédios lá fora
    c.caixa("peitoril", (L[0] / 2, -0.05, 0.45), (L[0], 0.12, 0.9), M["parede"], bevel=0, outline=False)
    c.caixa("verga", (L[0] / 2, -0.05, 2.75), (L[0], 0.12, 0.3), M["parede"], bevel=0, outline=False)
    for i in range(8):
        x = i * 2.0
        c.caixa(f"montante{i}", (x, -0.04, 1.75), (0.08, 0.1, 1.7), M["caixilho"], bevel=0.003)
    c.caixa("travessa", (L[0] / 2, -0.04, 0.9), (L[0], 0.1, 0.05), M["caixilho"], bevel=0.003)
    ceu = "#24324A" if noite else "#BFD5E6"
    c.plano("ceu", (L[0] / 2, -6.0, 3.0), (60, 20), mat_emissao("ceu", ceu, 1.0), rot=(math.radians(90), 0, 0))
    import random
    rnd = random.Random(3)
    for i in range(14):
        w = rnd.uniform(2.5, 5.0)
        hgt = rnd.uniform(6, 22)
        c.caixa(f"predio{i}", (-10 + i * 3.0 + rnd.uniform(-0.5, 0.5), -5.0 - rnd.uniform(0, 3), hgt / 2 - 8), (w, 3, hgt),
                mat(f"predio{i % 3}", ["#8E9AA6", "#A3ACB4", "#7D8792"][i % 3], 0.75), bevel=0, outline=False)
    # luminárias de teto
    for ix in range(4):
        for iy in range(3):
            c.plano(f"luminaria{ix}{iy}", (2 + ix * 3.3, 2.0 + iy * 3.0, L[2] - 0.01), (1.2, 0.3),
                    mat_emissao("luminaria", "#FFF8EC", 2.0 if noite else 1.5), rot=(math.radians(180), 0, 0))
    # porta do corredor (x=0, y=8)
    c.caixa("porta_corredor", (0.03, 8.0, 1.05), (0.05, 0.9, 2.1), M["porta"], bevel=0.005)
    c.caixa("batente_corredor", (0.02, 8.0, 1.07), (0.06, 1.02, 2.16), M["caixilho"], bevel=0.003)
    c.cilindro("macaneta", (0.08, 7.62, 1.0), 0.02, 0.08, M["metal"], rot=(0, math.radians(90), 0))
    # relógio de parede (parede x=0, sobre a área das mesas)
    c.cilindro("relogio_parede", (0.04, 4.0, 2.2), 0.17, 0.04, M["relogio"], rot=(0, math.radians(90), 0))
    c.caixa("ponteiro_h", (0.065, 4.0, 2.24), (0.006, 0.012, 0.09), M["plastico"], bevel=0)
    c.caixa("ponteiro_m", (0.066, 4.05, 2.2), (0.006, 0.13, 0.01), M["plastico"], bevel=0)

    # ilha de mesas: protagonista x Lucas (frente a frente) + Bia ao lado do protagonista
    mesa(c, "mesa_protagonista", (4.0, 4.35, 0), 0.0, M, tela_cor="#A9C9E6", celular=True)
    mesa(c, "mesa_lucas", (4.0, 3.65, 0), math.pi, M, tela_cor="#9EC2EA", caneca=True, celular=True)
    mesa(c, "mesa_bia", (5.42, 4.35, 0), 0.0, M, tela_cor="#B4D0E3", caneca=True)
    mesa(c, "mesa_vazia", (5.42, 3.65, 0), math.pi, M, tela_cor="#AFC6DB")
    cadeira(c, "cadeira_protagonista", (4.0, 4.95, 0), 0.0, M)
    cadeira(c, "cadeira_lucas", (4.0, 3.05, 0), math.pi, M)
    cadeira(c, "cadeira_bia", (5.42, 5.0, 0), 0.0, M)
    cadeira(c, "cadeira_vazia", (5.42, 3.0, 0), math.pi, M)
    c.caixa("divisoria_ilha1", (4.71, 4.0, 0.86), (2.84, 0.03, 0.24), mat("divisoria", "#7E8B96", 0.7), bevel=0.006)
    # outras ilhas (figurantes)
    for k, (x, y) in enumerate(((8.4, 4.35), (9.82, 4.35), (8.4, 3.65), (9.82, 3.65), (8.4, 7.35), (9.82, 7.35))):
        rz = 0.0 if y in (4.35, 7.35) else math.pi
        mesa(c, f"mesa_extra{k}", (x, y, 0), rz, M, tela_cor="#A7C3DD", caneca=k % 2 == 0)
        cadeira(c, f"cadeira_extra{k}", (x, y + (0.65 if rz == 0 else -0.65), 0), rz, M)
    c.caixa("divisoria_ilha2", (9.11, 4.0, 0.86), (2.84, 0.03, 0.24), mat("divisoria", "#7E8B96", 0.7), bevel=0.006)
    # impressora (fundo) e armários
    c.caixa("impressora_movel", (7.4, 9.55, 0.4), (1.0, 0.6, 0.8), M["armario"])
    c.caixa("impressora", (7.4, 9.55, 1.0), (0.6, 0.5, 0.4), M["plastico_claro"], bevel=0.02)
    c.caixa("impressora_bandeja", (7.4, 9.25, 0.95), (0.36, 0.12, 0.02), M["plastico"])
    for i in range(3):
        c.caixa(f"armario{i}", (12.2 + i * 0.6 - 3.5, 9.7, 0.6), (0.58, 0.5, 1.2), M["armario"])
    # copa (canto x 0..2.6, y 7.6..10)
    c.caixa("copa_bancada", (1.3, 9.65, 0.45), (2.4, 0.6, 0.9), M["bancada"])
    c.caixa("copa_tampo", (1.3, 9.65, 0.915), (2.44, 0.64, 0.03), M["tampo"])
    c.caixa("cafeteira", (0.6, 9.7, 1.08), (0.25, 0.3, 0.32), M["plastico"], bevel=0.015)
    c.cilindro("garrafa_cafe", (0.95, 9.65, 1.03), 0.07, 0.22, M["metal"])
    c.caixa("geladeira", (2.9, 9.6, 0.9), (0.7, 0.68, 1.8), M["armario"], bevel=0.02)
    # sala de reunião de vidro (x 10.5..14, y 6.5..10) — o "vidro" do reflexo
    c.caixa("sala_vidro_frente", (12.25, 6.5, 1.35), (3.5, 0.02, 2.5), mat_vidro(), bevel=0, outline=False)
    c.caixa("sala_vidro_lado", (10.5, 8.25, 1.35), (0.02, 3.5, 2.5), mat_vidro(), bevel=0, outline=False)
    for x in (10.5, 12.25, 14.0):
        c.caixa(f"sala_perfil{x}", (x, 6.5, 1.45), (0.05, 0.05, 2.9), M["caixilho"], bevel=0)
    c.caixa("sala_mesa", (12.25, 8.3, 0.74), (2.2, 1.0, 0.04), M["tampo"])
    c.cilindro("sala_mesa_pe", (12.25, 8.3, 0.37), 0.06, 0.72, M["metal"])
    # sala da Mariana (porta na parede do fundo, x=11.2)
    c.caixa("porta_mariana", (5.6, 9.97, 1.05), (0.9, 0.05, 2.1), M["porta"], bevel=0.005)
    c.caixa("placa_mariana", (5.6, 9.94, 2.25), (0.3, 0.01, 0.08), M["plastico"], bevel=0)
    # plantas
    for i, (x, y) in enumerate(((0.6, 0.6), (13.4, 0.6), (6.8, 5.6))):
        c.cilindro(f"vaso{i}", (x, y, 0.2), 0.18, 0.4, M["vaso"], raio2=0.22)
        c.cilindro(f"planta{i}", (x, y, 0.75), 0.32, 0.8, M["planta"], seg=7, raio2=0.05)
    return c


def iluminar_escritorio(scene, noite=False):
    """Sol pela janela + luzes de área do teto + mundo suave."""
    w = bpy.data.worlds.new("mundo_escritorio")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.32, 0.34, 0.38, 1) if not noite else (0.05, 0.06, 0.09, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    luzes = []
    if not noite:
        s = bpy.data.lights.new("sol_janela", "SUN")
        s.energy = 2.2
        s.color = (1.0, 0.96, 0.9)
        s.angle = math.radians(7)              # penumbra suave
        if hasattr(s, "shadow_filter_radius"):
            s.shadow_filter_radius = 2.0
        o = bpy.data.objects.new("sol_janela", s)
        o.rotation_euler = Euler((math.radians(-58), math.radians(14), math.radians(-12)))
        scene.collection.objects.link(o)
        luzes.append(o)
    for ix in range(4):
        for iy in range(3):
            a = bpy.data.lights.new(f"teto{ix}{iy}", "AREA")
            a.shape = "RECTANGLE"
            a.size, a.size_y = 1.2, 0.3
            a.energy = 90 if not noite else 140
            a.use_shadow = (ix, iy) in ((0, 1), (1, 1), (2, 1))   # poucas luzes com sombra (pool de sombras)
            if hasattr(a, "shadow_filter_radius"):
                a.shadow_filter_radius = 3.0          # sombras de contato macias sob mãos/objetos
            a.color = (1.0, 0.97, 0.92)
            o = bpy.data.objects.new(f"teto{ix}{iy}", a)
            o.location = (2 + ix * 3.3, 2.0 + iy * 3.0, 2.86)
            scene.collection.objects.link(o)
            luzes.append(o)
    return luzes


def outline_cenario(espessura=0.006):
    from toon import aplicar_outline
    for o in bpy.data.objects:
        if o.type == "MESH" and o.get("outline") and "OUTLINE" not in o.modifiers and not o.get("personagem_parte"):
            aplicar_outline(o, espessura)
