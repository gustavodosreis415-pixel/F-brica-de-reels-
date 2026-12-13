"""SUBSTITUÍDOS — construtor de personagens 3D (Blender 4/5, bpy).

Usa SÓ os dados CC0 do MakeHuman/MPFB2 (malha base hm08, targets, rig "default" e pesos), lidos
como dados por este código próprio. Não executa código do MPFB.

Dados: pasta `data/` do repositório makehumancommunity/mpfb2 (commit fixado em MPFB_COMMIT).
Baixar com `baixar_dados.sh` (raw.githubusercontent.com) ou apontar MPFB_DATA para uma cópia.

Um personagem = UM objeto de malha (corpo + roupa + cabelo + olhos + sobrancelhas + dentes),
com materiais toon por face, shape keys de expressão e um armature "default" (163 ossos).
A roupa é gerada a partir das próprias faces do corpo (deslocadas pela normal) e as faces de pele
cobertas são removidas: assim não há pele atravessando a roupa em nenhuma pose.

Uso:
    from humano import construir_personagem, ESPECS
    rig, malha = construir_personagem(ESPECS["PROTAGONISTA"], data_dir)
"""
import gzip
import json
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

MPFB_COMMIT = "0bf1118c5918b60c6f86c7ad7f05fa3cf1012613"

# ---------------------------------------------------------------------------------------------
# Especificações dos personagens (fonte: substituidos/personagens/<ID>/ficha.md)
# macro: genero 0=fem 1=masc; idade em anos; musculo/peso/altura/proporcao 0..1 (0.5 = médio)
# raca: frações caucasian/african/asian
# rosto: {target relativo: peso} para dar identidade
# ---------------------------------------------------------------------------------------------
ESPECS = {
    "PROTAGONISTA": {
        "macro": {"genero": 1.0, "idade": 28, "musculo": 0.55, "peso": 0.5, "altura": 0.58, "proporcao": 0.6},
        "raca": {"caucasian": 0.55, "african": 0.3, "asian": 0.15},
        "rosto": {"head/head-oval.target.gz": 0.4, "nose/nose-scale-horiz-incr.target.gz": 0.25,
                  "chin/chin-width-incr.target.gz": 0.2, "eyebrows/eyebrows-trans-down.target.gz": 0.2},
        "cores": {"pele": "#B98563", "cabelo": "#1C1714", "olhos": "#3B2A1E", "camisa": "#2F5E9E",
                  "calca": "#23262E", "sapato": "#3A2E26", "sobrancelha": "#1A1412", "labios": "#A27058"},
        "camisa": "manga_dobrada", "cabelo": "curto", "relogio": None, "altura_m": 1.76,
    },
    "LUCAS": {   # LUCAS_ORIGINAL e LUCAS_SUBSTITUTO usam ESTE MESMO modelo
        "macro": {"genero": 1.0, "idade": 32, "musculo": 0.5, "peso": 0.55, "altura": 0.66, "proporcao": 0.6},
        "raca": {"caucasian": 0.8, "african": 0.1, "asian": 0.1},
        "rosto": {"head/head-rectangular.target.gz": 0.45, "chin/chin-prominent-incr.target.gz": 0.3,
                  "nose/nose-scale-vert-incr.target.gz": 0.3, "eyebrows/eyebrows-trans-up.target.gz": 0.15},
        "cores": {"pele": "#D9A988", "cabelo": "#3B2A20", "olhos": "#4E3A2A", "camisa": "#C9CDD2",
                  "calca": "#2A2C33", "sapato": "#2B211B", "sobrancelha": "#33251C", "labios": "#C2907A"},
        "camisa": "manga_longa", "cabelo": "curto_volume", "relogio": "L", "altura_m": 1.80,
    },
    "MARIANA": {
        "macro": {"genero": 0.0, "idade": 42, "musculo": 0.45, "peso": 0.5, "altura": 0.5, "proporcao": 0.6},
        "raca": {"caucasian": 0.7, "african": 0.15, "asian": 0.15},
        "rosto": {"head/head-oval.target.gz": 0.5, "chin/chin-width-decr.target.gz": 0.2,
                  "nose/nose-scale-horiz-decr.target.gz": 0.2},
        "cores": {"pele": "#D2A182", "cabelo": "#4A3324", "olhos": "#3E2C20", "camisa": "#C8B392",
                  "blusa": "#EDE8DF", "calca": "#2B2B30", "sapato": "#1E1B1B", "sobrancelha": "#3A281C", "labios": "#B56A66"},
        "camisa": "blazer", "cabelo": "preso", "relogio": None, "altura_m": 1.66,
    },
    "BIA": {
        "macro": {"genero": 0.0, "idade": 27, "musculo": 0.5, "peso": 0.45, "altura": 0.45, "proporcao": 0.6},
        "raca": {"caucasian": 0.35, "african": 0.5, "asian": 0.15},
        "rosto": {"head/head-round.target.gz": 0.35, "nose/nose-scale-horiz-incr.target.gz": 0.2},
        "cores": {"pele": "#9C6A4A", "cabelo": "#1E1510", "olhos": "#2E2018", "camisa": "#B5473A",
                  "calca": "#2E3440", "sapato": "#E5E1DA", "sobrancelha": "#1B130E", "labios": "#8A4E45"},
        "camisa": "manga_curta", "cabelo": "cacheado", "relogio": None, "altura_m": 1.63,
    },
}

# expressões: nome -> {unit: peso}  (units em targets/expression/units/caucasian)
EXPRESSOES = {
    "piscar": {"eye-left-closure": 1.0, "eye-right-closure": 1.0},
    "boca_aberta": {"mouth-open": 1.0},
    "boca_o": {"mouth-pursing": 0.7, "mouth-open": 0.35},
    "boca_e": {"mouth-retraction": 0.6, "mouth-open": 0.25},
    "sorriso": {"mouth-corner-puller": 0.8, "mouth-retraction": 0.2},
    "medo": {"eyebrows-left-inner-up": 0.9, "eyebrows-right-inner-up": 0.9,
             "eye-left-opened-up": 0.7, "eye-right-opened-up": 0.7, "mouth-depression-retraction": 0.3},
    "desconfianca": {"eyebrows-left-down": 0.6, "eyebrows-right-down": 0.6,
                     "eye-left-slit": 0.45, "eye-right-slit": 0.45, "mouth-compression": 0.3},
    "olhos_arregalados": {"eye-left-opened-up": 1.0, "eye-right-opened-up": 1.0},
}

ESCALA = 0.1  # unidades MakeHuman (dm) -> metros


def _hex(c):
    c = c.lstrip("#")
    s = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in s)  # sRGB -> linear


def _mh(v):
    """MakeHuman (x, y-up, z) -> Blender (x, -z, y) em metros."""
    v = np.asarray(v, dtype=np.float64)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], axis=-1) * ESCALA


# --------------------------------------------------------------------------- leitura de dados
def ler_obj(caminho):
    vs, faces = [], []
    with open(caminho) as f:
        for ln in f:
            if ln.startswith("v "):
                vs.append([float(x) for x in ln.split()[1:4]])
            elif ln.startswith("f "):
                faces.append([int(t.split("/")[0]) - 1 for t in ln.split()[1:]])
    return _mh(vs), faces


def ler_target(caminho):
    idx, d = [], []
    with gzip.open(caminho, "rt") as f:
        for ln in f:
            p = ln.split()
            if len(p) == 4 and not ln.startswith("#"):
                idx.append(int(p[0]))
                d.append([float(x) for x in p[1:]])
    return np.array(idx, dtype=np.int64), _mh(d) if d else np.zeros((0, 3))


def _interp(valor, pontos):
    """pontos: [(nome, posicao)] ordenados; devolve [(nome, peso)]."""
    for (n0, p0), (n1, p1) in zip(pontos, pontos[1:]):
        if p0 <= valor <= p1:
            t = (valor - p0) / (p1 - p0)
            return [(n, w) for n, w in ((n0, 1 - t), (n1, t)) if w > 1e-4]
    return [(pontos[-1][0], 1.0)] if valor > pontos[-1][1] else [(pontos[0][0], 1.0)]


def macro_targets(macro, raca):
    """Combinação de targets macro (mesma lógica de pesos do MakeHuman)."""
    g = macro["genero"]
    gen = [(n, w) for n, w in (("female", 1 - g), ("male", g)) if w > 1e-4]
    anos = macro["idade"]
    a = 0.1875 + (anos - 11) / (25 - 11) * (0.5 - 0.1875) if anos < 25 else 0.5 + (anos - 25) / (90 - 25) * 0.5
    ida = _interp(a, [("baby", 0.0), ("child", 0.1875), ("young", 0.5), ("old", 1.0)])
    mus = _interp(macro["musculo"], [("minmuscle", 0), ("averagemuscle", 0.5), ("maxmuscle", 1)])
    pes = _interp(macro["peso"], [("minweight", 0), ("averageweight", 0.5), ("maxweight", 1)])
    out = {}
    for gn, gw in gen:
        for an, aw in ida:
            for mn, mw in mus:
                for pn, pw in pes:
                    base = gw * aw * mw * pw
                    out[f"macrodetails/universal-{gn}-{an}-{mn}-{pn}.target.gz"] = base
                    h = macro["altura"]
                    if abs(h - 0.5) > 1e-3:
                        lado = "maxheight" if h > 0.5 else "minheight"
                        out[f"macrodetails/height/{gn}-{an}-{mn}-{pn}-{lado}.target.gz"] = base * abs(h - 0.5) * 2
                    p = macro["proporcao"]
                    if abs(p - 0.5) > 1e-3:
                        lado = "idealproportions" if p > 0.5 else "uncommonproportions"
                        out[f"macrodetails/proportions/{gn}-{an}-{mn}-{pn}-{lado}.target.gz"] = base * abs(p - 0.5) * 2
            for rn, rw in raca.items():
                out[f"macrodetails/{rn}-{gn}-{an}.target.gz"] = out.get(f"macrodetails/{rn}-{gn}-{an}.target.gz", 0) + gw * aw * rw
    return out


# --------------------------------------------------------------------------- construção
def _grupos(data):
    with open(os.path.join(data, "mesh_metadata", "basemesh_vertex_groups.json")) as f:
        g = json.load(f)
    return {k: np.concatenate([np.arange(a, b + 1) for a, b in v]) for k, v in g.items()}


_pesos_cache = {}


def _pesos(data):
    with open(os.path.join(data, "rigs", "standard", "weights.default.json")) as f:
        _pesos_cache["w"] = json.load(f)["weights"]
    return _pesos_cache["w"]


def _normais(V, faces):
    n = np.zeros_like(V)
    for fc in faces:
        p = V[fc]
        fn = np.cross(p[1] - p[0], p[2] - p[0])
        if len(fc) == 4:
            fn += np.cross(p[2] - p[0], p[3] - p[0])
        n[fc] += fn
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    ln[ln == 0] = 1
    return n / ln


def construir_personagem(espec, data, nome="PERSONAGEM", colecao=None):
    V0, faces = ler_obj(os.path.join(data, "3dobjs", "base.obj"))
    grupos = _grupos(data)
    N = len(V0)

    # 1) forma do corpo: macro + rosto
    V = V0.copy()
    alvos = macro_targets(espec["macro"], espec["raca"])
    alvos.update({k: v for k, v in espec.get("rosto", {}).items()})
    for rel, w in alvos.items():
        if w < 1e-4:
            continue
        cam = os.path.join(data, "targets", rel)
        if not os.path.exists(cam):
            print(f"[humano] target não encontrado: {rel}")
            continue
        i, d = ler_target(cam)
        V[i] += d * w

    # 2) pesos do rig por vértice (dominante) para recortar roupa
    pesos = _pesos(data)
    ossos = list(pesos)
    W = np.zeros((N, len(ossos)), dtype=np.float32)
    for bi, b in enumerate(ossos):
        for vi, w in pesos[b]:
            W[vi, bi] = w
    dom = np.array(ossos, dtype=object)[W.argmax(1)]

    corpo = set(grupos["body"].tolist())
    faces_corpo = [fc for fc in faces if all(v in corpo for v in fc)]
    Nn = _normais(V, faces_corpo)

    def regiao(fc, prefixos):
        return sum(1 for v in fc if dom[v].startswith(prefixos)) >= len(fc) - 1

    z = V[:, 2]
    altura = z[grupos["body"]].max() - z[grupos["body"]].min()
    zmin = z[grupos["body"]].min()
    V[:] -= np.array([0, 0, zmin])  # pés no chão (z=0)
    altura0 = altura
    if espec.get("altura_m"):
        V *= espec["altura_m"] / altura       # escala uniforme para a altura da ficha
        altura = espec["altura_m"]
    z = V[:, 2]
    Nn = _normais(V, faces_corpo)

    tipo_camisa = espec.get("camisa", "manga_longa")
    tronco = ("spine", "clavicle", "shoulder", "breast", "upperarm")
    if tipo_camisa in ("manga_longa", "blazer"):
        tronco += ("lowerarm",)
    elif tipo_camisa == "manga_dobrada":
        tronco += ("lowerarm01",)
    pernas = ("pelvis", "upperleg", "lowerleg", "root")
    pes_ = ("foot", "toe")

    # cintura: separa camisa x calça pela altura (camisa por dentro da calça)
    cintura = zmin * 0 + 0.585 * altura
    mats = {"pele": 0, "camisa": 1, "calca": 2, "sapato": 3, "cabelo": 4, "branco_olho": 5,
            "iris": 6, "pupila": 7, "sobrancelha": 8, "cilios": 9, "dentes": 10, "blusa": 11, "relogio": 12, "labios": 13}

    # ---------------------------------------------------------------- vértices de saída
    # Cada vértice de saída tem: fonte (vértice da malha base: pesos e expressões) e posição própria.
    out_src, out_pos, faces_out, mat_out = [], [], [], []
    cache = {}

    def vert(src, off, tag):
        k = (int(src), tag)
        if k not in cache:
            cache[k] = len(out_src)
            out_src.append(int(src))
            out_pos.append(V[src] + Nv[src] * off)
        return cache[k]

    def face_dup(fc, mat, off, tag):
        faces_out.append([vert(v, off, tag) for v in fc])
        mat_out.append(mat)

    def face_livre(pos_src, mat):
        """pos_src: [(posição, fonte)] -> face com vértices novos."""
        ids = []
        for p_, s_ in pos_src:
            out_src.append(int(s_))
            out_pos.append(np.asarray(p_))
            ids.append(len(out_src) - 1)
        faces_out.append(ids)
        mat_out.append(mat)
        return ids

    Nv = np.zeros_like(V)
    Nv[grupos["body"]] = Nn[grupos["body"]]

    ol, orr = V[grupos["helper-l-eye"]].mean(0), V[grupos["helper-r-eye"]].mean(0)
    olho_z = (ol[2] + orr[2]) / 2
    olho_y = (ol[1] + orr[1]) / 2
    dsup, dinf = V[grupos["helper-upper-teeth"]], V[grupos["helper-lower-teeth"]]
    boca = np.array([0.0, min(dsup[:, 1].min(), dinf[:, 1].min()), (dsup[:, 2].min() + dinf[:, 2].max()) / 2])
    cab = espec.get("cabelo", "curto")
    torso_ou_quadril = ("spine", "breast", "pelvis", "root", "upperleg")
    off_camisa = 0.011 if tipo_camisa == "blazer" else 0.006
    labio_mat = mats["labios"]

    def lim_cabelo(frente, x):
        # frente: distância atrás do plano dos olhos (m). Retorna altura mínima do cabelo (relativa aos olhos).
        pts = {"curto": ([-0.03, 0.0, 0.03, 0.085, 0.12], [0.050, 0.046, 0.030, 0.026, -0.065]),
               "curto_volume": ([-0.03, 0.0, 0.03, 0.085, 0.12], [0.052, 0.048, 0.030, 0.026, -0.065]),
               "preso": ([-0.03, 0.0, 0.03, 0.06, 0.085, 0.12], [0.050, 0.046, 0.012, 0.004, 0.02, -0.055]),
               "cacheado": ([-0.03, 0.0, 0.03, 0.085, 0.12], [0.050, 0.044, 0.022, 0.0, -0.085]),
               "medio": ([-0.03, -0.005, 0.02, 0.06, 0.12], [0.050, 0.044, -0.03, -0.085, -0.10])}[cab]
        return float(np.interp(frente, *pts))

    z_decote = olho_z - 0.33
    cabeca_pref = ("head", "jaw", "special", "oris", "oculi", "orbic", "levator", "temp", "risor", "eye", "tongue")
    for fc in faces_corpo:
        c = V[fc].mean(0)
        zc = c[2]
        cabeca = regiao(fc, cabeca_pref)
        pescoco = regiao(fc, ("neck",))
        if cabeca or pescoco:
            frente = c[1] - olho_y
            dz = zc - olho_z
            if dz > lim_cabelo(frente, c[0]) and (cabeca or frente > 0.06):
                n = Nn[fc].mean(0)
                off = 0.007 + (0.006 if cab in ("medio", "preso") else 0.0)
                vol = 0.010 * max(0, n[2]) if cab in ("curto_volume", "preso") else 0.0
                face_dup(fc, mats["cabelo"], off + vol, "cab")
            elif (abs(c[0]) < 0.023 * math.sqrt(max(0.0, 1 - ((zc - boca[2]) / 0.0095) ** 2))
                  and c[1] < boca[1] + 0.004):
                face_dup(fc, labio_mat, 0.0, "pele")
            else:
                face_dup(fc, mats["pele"], 0.0, "pele")
        elif regiao(fc, pes_) or (regiao(fc, ("lowerleg",)) and zc < 0.06 * altura):
            continue      # pé fica dentro do sapato (objeto rígido preso ao osso do pé)
        elif (regiao(fc, torso_ou_quadril + ("lowerleg", "foot")) and zc < cintura) or zc < 0.2 * altura:
            face_dup(fc, mats["calca"], 0.006, "cal")
        elif regiao(fc, tronco + torso_ou_quadril) and zc >= cintura - 0.01 * altura:
            mat = mats["camisa"]
            if tipo_camisa == "blazer" and c[1] < olho_y + 0.05 and abs(c[0]) < max(0.0, (zc - z_decote) * 0.55):
                face_dup(fc, mats["blusa"], 0.005, "blu")   # decote em V do blazer mostrando a blusa
                continue
            face_dup(fc, mat, off_camisa, "cam")
        else:
            face_dup(fc, mats["pele"], 0.0, "pele")

    # olhos, cílios superiores, dentes
    for gname, mat in (("helper-l-eye", "branco_olho"), ("helper-r-eye", "branco_olho"),
                       ("helper-l-eyelashes-2", "cilios"), ("helper-r-eyelashes-2", "cilios"),
                       ("helper-upper-teeth", "dentes"), ("helper-lower-teeth", "dentes")):
        gs = set(grupos[gname].tolist())
        cen = V[grupos[gname]].mean(0)
        for fc in faces:
            if all(v in gs for v in fc):
                m = mats[mat]
                if mat == "branco_olho":
                    d = V[fc].mean(0) - cen
                    d /= np.linalg.norm(d) + 1e-9
                    ang = math.degrees(math.acos(max(-1, min(1, -d[1]))))
                    m = mats["pupila"] if ang < 10 else mats["iris"] if ang < 23 else m
                face_dup(fc, m, 0.0, gname)

    # sobrancelhas: fita curva projetada na pele (raio de frente)
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([Vector(v) for v in V], faces_corpo)
    sob = espec.get("sobrancelha", {"grossura": 0.0062, "arco": 0.005})
    for sinal, ce in ((1, ol), (-1, orr)):
        tira = []
        for i in range(13):
            t = i / 12
            x = ce[0] + sinal * (-0.020 + 0.040 * t)
            zc_ = ce[2] + 0.0175 + sob["arco"] * math.sin(math.pi * min(1, t * 1.15)) - 0.006 * t
            larg = sob["grossura"] * (1 - 0.55 * t) * (0.75 + 0.25 * math.sin(math.pi * min(1, t * 3)))
            par = []
            for dz_ in (-larg / 2, larg / 2):
                hit = bvh.ray_cast(Vector((x, ce[1] - 0.12, zc_ + dz_)), Vector((0, 1, 0)))
                if hit[0] is None:
                    par = None
                    break
                fi = hit[2]
                srcv = min(faces_corpo[fi], key=lambda v: np.linalg.norm(V[v] - np.array(hit[0])))
                par.append((np.array(hit[0]) + np.array(hit[1]) * 0.0012, srcv))
            if par:
                tira.append(par)
        for p0, p1 in zip(tira, tira[1:]):
            face_livre([p0[0], p0[1], p1[1], p1[0]] if sinal > 0 else [p0[0], p1[0], p1[1], p0[1]], mats["sobrancelha"])

    P = np.array(out_pos)
    src = np.array(out_src)
    F = faces_out

    # suavização: sapatos (tira os dedos) e contorno do cabelo (tira o serrilhado)
    vmat = np.full(len(P), -1)
    for fc, m in zip(F, mat_out):
        vmat[fc] = m
    viz = [set() for _ in range(len(P))]
    arestas = {}
    for fc in F:
        for a_, b_ in zip(fc, fc[1:] + fc[:1]):
            viz[a_].add(b_); viz[b_].add(a_)
            k = (min(a_, b_), max(a_, b_))
            arestas[k] = arestas.get(k, 0) + 1
    P0 = P.copy()
    sap = np.nonzero(vmat == mats["sapato"])[0]
    for _ in range(80):
        Q = P.copy()
        for v in sap:
            nb = [u for u in viz[v] if vmat[u] == mats["sapato"]]
            if nb:
                Q[v] = P[v] * 0.3 + P[nb].mean(0) * 0.7
        P = Q
    P[sap, 2] = np.maximum(P[sap, 2], 0.0)
    # bordas de cabelo e roupa: suavizar o serrilhado das faces
    m_borda = {mats[k] for k in ("cabelo", "camisa", "calca", "sapato", "blusa")}
    borda = {v for (a_, b_), n_ in arestas.items() if n_ == 1 for v in (a_, b_) if vmat[v] in m_borda}
    # fronteira camisa/blusa (mesma casca): vértices com vizinhos dos dois materiais
    for _ in range(14):
        Q = P.copy()
        for v in borda:
            nb = [u for u in viz[v] if u in borda and vmat[u] == vmat[v]]
            if len(nb) == 2:
                Q[v] = P[v] * 0.5 + P[nb].mean(0) * 0.5
        P = Q
    for v in borda:   # a borda encosta na pele (sem fresta)
        if vmat[v] == mats["cabelo"]:
            P[v] -= Nv[src[v]] * 0.004
    if espec.get("cabelo") == "cacheado":   # volume irregular de cachos
        cab_v = np.nonzero(vmat == mats["cabelo"])[0]
        rng = np.random.default_rng(7)
        fase = rng.uniform(0, 6.28, 3)
        for v in cab_v:
            if v in borda:
                continue
            q = P[v] * 90
            ruido = (math.sin(q[0] + fase[0]) * math.sin(q[1] * 1.3 + fase[1]) * math.sin(q[2] * 0.9 + fase[2]))
            P[v] += Nv[src[v]] * (0.022 + 0.006 * ruido)
    ajuste = P - P0

    me = bpy.data.meshes.new(nome)
    me.from_pydata(P.tolist(), [], F)
    me.update()
    for p_, m in zip(me.polygons, mat_out):
        p_.material_index = m
        p_.use_smooth = True
    # sobrancelhas sem encolher na subdivisão
    cr = me.attributes.get("crease_edge") or me.attributes.new("crease_edge", "FLOAT", "EDGE")
    sob_v = set(v for fc, m in zip(F, mat_out) if m == mats["sobrancelha"] for v in fc)
    for e in me.edges:
        if e.vertices[0] in sob_v and e.vertices[1] in sob_v:
            cr.data[e.index].value = 1.0
    obj = bpy.data.objects.new(nome, me)
    (colecao or bpy.context.scene.collection).objects.link(obj)

    # 4) materiais (pele com sombra mais suave)
    from toon import material_toon
    c = espec["cores"]
    tabela = [("pele", c["pele"], 0.74), ("camisa", c["camisa"], 0.58), ("calca", c["calca"], 0.6),
              ("sapato", c["sapato"], 0.6), ("cabelo", c["cabelo"], 0.62), ("branco_olho", "#F2EEE8", 0.86),
              ("iris", c["olhos"], 0.8), ("pupila", "#0B0908", 1.0), ("sobrancelha", c["sobrancelha"], 0.9),
              ("cilios", "#1A1310", 1.0), ("dentes", "#EDE6DA", 0.85), ("blusa", c.get("blusa", c["camisa"]), 0.7),
              ("relogio", "#8C8C8C", 0.6), ("labios", c.get("labios", c["pele"]), 0.74)]
    for n, cor, fs in tabela:
        lin = _hex(cor)
        sombra = tuple(x * fs for x in lin)
        meia = tuple(x * (fs + (1 - fs) * 0.55) for x in lin)
        obj.data.materials.append(material_toon(f"{nome}_{n}", lin, cor_sombra=sombra, cor_meia=meia))

    # 5) shape keys de expressão (mesmo deslocamento da fonte)
    obj.shape_key_add(name="Basis")
    unidades = os.path.join(data, "targets", "expression", "units", "caucasian")
    for ex, comp in EXPRESSOES.items():
        D = np.zeros_like(V)
        for u, w in comp.items():
            i, d = ler_target(os.path.join(unidades, u + ".target.gz"))
            D[i] += d * w * (espec["altura_m"] / altura0 if espec.get("altura_m") else 1.0)
        sk = obj.shape_key_add(name=ex)
        sk.data.foreach_set("co", (P + D[src]).astype(np.float32).ravel())
        sk.value = 0.0
    uniq_src = src

    # 6) armature a partir de rig.default.json (articulações = centro dos cubos de junta)
    with open(os.path.join(data, "rigs", "standard", "rig.default.json")) as f:
        rigj = json.load(f)

    def pos(spec):
        s = spec["strategy"]
        if s == "CUBE":
            return V[grupos[spec["cube_name"]]].mean(0)
        if s == "VERTEX":
            return V[spec["vertex_index"]]
        return V[spec["vertex_indices"]].mean(0)

    arm = bpy.data.armatures.new(nome + "_rig")
    rig = bpy.data.objects.new(nome + "_rig", arm)
    (colecao or bpy.context.scene.collection).objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for bn, b in rigj.items():
        eb = arm.edit_bones.new(bn)
        eb.head = Vector(pos(b["head"]))
        eb.tail = Vector(pos(b["tail"]))
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + Vector((0, 0, 0.01))
        eb.roll = b.get("roll", 0.0)
    for bn, b in rigj.items():
        if b.get("parent"):
            arm.edit_bones[bn].parent = arm.edit_bones[b["parent"]]
            arm.edit_bones[bn].use_connect = b.get("use_connect", False)
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"

    # 7) pesos
    for b in ossos:
        vg = obj.vertex_groups.new(name=b)
        col = W[uniq_src, ossos.index(b)]
        nz = np.nonzero(col > 1e-4)[0]
        for vi in nz:
            vg.add([int(vi)], float(col[vi]), "REPLACE")
    obj.parent = rig
    md = obj.modifiers.new("Armature", "ARMATURE")
    md.object = rig

    # 8) grupo "outline": espessura relativa (0 = sem contorno). Rosto mais fino que o corpo.
    vg = obj.vertex_groups.new(name="outline")
    sem = {mats[k] for k in ("branco_olho", "iris", "pupila", "cilios", "dentes", "sobrancelha", "labios")}
    peso_v = np.ones(len(P))
    for p_ in me.polygons:
        if p_.material_index in sem:
            peso_v[list(p_.vertices)] = 0.0
    cabeca_v = np.array([str(dom[s_]).startswith(cabeca_pref) for s_ in src])
    peso_v = np.where(cabeca_v & (peso_v > 0) & (vmat != mats["cabelo"]), 0.45, peso_v)
    for w_ in np.unique(peso_v):
        vg.add([int(i) for i in np.nonzero(peso_v == w_)[0]], float(w_), "REPLACE")

    obj["altura_m"] = float(altura)
    rig["personagem"] = nome
    acessorios(rig, obj, espec, nome, V, grupos, colecao)
    return rig, obj


def _anexar_osso(o, rig, osso):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = "BONE"
    o.parent_bone = osso
    bpy.context.view_layer.update()
    o.matrix_world = mw


def acessorios(rig, obj, espec, nome, V, grupos, colecao=None):
    """Coque (cabelo preso) e relógio de pulso, presos aos ossos."""
    col = colecao or bpy.context.scene.collection
    mats = {m.name.split("_", 1)[1]: m for m in obj.data.materials}
    bpy.context.view_layer.update()
    # sapatos: casco convexo do pé (+ folga), suavizado; rígido no osso do pé
    pesos = _pesos_cache.get("w")
    for s_ in "LR":
        idx = [vi for vi, w in pesos[f"foot.{s_}"] if w > 0.3] + [vi for b in pesos if b.startswith("toe") and b.endswith(s_) for vi, w in pesos[b] if w > 0.3]
        pts = V[np.array(sorted(set(idx)))]
        pts = pts[pts[:, 2] < 0.125]
        if len(pts) < 10:
            continue
        cen = pts.mean(0)
        me = bpy.data.meshes.new(f"{nome}_sapato_{s_}")
        bm = bmesh.new()
        for p_ in pts:
            d = p_ - cen
            d[2] *= 0.6
            q = p_ + d / (np.linalg.norm(d) + 1e-9) * 0.008
            bm.verts.new(q)
        bmesh.ops.convex_hull(bm, input=bm.verts[:])
        for v in bm.verts:
            v.co.z = max(v.co.z, 0.0)
        bm.to_mesh(me); bm.free()
        for p_ in me.polygons:
            p_.use_smooth = True
        o = bpy.data.objects.new(f"{nome}_sapato_{s_}", me)
        col.objects.link(o)
        o.location = rig.location
        o.data.materials.append(mats["sapato"])
        sd = o.modifiers.new("Subdiv", "SUBSURF"); sd.levels = 1; sd.render_levels = 2
        _anexar_osso(o, rig, f"foot.{s_}")
        o["outline"] = True
    if espec.get("cabelo") == "preso":
        topo = V[grupos["body"]][:, 2].max()
        cab_y = V[grupos["body"]][:, 1].max()           # nuca (parte de trás)
        ce = np.array([0.0, cab_y + 0.012, topo - 0.075])
        me = bpy.data.meshes.new(nome + "_coque")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=0.042)
        for v in bm.verts:   # coque achatado com leve torção
            v.co.x *= 1.15; v.co.y *= 0.8; v.co.z *= 0.85
        bm.to_mesh(me); bm.free()
        for p_ in me.polygons:
            p_.use_smooth = True
        o = bpy.data.objects.new(nome + "_coque", me)
        col.objects.link(o)
        o.location = Vector(ce) + rig.location
        o.data.materials.append(mats["cabelo"])
        sd = o.modifiers.new("Subdiv", "SUBSURF"); sd.levels = 0; sd.render_levels = 1
        _anexar_osso(o, rig, "head")
        o["outline"] = True
    if espec.get("relogio"):
        s = espec["relogio"]
        pb = rig.data.bones[f"lowerarm02.{s}"]
        cab = rig.matrix_world @ pb.tail_local
        eixo = (pb.tail_local - pb.head_local).normalized()
        me = bpy.data.meshes.new(nome + "_relogio")
        bm = bmesh.new()
        # pulseira: anel elíptico; mostrador: cilindro achatado em cima (lado do dorso da mão)
        ws = V[grupos["body"]]
        pts = ws[np.linalg.norm(ws - np.array(pb.tail_local) + eixo * 0.035, axis=1) < 0.045]
        r = 0.031 if len(pts) == 0 else float(np.percentile(np.linalg.norm(
            (pts - np.array(pb.tail_local)) - np.outer((pts - np.array(pb.tail_local)) @ np.array(eixo), eixo), axis=1), 70)) + 0.004
        bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=r, radius2=r, depth=0.018)
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.016, radius2=0.016, depth=0.006)
        for v in res["verts"]:
            v.co.x += r + 0.002
        bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(nome + "_relogio", me)
        col.objects.link(o)
        o.data.materials.append(mats["relogio"])
        rot = Vector((0, 0, 1)).rotation_difference(eixo)
        o.matrix_world = Matrix.Translation(cab - eixo * 0.035) @ rot.to_matrix().to_4x4()
        # mostrador para cima (dorso do pulso = +Z na pose de repouso A)
        _anexar_osso(o, rig, f"lowerarm02.{s}")
        o["outline"] = True


def outline_personagem(obj, espessura=0.0035, subdiv=1):
    """Subdivisão (render) + contorno de casca invertida com espessura por grupo 'outline'."""
    from toon import aplicar_outline
    if subdiv and "Subdiv" not in obj.modifiers:
        sd = obj.modifiers.new("Subdiv", "SUBSURF")
        sd.levels = 0
        sd.render_levels = subdiv
    aplicar_outline(obj, espessura)
    obj.modifiers["OUTLINE"].vertex_group = "outline"
    obj.modifiers["OUTLINE"].thickness_vertex_group = 0.0
    for o in bpy.data.objects:
        if o.get("outline") and o.parent == obj.parent:
            aplicar_outline(o, espessura * 0.7)
