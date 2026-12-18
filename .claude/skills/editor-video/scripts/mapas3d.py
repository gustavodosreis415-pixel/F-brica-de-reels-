"""Mapas 3D con relieve para videos de geografía (estilo por defecto de editor.py).

Cómo se ve:
  - relieve real del terreno (sombreado a partir de datos de elevación) y mar con profundidad
  - países con colores políticos y toda la tierra como una placa apenas elevada
  - el país o zona resaltada sube como un bloque, con paredes y sombra
  - cámara inclinada (perspectiva) sobre la grilla de meridianos y paralelos
  - puntos con etiqueta en cápsula, banderas en mástil, rutas, comparación de tamaño real

Datos (se bajan solos y quedan en datos/):
  - países: Natural Earth (GitHub)
  - elevación: AWS Terrain Tiles (formato terrarium, s3.amazonaws.com)
  - banderas: flag-icons (GitHub, licencia MIT)
Si no se puede bajar la elevación, el mapa sale igual pero sin relieve.
"""
import hashlib
import io
import json
import math
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import mapas as M

TERRENO_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
BANDERA_URL = "https://raw.githubusercontent.com/lipis/flag-icons/main/flags/4x3/{c}.svg"
# Satélite: color de NASA GIBS Blue Marble (dominio público) + textura de Sentinel-2 cloudless 2016 de EOX (CC BY 4.0).
SATELITE_FUENTES = [
    ("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg", "eox", 14),
    ("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/"
     "GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg", "gibs", 8),
]
CREDITO_SATELITE = "Sentinel-2 cloudless – s2maps.eu by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016)"
ANTON_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/anton/Anton-Regular.ttf"

POLITICO = ["#8CC96B", "#C79AD9", "#F0A487", "#E9D46A", "#8DB7E8", "#F2B66D", "#7FCDBE"]
PALETA3D = {
    "mar": "#1E5FAF", "mar_hondo": "#0B2F6B", "mar_costa": "#3E8FDB", "grilla": "#9CC3F0",
    "tierra": "#E8DFC8", "borde": "#2E2A26", "resalte": "#FFC928", "texto": "#FFFFFF",
    "capsula": "#1E1E22", "ruta": "#FFD60A",
}

hexrgb = M.hexrgb
suave = M.suave
TAU = 2 * math.pi


# ---------------------------------------------------------------- descargas

def bajar(url, ruta):
    if os.path.exists(ruta) and os.path.getsize(ruta) > 0:
        return ruta
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    tmp = ruta + ".tmp"
    urllib.request.urlretrieve(url, tmp)
    os.replace(tmp, ruta)
    return ruta


def fuente_titulo(dir_datos):
    ruta = os.path.join(dir_datos, "fuentes", "Anton-Regular.ttf")
    try:
        return bajar(ANTON_URL, ruta)
    except Exception:
        return None


def bandera(dir_datos, codigo, alto):
    """PNG RGBA de la bandera (código ISO de 2 letras) o una imagen local."""
    try:
        if os.path.exists(codigo):
            im = Image.open(codigo).convert("RGBA")
        else:
            c = codigo.lower()
            png = os.path.join(dir_datos, "banderas", f"{c}_{alto}.png")
            if not os.path.exists(png):
                svg = bajar(BANDERA_URL.format(c=c), os.path.join(dir_datos, "banderas", f"{c}.svg"))
                import cairosvg
                cairosvg.svg2png(url=svg, write_to=png, output_height=alto, output_width=int(alto * 4 / 3))
            im = Image.open(png).convert("RGBA")
        return im.resize((int(alto * im.width / im.height), alto), Image.LANCZOS)
    except Exception as ex:
        print("AVISO: no pude conseguir la bandera", codigo, ex)
        return None


# ---------------------------------------------------------------- elevación

def _tile(dir_datos, z, x, y):
    ruta = os.path.join(dir_datos, "terreno", str(z), str(x), f"{y}.png")
    try:
        bajar(TERRENO_URL.format(z=z, x=x, y=y), ruta)
        im = np.asarray(Image.open(ruta).convert("RGB"), dtype=np.float32)
        return (im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256) - 32768
    except Exception:
        return None


def elevacion(dir_datos, bx0, by0, bx1, by1, ancho_px, alto_px):
    """Elevación (m) para una caja Mercator, como array alto_px x ancho_px (o None si no hay datos)."""
    k = ancho_px / (bx1 - bx0)                     # px por radian
    z = int(round(math.log2(max(1e-9, k * TAU / 256))))
    z = max(1, min(11, z))

    def rango(z):
        n = 2 ** z
        tx0 = int(math.floor((bx0 + math.pi) / TAU * n))
        tx1 = int(math.floor((bx1 + math.pi) / TAU * n))
        ty0 = int(math.floor((math.pi - by1) / TAU * n))
        ty1 = int(math.floor((math.pi - by0) / TAU * n))
        return n, max(0, tx0), min(n - 1, tx1), max(0, ty0), min(n - 1, ty1)

    while z > 1:
        n, tx0, tx1, ty0, ty1 = rango(z)
        if (tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 150:
            break
        z -= 1
    n, tx0, tx1, ty0, ty1 = rango(z)
    pedidos = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(16) as ex:
        res = list(ex.map(lambda p: _tile(dir_datos, z, p[0], p[1]), pedidos))
    if any(r is None for r in res):
        return None
    mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), dtype=np.float32)
    for (x, y), r in zip(pedidos, res):
        mos[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = r
    # recortar a la caja pedida
    escala = 256 * n / TAU
    ox = (bx0 + math.pi) * escala - tx0 * 256
    oy = (math.pi - by1) * escala - ty0 * 256
    ex_ = (bx1 + math.pi) * escala - tx0 * 256
    ey = (math.pi - by0) * escala - ty0 * 256
    im = Image.fromarray(mos, mode="F")
    im = im.resize((ancho_px, alto_px), Image.BILINEAR, box=(ox, oy, ex_, ey))
    return np.asarray(im, dtype=np.float32)


def _rango_tiles(bx0, by0, bx1, by1, z):
    n = 2 ** z
    tx0 = int(math.floor((bx0 + math.pi) / TAU * n))
    tx1 = int(math.floor((bx1 + math.pi) / TAU * n))
    ty0 = int(math.floor((math.pi - by1) / TAU * n))
    ty1 = int(math.floor((math.pi - by0) / TAU * n))
    return n, max(0, tx0), min(n - 1, tx1), max(0, ty0), min(n - 1, ty1)


def _capa_tiles(dir_datos, url, nombre, zmax, bbox, ancho_px, alto_px, max_tiles):
    """Mosaico de tiles de una fuente recortado a la caja. Devuelve (imagen, ancho_nativo, alto_nativo, z)."""
    bx0, by0, bx1, by1 = bbox
    k = ancho_px / (bx1 - bx0)
    z = max(1, min(zmax, int(math.ceil(math.log2(max(1e-9, k * TAU / 256)) - 0.25))))
    while z > 1:
        n, tx0, tx1, ty0, ty1 = _rango_tiles(bx0, by0, bx1, by1, z)
        if (tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= max_tiles:
            break
        z -= 1
    n, tx0, tx1, ty0, ty1 = _rango_tiles(bx0, by0, bx1, by1, z)
    pedidos = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]

    def uno(pq):
        x, y = pq
        ruta = os.path.join(dir_datos, "satelite", nombre, str(z), str(x), f"{y}.jpg")
        try:
            bajar(url.format(z=z, x=x, y=y), ruta)
            return Image.open(ruta).convert("RGB")
        except Exception:
            return None
    with ThreadPoolExecutor(24) as ex:
        res = list(ex.map(uno, pedidos))
    if sum(r is None for r in res) > len(res) * 0.02:
        print(f"AVISO: satélite {nombre} incompleto ({sum(r is None for r in res)}/{len(res)} faltan)")
        return None
    mos = Image.new("RGB", ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256), (10, 30, 60))
    for (x, y), r in zip(pedidos, res):
        if r is not None:
            mos.paste(r.resize((256, 256)), ((x - tx0) * 256, (y - ty0) * 256))
    escala = 256 * n / TAU
    box = ((bx0 + math.pi) * escala - tx0 * 256, (math.pi - by1) * escala - ty0 * 256,
           (bx1 + math.pi) * escala - tx0 * 256, (math.pi - by0) * escala - ty0 * 256)
    wn, hn = max(4, int(box[2] - box[0])), max(4, int(box[3] - box[1]))
    return mos.resize((ancho_px, alto_px), Image.BICUBIC, box=box), wn, hn, z


def satelite(dir_datos, bx0, by0, bx1, by1, ancho_px, alto_px, max_tiles=700):
    """Foto satelital (PIL RGB) de una caja Mercator, o None si no se pudo bajar.
    Color natural de NASA Blue Marble (dominio público) + detalle fino de Sentinel-2 cloudless 2016
    (su color propio sale demasiado amarillo, así que solo se usa su textura)."""
    bbox = (bx0, by0, bx1, by1)
    url_d, nom_d, zmax_d = SATELITE_FUENTES[0]
    url_c, nom_c, zmax_c = SATELITE_FUENTES[1]
    color = _capa_tiles(dir_datos, url_c, nom_c, zmax_c, bbox, ancho_px, alto_px, max_tiles)
    detalle = _capa_tiles(dir_datos, url_d, nom_d, zmax_d, bbox, ancho_px, alto_px, max_tiles)
    if color is None:
        return detalle[0] if detalle else None
    col, wn, hn, zc = color
    if detalle is None or detalle[3] <= zc:
        return col
    det = detalle[0]
    # textura = detalle / su propio promedio a la resolución de Blue Marble
    baja = det.resize((wn, hn), Image.BOX).resize((ancho_px, alto_px), Image.BICUBIC)
    out = np.empty((alto_px, ancho_px, 3), np.uint8)
    for y0 in range(0, alto_px, 512):
        y1 = min(alto_px, y0 + 512)
        c = np.asarray(col.crop((0, y0, ancho_px, y1)), dtype=np.float32)
        d = np.asarray(det.crop((0, y0, ancho_px, y1)), dtype=np.float32).mean(axis=2, keepdims=True)
        b = np.asarray(baja.crop((0, y0, ancho_px, y1)), dtype=np.float32).mean(axis=2, keepdims=True)
        r = np.clip((d + 6) / (b + 6), 0.45, 1.9)
        out[y0:y1] = np.clip(c * r, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def sombreado(E, az=315, alt=42):
    """Sombreado de relieve normalizado (la escala del mapa no importa)."""
    gy, gx = np.gradient(E)
    tierra = E > 0
    pend = np.hypot(gx, gy)
    ref = np.percentile(pend[tierra], 96) if tierra.sum() > 100 else (np.percentile(pend, 96) or 1)
    f = math.tan(math.radians(38)) / max(ref, 1e-6)
    dzdx, dzdn = gx * f, -gy * f
    a, h = math.radians(az), math.radians(alt)
    L = (math.cos(h) * math.sin(a), math.cos(h) * math.cos(a), math.sin(h))
    s = (-dzdx * L[0] - dzdn * L[1] + L[2]) / np.sqrt(dzdx ** 2 + dzdn ** 2 + 1)
    return np.clip(s, 0, 1)


# ---------------------------------------------------------------- base pintada

class Base:
    """Imagen grande (Mercator) de una zona: mar, tierra pintada con relieve y máscaras por país."""

    def __init__(self, m, feats, bbox, k, dir_datos, pal):
        self.bx0, self.by0, self.bx1, self.by1 = bbox
        self.k = k
        self.BW = max(8, int((self.bx1 - self.bx0) * k))
        self.BH = max(8, int((self.by1 - self.by0) * k))
        self.feats = feats
        self.pal = pal
        BW, BH = self.BW, self.BH
        # máscara de tierra y colores por país
        color_img = Image.new("RGB", (BW, BH), (0, 0, 0))
        tierra = Image.new("L", (BW, BH), 0)
        dc, dt = ImageDraw.Draw(color_img), ImageDraw.Draw(tierra)
        modo = m.get("colores_paises", "politico")
        fijos = {k.strip().lower(): hexrgb(v) for k, v in m.get("color_pais", {}).items()}
        visibles = []
        for f in feats:
            b = f["bbox"]
            if b[2] < self.bx0 or b[0] > self.bx1 or b[3] < self.by0 or b[1] > self.by1:
                continue
            visibles.append(f)
            if f.get("extra"):
                continue
            fijo = next((fijos[n] for n in f["nombres"] if n in fijos), None)
            if fijo:
                col = fijo
            elif modo == "politico":
                col = hexrgb(POLITICO[(f.get("color_idx", 1) - 1) % len(POLITICO)])
            else:
                col = hexrgb(pal["tierra"])
            for poli in f["xy"]:
                pts = self.px(poli[0])
                if len(pts) < 3:
                    continue
                dc.polygon(pts, fill=col)
                dt.polygon(pts, fill=255)
                for hueco in poli[1:]:
                    dc.polygon(self.px(hueco), fill=(0, 0, 0))
                    dt.polygon(self.px(hueco), fill=0)
        self.visibles = visibles
        self.es_sat = m.get("satelite", True)
        self.sat = None
        if self.es_sat:
            try:
                self.sat = satelite(dir_datos, self.bx0, self.by0, self.bx1, self.by1, BW, BH)
            except Exception as ex:
                print("AVISO: sin satélite", ex)
            if self.sat is None:
                print("AVISO: no se pudo bajar la foto satelital; uso el mapa pintado")
                self.es_sat = False
        # relieve
        E = None
        if m.get("relieve", True):
            dw, dh = max(8, BW // 2), max(8, BH // 2)
            try:
                E = elevacion(dir_datos, self.bx0, self.by0, self.bx1, self.by1, dw, dh)
            except Exception as ex:
                print("AVISO: sin relieve", ex)
        if E is not None:
            sh = sombreado(E)
            fuerza = m.get("fuerza_relieve", 1.0)
            fac_t = 0.5 + 0.75 * sh
            fac_t = 1 + (fac_t - 1) * fuerza
            prof = np.clip(-E / 4500.0, 0, 1)
            self.sombra_img = Image.fromarray((np.clip(fac_t, 0, 2) * 127).astype(np.uint8)).resize((BW, BH), Image.BILINEAR)
            prof_img = Image.fromarray((prof * 255).astype(np.uint8)).resize((BW, BH), Image.BILINEAR)
            sh_mar = Image.fromarray(((0.75 + 0.35 * sh) * 127).astype(np.uint8)).resize((BW, BH), Image.BILINEAR)
        else:
            self.sombra_img = Image.new("L", (BW, BH), 127)
            prof_img = Image.new("L", (BW, BH), 150)
            sh_mar = Image.new("L", (BW, BH), 127)
        if self.es_sat:
            self._armar_satelite(m, tierra, fijos, visibles)
            return
        fac = np.asarray(self.sombra_img, dtype=np.float32)[..., None] / 127.0
        # mar: más claro cerca de la costa, más oscuro en lo hondo
        p = np.asarray(prof_img, dtype=np.float32)[..., None] / 255.0
        p = np.sqrt(p)
        c0, c1 = np.array(hexrgb(pal["mar_costa"]), np.float32), np.array(hexrgb(pal["mar_hondo"]), np.float32)
        cm = np.array(hexrgb(pal["mar"]), np.float32)
        mar = np.where(p < 0.5, c0 + (cm - c0) * (p / 0.5), cm + (c1 - cm) * ((p - 0.5) / 0.5))
        mar = mar * (np.asarray(sh_mar, dtype=np.float32)[..., None] / 127.0)
        mar_img = Image.fromarray(np.clip(mar, 0, 255).astype(np.uint8))
        self._grilla(mar_img, m)
        self.mar = mar_img
        col = np.asarray(color_img, dtype=np.float32) * fac
        tierra_rgb = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8))
        # fronteras
        dbor = ImageDraw.Draw(tierra_rgb)
        gros = max(1, int(round(m.get("grosor_borde", 1.6) * self.k_salida_aprox())))
        for f in visibles:
            if f.get("extra"):
                continue
            for poli in f["xy"]:
                pts = self.px(poli[0])
                if len(pts) > 2:
                    dbor.line(pts + [pts[0]], fill=hexrgb(pal["borde"]), width=gros)
        self.tierra = tierra_rgb.convert("RGBA")
        self.tierra.putalpha(tierra)
        self.fondo = None

    def _armar_satelite(self, m, tierra, fijos, visibles):
        """Foto satelital con un poco más de contraste, relieve suave encima y fronteras finas."""
        from PIL import ImageEnhance
        BW, BH = self.BW, self.BH
        gam = m.get("gamma_satelite", 1.0)   # baja los medios: el desierto no queda lavado
        lut = [int(255 * (v / 255) ** gam + 0.5) for v in range(256)]
        sat = self.sat.point(lut * 3)
        sat = ImageEnhance.Contrast(sat).enhance(m.get("contraste", 1.08))
        sat = ImageEnhance.Color(sat).enhance(m.get("saturacion", 1.1))
        fuerza = m.get("fuerza_relieve", 0.35)
        out = np.empty((BH, BW, 3), np.uint8)
        sh = self.sombra_img
        tm = tierra
        paso = 512
        for y0 in range(0, BH, paso):
            y1 = min(BH, y0 + paso)
            a = np.asarray(sat.crop((0, y0, BW, y1)), dtype=np.float32)
            f = np.asarray(sh.crop((0, y0, BW, y1)), dtype=np.float32) / 127.0
            t = np.asarray(tm.crop((0, y0, BW, y1)), dtype=np.float32) / 255.0
            f = 1 + (f - 1) * fuerza * t          # relieve solo sobre tierra
            out[y0:y1] = np.clip(a * f[..., None], 0, 255).astype(np.uint8)
        img = Image.fromarray(out)
        # tinte suave de los países con color fijo
        if fijos:
            d = ImageDraw.Draw(img, "RGBA")
            for f_ in visibles:
                if f_.get("extra"):
                    continue
                col = next((fijos[n] for n in f_["nombres"] if n in fijos), None)
                if not col:
                    continue
                for poli in f_["xy"]:
                    pts = self.px(poli[0])
                    if len(pts) > 2:
                        d.polygon(pts, fill=col + (int(255 * m.get("tinte_pais", 0.0)),))
        self._grilla(img, m)
        # fronteras finas y claras
        d = ImageDraw.Draw(img, "RGBA")
        gros = max(2, int(round(m.get("grosor_borde", 2.2))))
        for f_ in visibles:
            if f_.get("extra"):
                continue
            for poli in f_["xy"]:
                pts = self.px(poli[0])
                if len(pts) > 2:
                    d.line(pts + [pts[0]], fill=(0, 0, 0, 90), width=gros + 3)
                    d.line(pts + [pts[0]], fill=(255, 255, 255, 200), width=gros)
        self.sat_final = img
        self.mar = img
        self.tierra = Image.new("RGBA", (BW, BH), (0, 0, 0, 0))
        self.fondo = img

    def fondo_listo(self, alto):
        """Mar + tierra ya elevada (en la base, así cada cuadro hace una sola transformación)."""
        if self.fondo is None:
            self.fondo = extruir(self.mar, self.tierra, max(0, int(alto)), sombra=0.5, oscuro=0.6).convert("RGB")
        return self.fondo

    def k_salida_aprox(self):
        return getattr(self, "_ks", 1.0)

    def px(self, xy):
        return [((x - self.bx0) * self.k, (self.by1 - y) * self.k) for x, y in xy]

    def a_px(self, x, y):
        return ((x - self.bx0) * self.k, (self.by1 - y) * self.k)

    def _grilla(self, img, m):
        if not m.get("grilla", not getattr(self, "es_sat", False)):
            return
        anchog = math.degrees(self.bx1 - self.bx0)
        paso = next((p for p in (1, 2, 5, 10, 15, 30) if anchog / p <= 9), 30)
        d = ImageDraw.Draw(img, "RGBA")
        col = hexrgb(self.pal["grilla"]) + (110,)
        w = max(1, int(self.k / 900))
        lon0 = math.floor(math.degrees(self.bx0) / paso) * paso
        lon = lon0
        while lon <= math.degrees(self.bx1) + paso:
            x = (math.radians(lon) - self.bx0) * self.k
            d.line([(x, 0), (x, self.BH)], fill=col, width=w + 1)
            lon += paso
        lat = -80
        while lat <= 80:
            y = (self.by1 - M.merc_y1(lat)) * self.k
            if 0 <= y <= self.BH:
                d.line([(0, y), (self.BW, y)], fill=col, width=w + 1)
            lat += paso

    def mascara(self, feat_o_polis, es_xy=True):
        mk = Image.new("L", (self.BW, self.BH), 0)
        d = ImageDraw.Draw(mk)
        polis = feat_o_polis["xy"] if isinstance(feat_o_polis, dict) else feat_o_polis
        for poli in polis:
            pts = self.px(poli[0])
            if len(pts) > 2:
                d.polygon(pts, fill=255)
                for h in poli[1:]:
                    d.polygon(self.px(h), fill=0)
        return mk

    def resaltado(self, feat, color):
        """Capa RGBA del país resaltado con el relieve encima."""
        mk = self.mascara(feat)
        if getattr(self, "es_sat", False):
            caja = mk.getbbox()
            if not caja:
                return None
            sub = self.sat_final.crop(caja)
            lum = np.asarray(sub.convert("L"), dtype=np.float32)
            lum = (lum - lum.mean()) / (lum.std() + 1e-6)      # solo la textura, sin el tono
            c = np.array(hexrgb(color), np.float32)
            rgb = c[None, None, :] * np.clip(0.92 + 0.13 * lum, 0.6, 1.25)[..., None]
            mezcla = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
            im = Image.new("RGBA", (self.BW, self.BH), (0, 0, 0, 0))
            mks = mk.crop(caja)
            im.paste(mezcla.convert("RGBA"), caja[:2], mks)
            # borde brillante del color
            d = ImageDraw.Draw(im)
            g = max(3, int(self.BW / 1400))
            for poli in feat["xy"]:
                pts = self.px(poli[0])
                if len(pts) > 2:
                    d.line(pts + [pts[0]], fill=(20, 20, 20, 255), width=g + 6)
                    d.line(pts + [pts[0]], fill=hexrgb(color) + (255,), width=g + 2)
                    d.line(pts + [pts[0]], fill=(255, 255, 255, 255), width=max(1, g // 2))
            return im
        fac = np.asarray(self.sombra_img, dtype=np.float32)[..., None] / 127.0
        rgb = np.clip(np.array(hexrgb(color), np.float32)[None, None, :] * (0.35 + 0.65 * fac), 0, 255).astype(np.uint8)
        im = Image.fromarray(rgb).convert("RGBA")
        im.putalpha(mk)
        return im


# ---------------------------------------------------------------- cámara inclinada

def homografia(src, dst):
    """Matriz 3x3 que lleva los puntos src -> dst (4 pares)."""
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    h = np.linalg.solve(np.array(A, float), np.array(b, float))
    return np.append(h, 1).reshape(3, 3)


def esquinas_vista(cx, cy, w, W, H, incl):
    """Trapecio (en unidades Mercator) que ve la cámara inclinada: arriba más ancho y más lejos."""
    h = w * H / W
    arriba = (1 + incl)
    abajo = (1 - 0.12 * incl)
    ya = cy + h / 2 * (1 + 0.55 * incl)
    yb = cy - h / 2 * (1 - 0.1 * incl)
    return [(cx - w / 2 * arriba, ya), (cx + w / 2 * arriba, ya), (cx + w / 2 * abajo, yb), (cx - w / 2 * abajo, yb)]


# ---------------------------------------------------------------- efectos en pantalla

def _desplazar(a, dx, dy):
    out = np.zeros_like(a)
    H, W = a.shape[:2]
    xs0, xs1 = max(0, -dx), min(W, W - dx)
    ys0, ys1 = max(0, -dy), min(H, H - dy)
    out[ys0 + dy:ys1 + dy, xs0 + dx:xs1 + dx] = a[ys0:ys1, xs0:xs1]
    return out


def extruir(lienzo, capa, d, sombra=0.45, oscuro=0.55):
    """Pega 'capa' (RGBA) sobre 'lienzo' (RGB) como un bloque elevado d píxeles, con paredes y sombra.
    Trabaja solo en el recuadro que ocupa la capa (mucho más rápido para países chicos)."""
    caja = capa.getchannel("A").getbbox()
    if not caja:
        return lienzo
    if d < 1:
        sub = lienzo.crop(caja).convert("RGBA")
        sub = Image.alpha_composite(sub, capa.crop(caja))
        lienzo = lienzo.copy()
        lienzo.paste(sub.convert("RGB"), caja[:2])
        return lienzo
    W0, H0 = lienzo.size
    m = 2 * d + 8
    caja = (max(0, caja[0] - m), max(0, caja[1] - m - d), min(W0, caja[2] + m), min(H0, caja[3] + m))
    if (caja[2] - caja[0]) * (caja[3] - caja[1]) < 0.85 * W0 * H0:
        sub = _extruir(lienzo.crop(caja), capa.crop(caja), d, sombra, oscuro)
        lienzo = lienzo.copy()
        lienzo.paste(sub, caja[:2])
        return lienzo
    return _extruir(lienzo, capa, d, sombra, oscuro)


def _extruir(lienzo, capa, d, sombra, oscuro):
    A = np.asarray(capa)
    mk = A[..., 3] > 8
    # paredes: unión de la máscara subida 0..d (duplicando para que sea rápido)
    pared = mk.copy()
    cubierto = 1
    while cubierto < d + 1:
        paso = min(cubierto, d + 1 - cubierto)
        pared = pared | _desplazar(pared, 0, -paso)
        cubierto += paso
    W, H = capa.size
    base = lienzo.convert("RGBA")
    # sombra proyectada
    if sombra > 0:
        sm = Image.fromarray((pared * 255).astype(np.uint8)).resize((W // 4, H // 4), Image.BILINEAR)
        sm = sm.filter(ImageFilter.GaussianBlur(max(1, d // 3)))
        sm = sm.resize((W, H), Image.BILINEAR)
        sm = Image.fromarray(_desplazar(np.asarray(sm), int(d * 0.5), int(d * 0.7)))
        negro = Image.new("RGBA", (W, H), (0, 0, 20, 255))
        negro.putalpha(sm.point(lambda v: int(v * sombra)))
        base = Image.alpha_composite(base, negro)
    # color de paredes: la capa misma, oscurecida
    rgb = A[..., :3].astype(np.float32)
    medio = _desplazar(rgb, 0, -(d // 2))
    pared_rgb = np.where(mk[..., None], rgb, medio) * oscuro
    # degradé vertical sutil para que se note el volumen
    pared_img = np.zeros((H, W, 4), np.uint8)
    pared_img[..., :3] = np.clip(pared_rgb, 0, 255).astype(np.uint8)
    pared_img[..., 3] = (pared & ~_desplazar(mk, 0, -d)) * 255
    base = Image.alpha_composite(base, Image.fromarray(pared_img))
    arriba = np.zeros_like(A)
    arriba = _desplazar(A, 0, -d)
    # borde claro arriba del bloque
    base = Image.alpha_composite(base, Image.fromarray(arriba))
    return base.convert("RGB")


def capsula(d, x, y, texto, fnt, S=1, lado="derecha", pal=PALETA3D):
    r = 11 * S
    d.ellipse([x - r - 3, y - r + 2, x + r + 3, y + r + 6], fill=(0, 0, 0, 90))
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 255), outline=(40, 40, 40, 255), width=max(2, S * 2))
    if not texto:
        return
    tw = d.textlength(texto, font=fnt)
    th = fnt.size
    pad = int(th * 0.45)
    if lado == "izquierda":
        x1 = x - r - 10 * S
        x0 = x1 - tw - 2 * pad
    elif lado == "arriba":
        x0, x1 = x - tw / 2 - pad, x + tw / 2 + pad
        y = y - r - th - 6 * S
    elif lado == "abajo":
        x0, x1 = x - tw / 2 - pad, x + tw / 2 + pad
        y = y + r + th * 0.5 + 10 * S
    else:
        x0 = x + r + 10 * S
        x1 = x0 + tw + 2 * pad
    y0, y1 = y - th * 0.75, y + th * 0.75
    d.rounded_rectangle([x0 + 3, y0 + 5, x1 + 3, y1 + 5], radius=(y1 - y0) / 2, fill=(0, 0, 0, 90))
    d.rounded_rectangle([x0, y0, x1, y1], radius=(y1 - y0) / 2, fill=hexrgb(pal["capsula"]) + (235,),
                        outline=(255, 255, 255, 220), width=max(2, S * 2))
    d.text(((x0 + x1) / 2, y), texto, font=fnt, anchor="mm", fill=(255, 255, 255, 255))


def mastil(img, x, y, flag, alto, edad):
    """Mástil con bandera clavado en (x, y). Sube con rebote al aparecer."""
    s = M.rebote(edad / 0.45)
    if s <= 0:
        return
    h = alto * s
    d = ImageDraw.Draw(img, "RGBA")
    d.ellipse([x - 16, y - 6, x + 16, y + 8], fill=(0, 0, 0, 110))
    d.polygon([(x + 4, y), (x + 4 + h * 0.35, y - h * 0.08), (x + 10 + h * 0.35, y - h * 0.06), (x + 8, y + 2)], fill=(0, 0, 0, 60))
    d.rectangle([x - 4, y - h, x + 4, y], fill=(150, 150, 155, 255))
    d.rectangle([x - 4, y - h, x - 1, y], fill=(210, 210, 215, 255))
    d.ellipse([x - 10, y - h - 18, x + 10, y - h + 2], fill=(242, 190, 40, 255), outline=(150, 110, 10, 255), width=2)
    d.ellipse([x - 9, y + 2, x + 9, y + 10], fill=(60, 60, 60, 255))
    if flag is not None:
        fw, fh = flag.size
        # ondear: deformación suave por columnas
        A = np.asarray(flag)
        fase = edad * 5
        out = np.zeros((fh + 16, fw, 4), np.uint8)
        for c in range(0, fw, 2):
            dy = int(6 * math.sin(fase + c / fw * 5) * (c / fw))
            out[8 + dy:8 + dy + fh, c:c + 2] = A[:, c:c + 2]
        f2 = Image.fromarray(out)
        sombra = Image.fromarray((np.asarray(f2)[..., 3] > 0).astype(np.uint8) * 70)
        img.paste((0, 0, 0), (int(x + 8), int(y - h + 10)), sombra)
        img.paste(f2, (int(x + 4), int(y - h - 4)), f2)


# ---------------------------------------------------------------- escena

class EscenaMapa:
    def __init__(self, m, dur, W, H, fps, dir_datos, fuente_ruta=None):
        self.m, self.dur, self.W, self.H, self.fps = m, dur, W, H, fps
        self.dir = dir_datos
        self.fuente = fuente_ruta
        self.pal = dict(PALETA3D)
        self.pal.update(m.get("colores", {}))
        self.incl = m.get("inclinacion", 0.35)
        self.S = 1
        n = max(1, int(round(dur * fps)))
        self.vistas = [M.vista_en(m, k / fps, dur, W, H) for k in range(n)]
        self._bases = []
        self._preparar()
        self.fnt_cap = M._fuente(fuente_ruta, int(m.get("tam_etiqueta", 44)))
        self.banderas = {}

    def _feats(self, w):
        esc = self.m.get("escala", "auto")
        if esc == "auto":
            esc = M.escala_auto(math.degrees(w))
        feats = M.cargar(self.dir, esc)
        return feats

    def _preparar(self):
        # agrupar cuadros por nivel de zoom (factor 2.5) y preparar una base por grupo
        ws = [v[2] for v in self.vistas]
        orden = sorted(set(round(math.log(w) / math.log(2.5)) for w in ws))
        for nivel in orden:
            idx = [i for i, w in enumerate(ws) if round(math.log(w) / math.log(2.5)) == nivel]
            wmin = min(ws[i] for i in idx)
            xs, ys = [], []
            for i in idx:
                cx, cy, w = self.vistas[i]
                for x, y in esquinas_vista(cx, cy, w, self.W, self.H, self.incl):
                    xs.append(x); ys.append(y)
            marg = wmin * 0.05
            bbox = [max(-math.pi, min(xs) - marg), max(M.merc_y1(-84), min(ys) - marg),
                    min(math.pi, max(xs) + marg), min(M.merc_y1(84), max(ys) + marg)]
            k = 1.25 * self.W / (wmin * (1 - 0.12 * self.incl))
            area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) * k * k
            if area > 7000 * 7000:
                k = 7000 / math.sqrt((bbox[2] - bbox[0]) * (bbox[3] - bbox[1]))
            base = self._base_cache(bbox, k, wmin)
            for i in idx:
                self._bases.append((i, base))
        self._base_de = dict(self._bases)

    def _base_cache(self, bbox, k, wmin):
        clave = hashlib.sha1(json.dumps([bbox, k, self.m.get("colores_paises", "politico"), self.m.get("colores", {}),
                                         self.m.get("color_pais", {}), self.m.get("relieve", True), self.m.get("escala", "auto"),
                                         self.m.get("satelite", True), self.m.get("fuerza_relieve"), self.m.get("grilla")]).encode()).hexdigest()[:12]
        cache = getattr(EscenaMapa, "_cache", {})
        EscenaMapa._cache = cache
        if clave not in cache:
            b = Base(self.m, self._feats(wmin), bbox, k, self.dir, self.pal)
            b._ks = 1.0
            b.resaltes = {}
            cache[clave] = b
        return cache[clave]

    # -------------------------------------------------- un cuadro
    def cuadro(self, t):
        fr = min(len(self.vistas) - 1, max(0, int(round(t * self.fps))))
        cx, cy, w = self.vistas[fr]
        base = self._base_de[fr]
        W, H = self.W, self.H
        quad = [base.a_px(x, y) for x, y in esquinas_vista(cx, cy, w, W, H, self.incl)]
        Hm = homografia([(0, 0), (W, 0), (W, H), (0, H)], quad)   # salida -> base
        coef = (Hm / Hm[2, 2]).flatten()[:8]
        Hinv = np.linalg.inv(Hm)                                   # base -> salida

        def a_salida(px, py):
            v = Hinv @ np.array([px, py, 1.0])
            return v[0] / v[2], v[1] / v[2]

        def ll(lon, lat):
            return a_salida(*base.a_px(math.radians(lon), M.merc_y1(lat)))

        img = base.fondo_listo(self.m.get("alto_tierra", 0 if base.es_sat else 6) * 1.25).transform((W, H), Image.PERSPECTIVE, coef, Image.BILINEAR)

        # resaltes: suben como bloques
        lista = []
        for r in self.m.get("resaltar", []):
            if isinstance(r, str):
                r = {"pais": r}
            a = suave((t - r.get("desde", 0)) / r.get("fundido", 0.4))
            if r.get("hasta") is not None:
                a *= 1 - suave((t - r["hasta"]) / r.get("fundido", 0.4))
            if a > 0:
                lista.append((r, a))
        for r, a in lista:
            clave = (r["pais"].lower(), r.get("color", self.pal["resalte"]))
            if clave not in base.resaltes:
                f = self._buscar(base, r["pais"])
                base.resaltes[clave] = base.resaltado(f, clave[1]) if f else None
            capa = base.resaltes[clave]
            if capa is None:
                continue
            c = self._transformar_parcial(capa, Hm, Hinv, W, H)
            if c is None:
                continue
            if a < 1:
                c.putalpha(c.getchannel("A").point(lambda v: int(v * a)))
            alto = int(r.get("alto", self.m.get("alto_resalte", 22)) * (suave(a) if r.get("subir", True) else 1))
            img = extruir(img, c, alto)

        capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dc = ImageDraw.Draw(capa)

        # comparación de tamaño real: bloque que se arrastra
        for c in self.m.get("superponer", []):
            fp = self._buscar(base, c["pais"]) or M.buscar_pais(M.cargar(self.dir, "10m"), c["pais"])
            if not fp:
                continue
            a = suave((t - c.get("desde", 0)) / 0.3)
            if a <= 0:
                continue
            origen = c.get("origen") or list(M.centro_pais(fp))
            e = suave((t - c.get("desde", 0) - 0.3) / c.get("duracion", 1.5))
            lon = origen[0] + (c["a"][0] - origen[0]) * e
            lat = origen[1] + (c["a"][1] - origen[1]) * e
            mk = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            dm = ImageDraw.Draw(mk)
            col = hexrgb(c.get("color", self.pal["resalte"]))
            for poli in M.mover_pais(fp["ll"], M.centro_pais(fp), (lon, lat)):
                pts = [a_salida(*base.a_px(x, y)) for x, y in poli[0]]
                if len(pts) > 2:
                    dm.polygon(pts, fill=col + (int(235 * a),))
                    dm.line(pts + [pts[0]], fill=(255, 255, 255, int(200 * a)), width=2)
            img = extruir(img, mk, int(c.get("alto", 26) * a))

        # rutas
        for r in self.m.get("rutas", []):
            ini, fin = r.get("desde", 0), r.get("hasta", r.get("desde", 0) + 1.5)
            prog = suave((t - ini) / max(0.01, fin - ini))
            if prog <= 0:
                continue
            pts_ll = r["puntos"]
            dens = []
            for (a1, b1), (a2, b2) in zip(pts_ll[:-1], pts_ll[1:]):
                for i in range(16):
                    s = i / 16
                    dens.append(ll(a1 + (a2 - a1) * s, b1 + (b2 - b1) * s))
            dens.append(ll(*pts_ll[-1]))
            seg = [math.dist(dens[i], dens[i + 1]) for i in range(len(dens) - 1)]
            total = sum(seg) or 1
            obj, usado, linea = total * prog, 0.0, [dens[0]]
            for i, L in enumerate(seg):
                if usado + L >= obj:
                    f = (obj - usado) / L if L else 0
                    linea.append((dens[i][0] + (dens[i + 1][0] - dens[i][0]) * f, dens[i][1] + (dens[i + 1][1] - dens[i][1]) * f))
                    break
                usado += L
                linea.append(dens[i + 1])
            col = hexrgb(r.get("color", self.pal["ruta"]))
            ancho = int(r.get("ancho", 8))
            if r.get("punteada"):
                acum, on = 0.0, True
                for i in range(len(linea) - 1):
                    L = math.dist(linea[i], linea[i + 1])
                    if on:
                        dc.line([linea[i], linea[i + 1]], fill=(0, 0, 0, 120), width=ancho + 4)
                        dc.line([linea[i], linea[i + 1]], fill=col + (255,), width=ancho)
                    acum += L
                    if acum > ancho * 2.2:
                        acum, on = 0.0, not on
            else:
                dc.line(linea, fill=(0, 0, 0, 120), width=ancho + 5, joint="curve")
                dc.line(linea, fill=col + (255,), width=ancho, joint="curve")
            if r.get("flecha", True) and len(linea) > 1:
                (xa, ya), (xb, yb) = linea[-2], linea[-1]
                ang = math.atan2(yb - ya, xb - xa)
                L = ancho * 3
                dc.polygon([(xb + math.cos(ang) * L * 0.6, yb + math.sin(ang) * L * 0.6),
                            (xb + math.cos(ang + 2.4) * L, yb + math.sin(ang + 2.4) * L),
                            (xb + math.cos(ang - 2.4) * L, yb + math.sin(ang - 2.4) * L)], fill=col + (255,))

        # etiquetas de texto sobre el mapa
        for et in self.m.get("etiquetas", []):
            if t < et.get("desde", 0):
                continue
            a = suave((t - et.get("desde", 0)) / 0.3)
            x, y = ll(et["lon"], et["lat"])
            fnt = M._fuente(self.fuente, int(et.get("tam", 44)))
            dc.text((x, y), et["texto"], font=fnt, anchor="mm", fill=hexrgb(et.get("color", "#FFFFFF")) + (int(255 * a),),
                    stroke_width=4, stroke_fill=(0, 0, 0, int(160 * a)))
        img = Image.alpha_composite(img.convert("RGBA"), capa)

        # banderas en mástil
        for b in self.m.get("banderas", []):
            edad = t - b.get("desde", 0)
            if edad < 0:
                continue
            clave = (b["bandera"], b.get("alto_bandera", 120))
            if clave not in self.banderas:
                self.banderas[clave] = bandera(self.dir, b["bandera"], clave[1])
            x, y = ll(b["lon"], b["lat"])
            mastil(img, x, y - b.get("elevado", 22), self.banderas[clave], b.get("alto", 300), edad)

        # puntos con cápsula
        dp = ImageDraw.Draw(img, "RGBA")
        for p in self.m.get("puntos", []):
            edad = t - p.get("desde", 0)
            if edad < 0:
                continue
            x, y = ll(p["lon"], p["lat"])
            y -= p.get("elevado", 0)
            s = M.rebote(edad / 0.35)
            if p.get("pulso", True):
                fase = (edad % 1.4) / 1.4
                rr = 14 * (1.2 + 2.6 * fase)
                dp.ellipse([x - rr, y - rr, x + rr, y + rr], outline=(255, 255, 255, int(200 * (1 - fase))), width=3)
            tam = int(p.get("tam", 44) * min(1.0, 0.5 + s * 0.5))
            capsula(dp, x, y, p.get("nombre") if edad > 0.12 else "", M._fuente(self.fuente, max(10, tam)), 1, p.get("lado", "derecha"), self.pal)
        # luz de atmósfera arriba (sensación de globo)
        if self.m.get("atmosfera", True):
            g = np.linspace(1, 0, int(H * 0.22), dtype=np.float32) ** 2
            alfa = np.zeros((H, 1), np.float32)
            alfa[:len(g), 0] = g * 0.55
            atm = Image.new("RGBA", (W, H), (150, 200, 255, 0))
            atm.putalpha(Image.fromarray((np.repeat(alfa, W, axis=1) * 255).astype(np.uint8)))
            img = Image.alpha_composite(img, atm)
        return img.convert("RGB")

    def _transformar_parcial(self, capa, Hm, Hinv, W, H):
        """Transforma solo el recuadro de la pantalla donde cae la capa."""
        caja = getattr(capa, "_caja", None)
        if caja is None:
            caja = capa.getchannel("A").getbbox()
            capa._caja = caja
        if not caja:
            return None
        xs, ys = [], []
        for px_, py_ in ((caja[0], caja[1]), (caja[2], caja[1]), (caja[2], caja[3]), (caja[0], caja[3])):
            v = Hinv @ np.array([px_, py_, 1.0])
            if v[2] <= 0:
                xs, ys = [0, W], [0, H]
                break
            xs.append(v[0] / v[2]); ys.append(v[1] / v[2])
        ox, oy = max(0, int(min(xs)) - 2), max(0, int(min(ys)) - 2)
        ex, ey = min(W, int(max(xs)) + 3), min(H, int(max(ys)) + 3)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        if ex <= ox or ey <= oy:
            return out
        T = np.array([[1, 0, ox], [0, 1, oy], [0, 0, 1]], float)
        Hs = Hm @ T
        coef = (Hs / Hs[2, 2]).flatten()[:8]
        out.paste(capa.transform((ex - ox, ey - oy), Image.PERSPECTIVE, coef, Image.BILINEAR), (ox, oy))
        return out

    def _buscar(self, base, nombre):
        n = nombre.strip().lower()
        for f in base.feats:
            if n in f["nombres"] and not (f.get("extra") and len(n) == 3):
                return f
        return None
