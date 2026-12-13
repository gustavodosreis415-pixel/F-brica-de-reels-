"""SUBSTITUÍDOS — utilidades de pose/animação sobre o rig "default" do MakeHuman.

Rotações dadas em EIXOS DO MUNDO (do personagem em pé, olhando para -Y), convertidas para o
espaço local de cada osso. Assim as poses ficam legíveis: girar("upperarm01.L", "Y", 70) baixa o braço.
Convenção do personagem: frente = -Y, esquerda do personagem = +X, cima = +Z.
"""
import math

from mathutils import Matrix, Quaternion, Vector

EIXOS = {"X": Vector((1, 0, 0)), "Y": Vector((0, 1, 0)), "Z": Vector((0, 0, 1))}


def _q_local(pb, eixo, graus):
    """Quaternion local do osso equivalente a girar `graus` em torno do eixo (do armature, em repouso)."""
    ax = EIXOS[eixo] if isinstance(eixo, str) else Vector(eixo).normalized()
    rest = pb.bone.matrix_local.to_3x3()
    ax_local = (rest.inverted() @ ax).normalized()
    return Quaternion(ax_local, math.radians(graus))


def girar(rig, osso, eixo, graus, acumular=True):
    pb = rig.pose.bones[osso]
    pb.rotation_mode = "QUATERNION"
    q = _q_local(pb, eixo, graus)
    pb.rotation_quaternion = (q @ pb.rotation_quaternion) if acumular else q


def zerar(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)


def lado(nome, s):
    return nome.replace(".L", "." + s)


def pose_neutra(rig, braco=38):
    """Em pé, braços ao lado do corpo (a partir da T/A-pose de repouso)."""
    zerar(rig)
    girar(rig, "upperarm01.L", "Y", braco)
    girar(rig, "upperarm01.R", "Y", -braco)
    girar(rig, "lowerarm01.L", "Z", -8)
    girar(rig, "lowerarm01.R", "Z", 8)


def chave(rig, quadro, ossos=None):
    for pb in rig.pose.bones:
        if ossos is None or pb.name in ossos:
            pb.keyframe_insert("rotation_quaternion", frame=quadro)
            if pb.name == "root":
                pb.keyframe_insert("location", frame=quadro)


# ------------------------------------------------------------------ IK (mãos e pés com contato real)
def alvo_ik(rig, osso_ponta, comprimento, nome_alvo, pos_mundo, polo_mundo=None, polo_ang=0.0):
    """Cria/reaproveita um Empty alvo e um constraint IK no osso_ponta (cadeia de `comprimento` ossos)."""
    import bpy
    col = rig.users_collection[0]
    alvo = bpy.data.objects.get(nome_alvo)
    if alvo is None:
        alvo = bpy.data.objects.new(nome_alvo, None)
        alvo.empty_display_size = 0.05
        col.objects.link(alvo)
    alvo.location = pos_mundo
    pb = rig.pose.bones[osso_ponta]
    c = pb.constraints.get("IK") or pb.constraints.new("IK")
    c.target = alvo
    c.chain_count = comprimento
    c.use_tail = True
    if polo_mundo is not None:
        polo = bpy.data.objects.get(nome_alvo + "_polo")
        if polo is None:
            polo = bpy.data.objects.new(nome_alvo + "_polo", None)
            polo.empty_display_size = 0.03
            col.objects.link(polo)
        polo.location = polo_mundo
        c.pole_target = polo
        c.pole_angle = polo_ang
    return alvo


def sentar(rig, assento_xyz, frente=(0, -1, 0), altura_assento=0.47, pes_afastados=0.11):
    """Senta o personagem: quadril sobre o assento, coxas para a frente, pés no chão (IK).
    assento_xyz: centro do assento (mundo). frente: direção para onde o personagem olha."""
    import bpy
    from mathutils import Vector
    f = Vector(frente).normalized()
    lado = Vector((-f.y, f.x, 0))           # esquerda do personagem
    # orienta o personagem (repouso olha -Y)
    ang = math.atan2(f.x, -f.y)
    rig.rotation_euler = (0, 0, ang)
    bpy.context.view_layer.update()
    root = rig.pose.bones["root"]
    quadril_rep = rig.matrix_world @ root.bone.head_local
    # desce o root até a altura do assento + espessura das nádegas
    alvo_quadril = Vector(assento_xyz) + Vector((0, 0, 0.085)) - f * 0.02
    rig.location += alvo_quadril - quadril_rep
    bpy.context.view_layer.update()
    # coxas para frente / joelhos dobrados (IK dos pés no chão)
    for s, sinal in (("L", 1), ("R", -1)):
        quad = rig.matrix_world @ rig.pose.bones[f"upperleg01.{s}"].bone.head_local
        pe = quad + f * 0.50 + lado * sinal * (pes_afastados - 0.09)
        pe.z = 0.085
        joelho = quad + f * 0.9 + Vector((0, 0, 0.5))
        alvo_ik(rig, f"foot.{s}", 5, f"{rig.name}_pe_{s}", pe, joelho, math.radians(-90))
    # coluna levemente inclinada para frente (sobre o eixo lateral do personagem, em repouso = X)
    girar(rig, "spine04", "X", 7)
    girar(rig, "spine02", "X", 4)
    girar(rig, "neck01", "X", -5)
    return rig


def apontar_osso(rig, osso, alvo_mundo):
    """Gira o osso (FK) para que sua ponta aponte para alvo_mundo, com a menor rotação possível."""
    import bpy
    pb = rig.pose.bones[osso]
    pb.rotation_mode = "QUATERNION"
    inv = rig.matrix_world.inverted()
    alvo = inv @ Vector(alvo_mundo)
    m = pb.matrix.copy()
    cab = m.translation.copy()
    y = (m.to_3x3() @ Vector((0, 1, 0))).normalized()
    d = (alvo - cab).normalized()
    r = y.rotation_difference(d).to_matrix()
    nova = (r @ m.to_3x3()).to_4x4()
    nova.translation = cab
    pb.matrix = nova
    bpy.context.view_layer.update()


def braco_2ossos(rig, s, pulso_mundo, polo_mundo):
    """IK analítico de 2 segmentos (braço inteiro → antebraço inteiro). Os ossos de torção
    (upperarm02, lowerarm02) ficam retos, então a dobra acontece só no cotovelo, no plano do polo."""
    import bpy
    for n in ("upperarm01", "upperarm02", "lowerarm01", "lowerarm02"):
        pb = rig.pose.bones[f"{n}.{s}"]
        for c in list(pb.constraints):
            if c.type == "IK":
                pb.constraints.remove(c)
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
    bpy.context.view_layer.update()
    mw = rig.matrix_world
    b = lambda n: rig.pose.bones[f"{n}.{s}"].bone
    ombro = mw @ rig.pose.bones[f"upperarm01.{s}"].head
    cot0 = mw @ b("lowerarm01").head_local
    pul0 = mw @ b("lowerarm02").tail_local
    la, lb = (cot0 - mw @ b("upperarm01").head_local).length, (pul0 - cot0).length
    W = Vector(pulso_mundo)
    d = W - ombro
    dist = min(d.length, (la + lb) * 0.995)
    u = d.normalized()
    W = ombro + u * dist
    x = (la * la - lb * lb + dist * dist) / (2 * dist)          # distância ao longo do eixo ombro→pulso
    h = math.sqrt(max(la * la - x * x, 0.0))
    pv = Vector(polo_mundo) - ombro
    perp = (pv - u * pv.dot(u)).normalized()
    cot = ombro + u * x + perp * h
    apontar_osso(rig, f"upperarm01.{s}", cot)
    apontar_osso(rig, f"lowerarm01.{s}", W)
    return cot, W


def maos_no_teclado(rig, teclado_xyz, frente=(0, -1, 0), afastamento=0.15):
    """Postura de digitação: braço caído junto ao corpo, cotovelo para baixo e para trás,
    antebraço quase horizontal sobre a mesa, mãos com a palma para baixo no teclado."""
    f = Vector(frente).normalized()
    lado = Vector((-f.y, f.x, 0))
    for s, sinal in (("L", 1), ("R", -1)):
        pulso = Vector(teclado_xyz) + lado * sinal * afastamento - f * 0.04 + Vector((0, 0, 0.04))
        ombro = rig.matrix_world @ rig.pose.bones[f"upperarm01.{s}"].head
        polo = ombro - f * 0.25 + lado * sinal * 0.12 + Vector((0, 0, -0.6))
        braco_2ossos(rig, s, pulso, polo)
        _palma_para_baixo(rig, s, lado * sinal)
        for d in range(2, 6):
            for j in (1, 2, 3):
                q = rig.pose.bones[f"finger{d}-{j}.{s}"]
                q.rotation_mode = "QUATERNION"
                q.rotation_quaternion = Quaternion((1, 0, 0), math.radians(14))


def _palma_para_baixo(rig, s, fora, dobra=8):
    """Escolhe o giro do osso wrist.<s> que põe a palma virada para baixo.

    fora: vetor horizontal apontando para fora do corpo, do lado desta mão. Critério medido no
    próprio rig (não depende da orientação de repouso): nós dos dedos (finger2→finger5) na
    horizontal, polegar apontando para dentro e dorso para cima."""
    import bpy
    pb = rig.pose.bones[f"wrist.{s}"]
    pb.rotation_mode = "QUATERNION"
    mw = rig.matrix_world
    melhor = None
    for g in range(-180, 180, 5):
        pb.rotation_quaternion = Quaternion((0, 1, 0), math.radians(g))
        bpy.context.view_layer.update()
        p = lambda n: mw @ rig.pose.bones[n].head
        n2, n5, pol = p(f"finger2-1.{s}"), p(f"finger5-1.{s}"), p(f"finger1-2.{s}")
        pulso = mw @ pb.head
        mao = ((n2 + n5) / 2 - pulso).normalized()
        nos = (n5 - n2).normalized()
        dorso = mao.cross(nos) if s == "L" else nos.cross(mao)
        custo = abs(nos.z) * 2 + (1 if (pol - pulso).dot(fora) > 0 else 0) + (1 - dorso.z) * 0.5
        if melhor is None or custo < melhor[0]:
            melhor = (custo, g)
    pb.rotation_quaternion = Quaternion((0, 1, 0), math.radians(melhor[1])) @ Quaternion((1, 0, 0), math.radians(dobra))
    bpy.context.view_layer.update()
    return melhor[1]
