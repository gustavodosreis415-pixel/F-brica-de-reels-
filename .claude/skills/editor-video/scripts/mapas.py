"""Mapas animados para videos de geografía (lo usa editor.py).

Una escena con "mapa" se dibuja cuadro por cuadro:
  - la cámara viaja/hace zoom de una caja a otra (escala logarítmica, como un vuelo)
  - países que se pintan con fundido
  - puntos que aparecen con rebote y un pulso
  - rutas que se dibujan de a poco, con flecha en la punta
  - un país que se arrastra a otro lugar mostrando su tamaño real (comparación de tamaño)
Solo usa Pillow y numpy. Datos: Natural Earth (países, admin 0).
"""
import json
import math
import os
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_{e}_admin_0_countries.geojson"
CAMPOS = ("NAME", "ADMIN", "BRK_A3", "BRK_NAME", "NAME_LONG", "NAME_ES", "NAME_PT", "NAME_EN", "ISO_A3", "ADM0_A3", "SOVEREIGNT")

PALETA = {
    "mar": "#16324F",
    "mar_sombra": "#0E2236",
    "tierra": "#E8DFC8",
    "borde": "#6B5E4A",
    "resalte": "#E63946",
    "punto": "#FFD60A",
    "ruta": "#FFD60A",
    "texto": "#FFFFFF",
}


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def suave(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def rebote(t):
    """ease-out-back: pasa un poco y vuelve (para que los puntos 'salten')."""
    t = max(0.0, min(1.0, t))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2


def merc_y(lat):
    lat = np.clip(lat, -85.0, 85.0)
    return np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def merc_y1(lat):
    return float(merc_y(np.array([lat]))[0])


# ---------------------------------------------------------------- datos

_GEO = {}


def ruta_datos(dir_datos, escala):
    return os.path.join(dir_datos, f"ne_{escala}_paises.geojson")


def cargar(dir_datos, escala):
    clave = (dir_datos, escala)
    if clave in _GEO:
        return _GEO[clave]
    ruta = ruta_datos(dir_datos, escala)
    if not os.path.exists(ruta):
        os.makedirs(dir_datos, exist_ok=True)
        url = NE_URL.format(e=escala)
        print("bajando", url, flush=True)
        try:
            urllib.request.urlretrieve(url, ruta)
        except Exception as ex:
            raise SystemExit(f"No pude bajar {url} ({ex}). Pedile al usuario ese archivo y guardalo como {ruta}")
    with open(ruta, encoding="utf-8") as f:
        gj = json.load(f)
    # zonas extra (disputadas, regiones, provincias): cualquier datos/extra*.geojson se dibuja encima
    import glob
    for extra in sorted(glob.glob(os.path.join(dir_datos, "extra*.geojson"))):
        with open(extra, encoding="utf-8") as f:
            nuevas = json.load(f)["features"]
        for ft in nuevas:
            ft["_extra"] = True
        gj["features"] = gj["features"] + nuevas
    feats = []
    for ft in gj["features"]:
        g = ft["geometry"]
        if not g:
            continue
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        props = ft.get("properties", {})
        nombres = {str(props.get(c, "")).strip().lower() for c in CAMPOS} - {"", "none", "-99"}
        anillos_ll, anillos_xy = [], []
        bx0 = by0 = 1e9
        bx1 = by1 = -1e9
        for p in polys:
            rl, rx = [], []
            for anillo in p:
                a = np.asarray(anillo, dtype=np.float64)[:, :2]
                xy = np.column_stack([np.radians(a[:, 0]), merc_y(a[:, 1])])
                rl.append(a)
                rx.append(xy)
            if rx:
                ext = rx[0]
                bx0, by0 = min(bx0, ext[:, 0].min()), min(by0, ext[:, 1].min())
                bx1, by1 = max(bx1, ext[:, 0].max()), max(by1, ext[:, 1].max())
            anillos_ll.append(rl)
            anillos_xy.append(rx)
        feats.append({"nombres": nombres, "ll": anillos_ll, "xy": anillos_xy, "bbox": (bx0, by0, bx1, by1),
                      "extra": ft.get("_extra", False), "color_idx": props.get("MAPCOLOR7") or 1})
    _GEO[clave] = feats
    return feats


def buscar_pais(feats, nombre):
    n = nombre.strip().lower()
    for f in feats:
        if n in f["nombres"]:
            return f
    return None


def escala_auto(ancho_grados):
    if ancho_grados > 70:
        return "110m"
    if ancho_grados > 14:
        return "50m"
    return "10m"


# ---------------------------------------------------------------- cámara

def caja_a_vista(caja, W, H):
    """caja = [lon_min, lat_min, lon_max, lat_max] -> (cx, cy, ancho) en unidades Mercator, con la proporción del video."""
    lon0, lat0, lon1, lat1 = caja
    x0, x1 = math.radians(lon0), math.radians(lon1)
    y0, y1 = merc_y1(lat0), merc_y1(lat1)
    w, h = x1 - x0, y1 - y0
    if w / h < W / H:
        w = h * W / H
    return ((x0 + x1) / 2, (y0 + y1) / 2, w)


def vista_en(m, t_s, dur, W, H):
    desde = caja_a_vista(m.get("desde") or m["hasta"], W, H)
    hasta = caja_a_vista(m.get("hasta") or m["desde"], W, H)
    ini, fin = m.get("mover", [0, dur])
    e = suave((t_s - ini) / max(0.01, fin - ini))
    cx = desde[0] + (hasta[0] - desde[0]) * e
    cy = desde[1] + (hasta[1] - desde[1]) * e
    w = math.exp(math.log(desde[2]) + (math.log(hasta[2]) - math.log(desde[2])) * e)
    return cx, cy, w


# ---------------------------------------------------------------- dibujo

def _fuente(ruta, tam):
    try:
        return ImageFont.truetype(ruta, tam) if ruta else ImageFont.load_default(size=tam)
    except Exception:
        return ImageFont.load_default(size=tam)


def _mezcla(c1, c2, a):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * a) for i in range(3))


def mover_pais(anillos_ll, desde_ll, hacia_ll):
    """Traslada un país conservando su tamaño real (aprox. en km)."""
    lon_c, lat_c = desde_ll
    lon_t, lat_t = hacia_ll
    out = []
    for poli in anillos_ll:
        rp = []
        for a in poli:
            dx = (a[:, 0] - lon_c) * 111.32 * np.cos(np.radians(a[:, 1]))
            dy = (a[:, 1] - lat_c) * 110.57
            lat = lat_t + dy / 110.57
            lon = lon_t + dx / (111.32 * np.cos(np.radians(np.clip(lat, -89, 89))))
            rp.append(np.column_stack([np.radians(lon), merc_y(lat)]))
        out.append(rp)
    return out


def centro_pais(f):
    """Centro aproximado (lon, lat) del polígono más grande."""
    mejor = max((p[0] for p in f["ll"]), key=lambda a: len(a))
    return float(mejor[:, 0].mean()), float(mejor[:, 1].mean())


def cuadro(m, t_s, dur, W, H, dir_datos, fuente_ruta=None, S=2):
    pal = dict(PALETA)
    pal.update(m.get("colores", {}))
    mar, tierra, borde = hexrgb(pal["mar"]), hexrgb(pal["tierra"]), hexrgb(pal["borde"])
    cx, cy, w = vista_en(m, t_s, dur, W, H)
    h = w * H / W
    escala = m.get("escala", "auto")
    if escala == "auto":
        escala = escala_auto(math.degrees(w))
    feats = cargar(dir_datos, escala)
    Ws, Hs = W * S, H * S
    k = Ws / w
    x0, ytop = cx - w / 2, cy + h / 2

    def px(xy):
        return np.column_stack([(xy[:, 0] - x0) * k, (ytop - xy[:, 1]) * k])

    def visible(b):
        return not (b[2] < x0 or b[0] > x0 + w or b[3] < ytop - h or b[1] > ytop)

    def ll_a_px(lon, lat):
        return ((math.radians(lon) - x0) * k, (ytop - merc_y1(lat)) * k)

    # países resaltados: nombre -> (color, alfa)
    res = []  # (nombre, color, alfa); el último de la lista manda
    for r in m.get("resaltar", []):
        if isinstance(r, str):
            r = {"pais": r}
        a = suave((t_s - r.get("desde", 0)) / r.get("fundido", 0.4))
        if r.get("hasta") is not None:
            a *= 1 - suave((t_s - r["hasta"]) / r.get("fundido", 0.4))
        if a > 0:
            res.append((r["pais"].strip().lower(), hexrgb(r.get("color", pal["resalte"])), a))

    img = Image.new("RGB", (Ws, Hs), mar)
    d = ImageDraw.Draw(img)
    # sombra suave de la tierra (barata: a 1/4 de resolución)
    q = 4
    sombra = Image.new("L", (Ws // q, Hs // q), 0)
    ds = ImageDraw.Draw(sombra)
    lista = [f for f in feats if visible(f["bbox"])]
    off = 5 * S / q
    for f in lista:
        for poli in f["xy"]:
            p = px(poli[0]) / q
            if len(p) > 2:
                ds.polygon([(x + off, y + off * 1.4) for x, y in p], fill=150)
    sombra = sombra.filter(ImageFilter.GaussianBlur(3)).resize((Ws, Hs), Image.BILINEAR)
    img = Image.composite(Image.new("RGB", (Ws, Hs), hexrgb(pal["mar_sombra"])), img, sombra)
    d = ImageDraw.Draw(img)
    gros = max(1, int(m.get("grosor_borde", 1.4) * S))
    for f in lista:
        color = tierra
        for n, col_r, alfa in reversed(res):
            if n in f["nombres"]:
                # ignorar códigos compartidos: una zona extra con ADM0_A3 de un país no toma el color del país
                if f["extra"] and len(n) == 3:
                    continue
                color = _mezcla(tierra, col_r, alfa)
                break
        for poli in f["xy"]:
            ext = px(poli[0])
            if len(ext) < 3:
                continue
            pts = [tuple(p) for p in ext]
            d.polygon(pts, fill=color)
            for hueco in poli[1:]:
                d.polygon([tuple(p) for p in px(hueco)], fill=mar)
            d.line(pts + [pts[0]], fill=borde, width=gros)

    capa = Image.new("RGBA", (Ws, Hs), (0, 0, 0, 0))
    dc = ImageDraw.Draw(capa)

    # comparación de tamaño: un país se arrastra a otro lugar
    for c in m.get("superponer", []):
        fp = buscar_pais(feats, c["pais"]) or buscar_pais(cargar(dir_datos, "10m"), c["pais"])
        if not fp:
            continue
        a = suave((t_s - c.get("desde", 0)) / 0.3)
        if a <= 0:
            continue
        origen = c.get("origen") or list(centro_pais(fp))
        e = suave((t_s - c.get("desde", 0) - 0.3) / c.get("duracion", 1.5))
        lon = origen[0] + (c["a"][0] - origen[0]) * e
        lat = origen[1] + (c["a"][1] - origen[1]) * e
        col = hexrgb(c.get("color", pal["punto"]))
        for poli in mover_pais(fp["ll"], centro_pais(fp), (lon, lat)):
            pts = [tuple(p) for p in px(poli[0])]
            if len(pts) > 2:
                dc.polygon(pts, fill=col + (int(195 * a),))
                dc.line(pts + [pts[0]], fill=col + (int(255 * a),), width=3 * S)

    # rutas que se dibujan
    for r in m.get("rutas", []):
        ini, fin = r.get("desde", 0), r.get("hasta", r.get("desde", 0) + 1.5)
        prog = suave((t_s - ini) / max(0.01, fin - ini))
        if prog <= 0:
            continue
        pts_ll = r["puntos"]
        dens = []
        for (a1, b1), (a2, b2) in zip(pts_ll[:-1], pts_ll[1:]):
            for i in range(20):
                s = i / 20
                dens.append(ll_a_px(a1 + (a2 - a1) * s, b1 + (b2 - b1) * s))
        dens.append(ll_a_px(*pts_ll[-1]))
        seg = [math.dist(dens[i], dens[i + 1]) for i in range(len(dens) - 1)]
        total = sum(seg) or 1
        objetivo = total * prog
        usado, linea = 0.0, [dens[0]]
        for i, L in enumerate(seg):
            if usado + L >= objetivo:
                f = (objetivo - usado) / L if L else 0
                linea.append((dens[i][0] + (dens[i + 1][0] - dens[i][0]) * f,
                              dens[i][1] + (dens[i + 1][1] - dens[i][1]) * f))
                break
            usado += L
            linea.append(dens[i + 1])
        col = hexrgb(r.get("color", pal["ruta"]))
        ancho = int(r.get("ancho", 7) * S)
        if r.get("punteada"):
            paso = 0
            for i in range(len(linea) - 1):
                if (paso // 3) % 2 == 0:
                    dc.line([linea[i], linea[i + 1]], fill=col + (255,), width=ancho)
                paso += 1
        else:
            dc.line(linea, fill=(0, 0, 0, 90), width=ancho + 4 * S, joint="curve")
            dc.line(linea, fill=col + (255,), width=ancho, joint="curve")
        if r.get("flecha", True) and len(linea) > 1:
            (xa, ya), (xb, yb) = linea[-2], linea[-1]
            ang = math.atan2(yb - ya, xb - xa)
            L = ancho * 3
            tri = [(xb + math.cos(ang) * L * 0.6, yb + math.sin(ang) * L * 0.6),
                   (xb + math.cos(ang + 2.4) * L, yb + math.sin(ang + 2.4) * L),
                   (xb + math.cos(ang - 2.4) * L, yb + math.sin(ang - 2.4) * L)]
            dc.polygon(tri, fill=col + (255,))

    # puntos con rebote, pulso y nombre
    for p in m.get("puntos", []):
        edad = t_s - p.get("desde", 0)
        if edad < 0:
            continue
        x, y = ll_a_px(p["lon"], p["lat"])
        s = rebote(edad / 0.35)
        r = 15 * S * s
        col = hexrgb(p.get("color", pal["punto"]))
        if p.get("pulso", True):
            fase = (edad % 1.4) / 1.4
            rr = 15 * S * (1.2 + 2.8 * fase)
            dc.ellipse([x - rr, y - rr, x + rr, y + rr], outline=col + (int(220 * (1 - fase)),), width=3 * S)
        dc.ellipse([x - r * 1.5, y - r * 1.5, x + r * 1.5, y + r * 1.5], fill=(255, 255, 255, 255))
        dc.ellipse([x - r, y - r, x + r, y + r], fill=col + (255,))
        if p.get("nombre") and edad > 0.15:
            tam = int(p.get("tam", 54) * S * min(1.0, 0.6 + edad / 0.6))
            fnt = _fuente(fuente_ruta, tam)
            lado = p.get("lado", "derecha")
            if lado in ("arriba", "abajo"):
                dy = -15 * S * 2.6 if lado == "arriba" else 15 * S * 2.6
                dc.text((x, y + dy), p["nombre"], font=fnt, anchor="md" if lado == "arriba" else "ma",
                        fill=hexrgb(pal["texto"]) + (255,), stroke_width=5 * S, stroke_fill=(15, 15, 15, 255))
            elif lado == "izquierda":
                dc.text((x - 15 * S * 2.4, y), p["nombre"], font=fnt, anchor="rm", fill=hexrgb(pal["texto"]) + (255,),
                        stroke_width=5 * S, stroke_fill=(15, 15, 15, 255))
            else:
                dc.text((x + 15 * S * 2.4, y), p["nombre"], font=fnt, anchor="lm", fill=hexrgb(pal["texto"]) + (255,),
                        stroke_width=5 * S, stroke_fill=(15, 15, 15, 255))

    # etiquetas fijas sobre el mapa (nombres de países, mares)
    for et in m.get("etiquetas", []):
        if t_s < et.get("desde", 0):
            continue
        a = suave((t_s - et.get("desde", 0)) / 0.3)
        x, y = ll_a_px(et["lon"], et["lat"])
        fnt = _fuente(fuente_ruta, int(et.get("tam", 44) * S))
        col = hexrgb(et.get("color", "#3A3226"))
        dc.text((x, y), et["texto"], font=fnt, anchor="mm", fill=col + (int(255 * a),))

    img = Image.alpha_composite(img.convert("RGBA"), capa).convert("RGB")
    if S > 1:
        img = img.reduce(S)
    return img
