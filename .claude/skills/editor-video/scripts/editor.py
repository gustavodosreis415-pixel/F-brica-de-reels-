#!/usr/bin/env python3
"""Editor de video: monta un video narrado a partir de imagenes + audio + escenas.json.

Solo necesita Python 3, Pillow, numpy y ffmpeg (si no hay ffmpeg, instala imageio-ffmpeg).

Subcomandos:
  info        <proyecto>                 revisa herramientas, audio y escenas.json
  pausas      <audio>                    lista los silencios (para alinear escenas)
  transcribir <audio> -o palabras.json   tiempos por palabra (faster-whisper, si se puede)
  palabras    <proyecto>                 reparte el texto de "dice" en el tiempo (sin transcriptor)
  mapa        ...                        dibuja un mapa PNG desde un GeoJSON de Natural Earth
  fotos       <carpeta> [--cuenta ID]    fotos realistas para las escenas con "foto" (o prompts_fotos.md)
  svg         <a.svg> [b.svg ...]        convierte ilustraciones SVG a PNG
  hoja        <proyecto>                 hoja con todas las imagenes de escena numeradas
  render      <proyecto>                 renderiza por escena (reanudable) y arma el MP4 final
  revisar     <video>                    hojas de cuadros cada 0,5 s para control de calidad
"""
import argparse
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time

try:
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "pillow"], check=True)
    from PIL import Image, ImageDraw, ImageFont, ImageFilter


# ---------------------------------------------------------------- utilidades

def ffmpeg_bin():
    b = shutil.which("ffmpeg")
    if b:
        return b
    try:
        import imageio_ffmpeg
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "imageio-ffmpeg"], check=True)
        import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


FF = None


def ff():
    global FF
    if FF is None:
        FF = ffmpeg_bin()
    return FF


def duracion(ruta):
    r = subprocess.run([ff(), "-hide_banner", "-i", ruta], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", r.stderr)
    if not m:
        sys.exit(f"No pude leer la duración de {ruta}")
    h, mi, s = m.groups()
    return int(h) * 3600 + int(mi) * 60 + float(s)


def buscar_fuente(proyecto=None, negrita=True):
    candidatas = []
    if proyecto:
        for n in ("fuente.ttf", "fuente.otf"):
            candidatas.append(os.path.join(proyecto, n))
    candidatas += [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSans-Bold.otf",
        "/Library/Fonts/Arial Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ]
    for c in candidatas:
        if os.path.exists(c):
            return c
    try:
        r = subprocess.run(["fc-match", "-f", "%{file}", "sans:bold"], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(r.stdout.strip()):
            return r.stdout.strip()
    except FileNotFoundError:
        pass
    return None


_cache_fuentes = {}


def fuente(ruta, tam):
    clave = (ruta, tam)
    if clave not in _cache_fuentes:
        if ruta:
            _cache_fuentes[clave] = ImageFont.truetype(ruta, tam)
        else:
            _cache_fuentes[clave] = ImageFont.load_default(size=tam)
    return _cache_fuentes[clave]


def hex_rgb(h, defecto=(255, 214, 10)):
    try:
        h = h.lstrip("#")
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    except Exception:
        return defecto


def suave(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def cargar_proyecto(proyecto):
    ruta = os.path.join(proyecto, "escenas.json")
    if not os.path.exists(ruta):
        sys.exit(f"Falta {ruta}")
    with open(ruta, encoding="utf-8") as f:
        cfg = json.load(f)
    return cfg


def lienzo(cfg):
    if cfg.get("formato", "vertical") == "horizontal":
        return 1920, 1080
    return 1080, 1920


# ---------------------------------------------------------------- validación

def validar(proyecto, cfg, arreglar=True):
    errores, avisos = [], []
    audio = os.path.join(proyecto, cfg.get("audio", "voz.mp3"))
    if not os.path.exists(audio):
        errores.append(f"No existe el audio {audio}")
        dur = None
    else:
        dur = duracion(audio)
    esc = cfg.get("escenas", [])
    if not esc:
        errores.append("escenas.json no tiene escenas")
    previo = 0.0
    for i, e in enumerate(esc):
        if abs(e["inicio"] - previo) > 0.001:
            errores.append(f"Escena {e.get('id', i + 1)}: empieza en {e['inicio']} y la anterior termina en {previo} (tienen que ser contiguas)")
        if e["fin"] <= e["inicio"]:
            errores.append(f"Escena {e.get('id', i + 1)}: fin <= inicio")
        largo = e["fin"] - e["inicio"]
        lim = cfg.get("max_segundos_escena", 4 if cfg.get("formato", "vertical") == "vertical" else 8)
        if largo > lim:
            avisos.append(f"Escena {e.get('id', i + 1)} dura {largo:.1f} s (más de {lim} s con la misma imagen)")
        imgs = [e["imagen"]] if e.get("imagen") else [c["imagen"] for c in e.get("capas", [])]
        if not imgs and not e.get("mapa"):
            errores.append(f"Escena {e.get('id', i + 1)}: falta 'imagen', 'capas' o 'mapa'")
        if e.get("mapa") and not (e["mapa"].get("desde") or e["mapa"].get("hasta")):
            errores.append(f"Escena {e.get('id', i + 1)}: el mapa necesita 'desde' y/o 'hasta'")
        if e.get("corte") and e["corte"].lower() not in ("j", "l"):
            errores.append(f"Escena {e.get('id', i + 1)}: 'corte' tiene que ser 'j' o 'l'")
        for im in imgs:
            if not os.path.exists(os.path.join(proyecto, im)):
                errores.append(f"Escena {e.get('id', i + 1)}: no existe {im}")
        previo = e["fin"]
    if dur is not None and esc:
        dif = dur - esc[-1]["fin"]
        if abs(dif) > 0.05:
            if arreglar and abs(dif) <= 1.5:
                avisos.append(f"La última escena terminaba en {esc[-1]['fin']} y el audio dura {dur:.2f}: la ajusto")
                esc[-1]["fin"] = round(dur, 3)
            else:
                errores.append(f"La última escena termina en {esc[-1]['fin']} pero el audio dura {dur:.2f} s")
    efectos = cfg.get("efectos", [])
    cuenta = {}
    for ef in efectos:
        cuenta[ef["archivo"]] = cuenta.get(ef["archivo"], 0) + 1
    for k, v in cuenta.items():
        if v > 2:
            avisos.append(f"El efecto {k} aparece {v} veces: se usan solo las 2 primeras")
    return errores, avisos, dur


# ---------------------------------------------------------------- comandos

def cmd_info(a):
    print("ffmpeg:", ff())
    print("fuente:", buscar_fuente(a.proyecto) or "(por defecto de Pillow)")
    cfg = cargar_proyecto(a.proyecto)
    errores, avisos, dur = validar(a.proyecto, cfg, arreglar=False)
    if dur:
        print(f"audio: {dur:.2f} s")
    print(f"escenas: {len(cfg.get('escenas', []))}  formato: {cfg.get('formato', 'vertical')}  {lienzo(cfg)}")
    for x in avisos:
        print("AVISO:", x)
    for x in errores:
        print("ERROR:", x)
    if not errores:
        print("OK")


def cmd_pausas(a):
    r = subprocess.run([ff(), "-hide_banner", "-i", a.audio, "-af",
                        f"silencedetect=noise={a.db}dB:d={a.min}", "-f", "null", "-"],
                       capture_output=True, text=True)
    ini = None
    pausas = []
    for linea in r.stderr.splitlines():
        m = re.search(r"silence_start: ([\d.]+)", linea)
        if m:
            ini = float(m.group(1))
        m = re.search(r"silence_end: ([\d.]+)", linea)
        if m and ini is not None:
            fin = float(m.group(1))
            pausas.append((round(ini, 3), round(fin, 3)))
            ini = None
    print(f"duración: {duracion(a.audio):.2f} s")
    for s, e in pausas:
        print(f"pausa {s:8.2f} -> {e:8.2f}  ({e - s:.2f} s)  corte sugerido: {e - 0.05:.2f}")
    largas = [p for p in pausas if p[1] - p[0] >= 2]
    if largas:
        print("OJO: hay silencios de 2 s o más; avisar al usuario o cubrir con música.")


def cmd_transcribir(a):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        r = subprocess.run([sys.executable, "-m", "pip", "install", "-q", "faster-whisper"])
        if r.returncode != 0:
            sys.exit("No pude instalar faster-whisper. Usá 'palabras' para repartir el texto del guion.")
        from faster_whisper import WhisperModel
    try:
        modelo = WhisperModel(a.modelo, device="cpu", compute_type="int8")
    except Exception as ex:
        sys.exit(f"No pude bajar el modelo ({ex}). Usá 'palabras' para repartir el texto del guion.")
    # decodificar con ffmpeg (el lector interno 'av' falla en algunas instalaciones)
    import numpy as np
    crudo = subprocess.run([ff(), "-hide_banner", "-loglevel", "error", "-i", a.audio, "-ac", "1", "-ar", "16000",
                            "-f", "f32le", "-"], capture_output=True, check=True).stdout
    muestras = np.frombuffer(crudo, dtype=np.float32)
    segs, _ = modelo.transcribe(muestras, language=a.idioma, word_timestamps=True, vad_filter=True)
    palabras = []
    for s in segs:
        for w in s.words or []:
            palabras.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)})
    with open(a.salida, "w", encoding="utf-8") as f:
        json.dump(palabras, f, ensure_ascii=False, indent=1)
    print(f"{len(palabras)} palabras -> {a.salida}. Corregí las palabras mal escritas sin tocar los tiempos.")


def repartir_palabras(cfg):
    """Sin transcripción: reparte el texto 'dice' de cada escena a lo largo de la escena."""
    out = []
    for e in cfg["escenas"]:
        ws = (e.get("dice") or "").split()
        if not ws:
            continue
        pesos = [len(re.sub(r"\W", "", w)) + 2 for w in ws]
        tot = sum(pesos)
        t = e["inicio"]
        largo = e["fin"] - e["inicio"]
        for w, p in zip(ws, pesos):
            d = largo * p / tot
            out.append({"w": w, "s": round(t, 3), "e": round(t + d * 0.92, 3)})
            t += d
    return out


def cmd_palabras(a):
    cfg = cargar_proyecto(a.proyecto)
    ps = repartir_palabras(cfg)
    ruta = os.path.join(a.proyecto, "palabras.json")
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(ps, f, ensure_ascii=False, indent=1)
    print(f"{len(ps)} palabras repartidas -> {ruta} (aproximado; mejor si 'dice' coincide con la voz)")


# ---------------------------------------------------------------- mapa

NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_{e}_admin_0_countries.geojson"


def cmd_mapa(a):
    datos = a.datos
    if not os.path.exists(datos):
        import urllib.request
        url = NE_URL.format(e=a.escala)
        print("bajando", url)
        try:
            os.makedirs(os.path.dirname(os.path.abspath(datos)), exist_ok=True)
            urllib.request.urlretrieve(url, datos)
        except Exception as ex:
            sys.exit(f"No pude bajar el mapa ({ex}). Pedile al usuario el archivo GeoJSON de países "
                     f"(Natural Earth, admin 0) y pasalo con --datos.")
    with open(datos, encoding="utf-8") as f:
        gj = json.load(f)
    W, H = [int(x) for x in a.tam.lower().split("x")]
    S = 2  # supersampling
    w, h = W * S, H * S
    lon0, lat0, lon1, lat1 = [float(x) for x in a.caja.split(",")]

    def my(lat):
        lat = max(-85.0, min(85.0, lat))
        return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))

    x0, x1 = math.radians(lon0), math.radians(lon1)
    y0, y1 = my(lat0), my(lat1)
    # ajustar la caja a la proporción de la imagen (agrandando, nunca recortando)
    cw, ch = x1 - x0, y1 - y0
    if cw / ch > w / h:
        nh = cw * h / w
        cy = (y0 + y1) / 2
        y0, y1 = cy - nh / 2, cy + nh / 2
    else:
        nw = ch * w / h
        cx = (x0 + x1) / 2
        x0, x1 = cx - nw / 2, cx + nw / 2

    def P(lon, lat):
        return ((math.radians(lon) - x0) / (x1 - x0) * w, (y1 - my(lat)) / (y1 - y0) * h)

    mar, tierra, borde = hex_rgb(a.mar), hex_rgb(a.tierra), hex_rgb(a.borde)
    resalte = hex_rgb(a.color_resalte)
    img = Image.new("RGB", (w, h), mar)
    sombra = Image.new("L", (w, h), 0)
    capa = Image.new("RGB", (w, h), mar)
    d = ImageDraw.Draw(capa)
    ds = ImageDraw.Draw(sombra)
    resaltar = [x.strip().lower() for x in a.resaltar.split(",") if x.strip()] if a.resaltar else []
    campos = ("NAME", "ADMIN", "NAME_LONG", "NAME_ES", "NAME_PT", "ISO_A3", "ADM0_A3", "SOVEREIGNT")

    def anillos(geom):
        if geom["type"] == "Polygon":
            yield geom["coordinates"]
        elif geom["type"] == "MultiPolygon":
            for p in geom["coordinates"]:
                yield p

    marcados = []
    for feat in gj["features"]:
        props = feat.get("properties", {})
        nombres = {str(props.get(c, "")).lower() for c in campos}
        es = bool(resaltar) and any(r in nombres for r in resaltar)
        color = resalte if es else tierra
        for poli in anillos(feat["geometry"]):
            ext = [P(x, y) for x, y in poli[0]]
            if len(ext) < 3:
                continue
            xs = [p[0] for p in ext]
            ys = [p[1] for p in ext]
            if max(xs) < 0 or min(xs) > w or max(ys) < 0 or min(ys) > h:
                continue
            ds.polygon([(x + 6 * S, y + 8 * S) for x, y in ext], fill=110)
            d.polygon(ext, fill=color)
            for hueco in poli[1:]:
                d.polygon([P(x, y) for x, y in hueco], fill=mar)
            d.line(ext + [ext[0]], fill=borde, width=max(1, int(a.grosor * S)), joint="curve")
            if es:
                marcados.append(ext)
    sombra = sombra.filter(ImageFilter.GaussianBlur(10 * S))
    oscuro = Image.new("RGB", (w, h), tuple(int(c * 0.55) for c in mar))
    img = Image.composite(oscuro, img, sombra)
    # pegar tierra encima de la sombra
    tierra_mask = Image.new("L", (w, h), 0)
    dm = ImageDraw.Draw(tierra_mask)
    for feat in gj["features"]:
        for poli in anillos(feat["geometry"]):
            ext = [P(x, y) for x, y in poli[0]]
            if len(ext) >= 3:
                dm.polygon(ext, fill=255)
                for hueco in poli[1:]:
                    dm.polygon([P(x, y) for x, y in hueco], fill=0)
    tierra_mask = tierra_mask.point(lambda v: 255 if v else 0)
    img.paste(capa, (0, 0), tierra_mask)
    # puntos con nombre
    fnt_ruta = buscar_fuente(None)
    dp = ImageDraw.Draw(img)
    if a.puntos:
        for item in a.puntos.split(";"):
            if not item.strip():
                continue
            nombre, coords = item.rsplit(":", 1)
            lon, lat = [float(x) for x in coords.split(",")]
            px, py = P(lon, lat)
            r = 16 * S
            dp.ellipse([px - r * 1.8, py - r * 1.8, px + r * 1.8, py + r * 1.8], outline=(255, 255, 255), width=4 * S)
            dp.ellipse([px - r, py - r, px + r, py + r], fill=hex_rgb(a.color_punto), outline=(255, 255, 255), width=3 * S)
            if nombre.strip():
                f = fuente(fnt_ruta, int(a.tam_texto * S))
                dp.text((px + r * 2.4, py), nombre.strip(), font=f, anchor="lm", fill=(255, 255, 255),
                        stroke_width=6 * S, stroke_fill=(20, 20, 20))
    img = img.resize((W, H), Image.LANCZOS)
    img.save(a.salida)
    print("mapa ->", a.salida, f"({W}x{H})", f"{len(marcados)} polígonos resaltados" if resaltar else "")
    if resaltar and not marcados:
        print("AVISO: no encontré ningún país con esos nombres (probá el nombre en inglés o el código ISO de 3 letras)")


# ---------------------------------------------------------------- svg

def cmd_svg(a):
    """Convierte SVG a PNG del tamaño pedido (cairosvg, rsvg-convert o inkscape)."""
    W, H = [int(x) for x in a.tam.lower().split("x")]
    for entrada in a.archivos:
        salida = os.path.splitext(entrada)[0] + ".png"
        hecho = False
        try:
            import cairosvg
        except ImportError:
            subprocess.run([sys.executable, "-m", "pip", "install", "-q", "cairosvg"])
            try:
                import cairosvg
            except ImportError:
                cairosvg = None
        if cairosvg:
            try:
                cairosvg.svg2png(url=entrada, write_to=salida, output_width=W, output_height=H)
                hecho = True
            except Exception as ex:
                print("cairosvg falló:", ex)
        if not hecho and shutil.which("rsvg-convert"):
            hecho = subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", salida, entrada]).returncode == 0
        if not hecho and shutil.which("inkscape"):
            hecho = subprocess.run(["inkscape", entrada, "-w", str(W), "-h", str(H), "-o", salida]).returncode == 0
        if not hecho:
            sys.exit(f"No pude convertir {entrada}. Dibujá la imagen con Pillow en lugar de SVG.")
        print(entrada, "->", salida)


# ---------------------------------------------------------------- hojas

def grilla(imagenes, etiquetas, cols, ancho_celda, salida, titulo=None):
    if not imagenes:
        return
    fnt = fuente(buscar_fuente(None), max(14, ancho_celda // 12))
    asp = imagenes[0].height / imagenes[0].width
    alto_celda = int(ancho_celda * asp)
    filas = math.ceil(len(imagenes) / cols)
    pad = 8
    top = 40 if titulo else 0
    hoja = Image.new("RGB", (cols * (ancho_celda + pad) + pad, top + filas * (alto_celda + pad) + pad), (25, 25, 25))
    d = ImageDraw.Draw(hoja)
    if titulo:
        d.text((pad, 8), titulo, font=fnt, fill=(255, 255, 255))
    for i, (im, et) in enumerate(zip(imagenes, etiquetas)):
        x = pad + (i % cols) * (ancho_celda + pad)
        y = top + pad + (i // cols) * (alto_celda + pad)
        hoja.paste(im.convert("RGB").resize((ancho_celda, alto_celda), Image.LANCZOS), (x, y))
        d.text((x + 6, y + 4), et, font=fnt, fill=(255, 230, 0), stroke_width=3, stroke_fill=(0, 0, 0))
    hoja.save(salida, quality=90)
    print("hoja ->", salida)


ESTILO_FOTO = (" Photorealistic documentary photograph, National Geographic style, natural light, high detail, "
               "sharp focus, realistic textures, subtle film grain, vertical composition. No text, no letters, "
               "no logos, no watermark. Anonymous people only, five fingers on each hand.")


def cmd_fotos(a):
    """Fotos realistas para las escenas con "foto": {"prompt": ...}. Usa Cloudflare Workers AI si hay
    cuenta (--cuenta o CLOUDFLARE_ACCOUNT_ID; token en CLOUDFLARE_API_TOKEN o inyectado por el proxy).
    Si no hay generador, escribe prompts_fotos.md para que el usuario las haga y las suba."""
    import base64
    cfg = cargar_proyecto(a.proyecto)
    pend = []
    for e in cfg["escenas"]:
        f = e.get("foto")
        if not f:
            continue
        ruta = e.get("imagen") or f"fotos/{e['id']:02d}.jpg"
        e["imagen"] = ruta
        if a.rehacer and e["id"] in a.rehacer or not os.path.exists(os.path.join(a.proyecto, ruta)):
            pend.append((e, f["prompt"] + " " + cfg.get("estilo_fotos", "") + ESTILO_FOTO, ruta))
    with open(os.path.join(a.proyecto, "escenas.json"), "w", encoding="utf-8") as fh:
        json.dump(cfg, fh, ensure_ascii=False, indent=1)
    if not pend:
        print("Todas las fotos ya están.")
        return
    cuenta = a.cuenta or os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    hechas = 0
    if cuenta:
        import urllib.error, urllib.request, uuid
        token = os.environ.get("CLOUDFLARE_API_TOKEN", "proxy-injected")
        url = f"https://api.cloudflare.com/client/v4/accounts/{cuenta}/ai/run/{a.modelo}"
        for e, prompt, ruta in pend:
            frontera = uuid.uuid4().hex
            partes = []
            for k, v in (("prompt", prompt), ("width", "1088" if a.vertical else "1920"),
                         ("height", "1920" if a.vertical else "1088")):
                partes.append(f'--{frontera}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n')
            cuerpo = ("".join(partes) + f"--{frontera}--\r\n").encode()
            req = urllib.request.Request(url, data=cuerpo, method="POST", headers={
                "Authorization": f"Bearer {token}", "Content-Type": f"multipart/form-data; boundary={frontera}"})
            try:
                for intento in range(4):
                    try:
                        with urllib.request.urlopen(req, timeout=240) as r:
                            datos, tipo = r.read(), r.headers.get("content-type", "")
                        break
                    except urllib.error.HTTPError as he:
                        if he.code not in (429, 500, 502, 503) or intento == 3:
                            raise
                        time.sleep(20 * (intento + 1))
                img = datos if tipo.startswith("image/") else base64.b64decode(json.loads(datos)["result"]["image"])
                os.makedirs(os.path.dirname(os.path.join(a.proyecto, ruta)), exist_ok=True)
                open(os.path.join(a.proyecto, ruta), "wb").write(img)
                hechas += 1
                print(f"escena {e['id']}: {ruta}")
            except Exception as ex:
                print(f"escena {e['id']}: no se pudo generar ({ex})")
    faltan = [(e, p, r) for e, p, r in pend if not os.path.exists(os.path.join(a.proyecto, r))]
    if faltan:
        sal = os.path.join(a.proyecto, "prompts_fotos.md")
        with open(sal, "w", encoding="utf-8") as fh:
            fh.write("# Fotos para generar\n\nGenerá cada una en formato vertical 9:16 y subila con el nombre indicado.\n\n")
            for e, p, r in faltan:
                fh.write(f"## Escena {e['id']} → `{os.path.basename(r)}`\n\nVoz: {e.get('dice', '')}\n\n```\n{p}\n```\n\n")
        print(f"Faltan {len(faltan)} fotos: prompts en {sal}")


def cmd_hoja(a):
    cfg = cargar_proyecto(a.proyecto)
    ims, ets = [], []
    W, H = lienzo(cfg)
    for e in cfg["escenas"]:
        if e.get("mapa"):
            import mapas
            dur = e["fin"] - e["inicio"]
            dd = os.path.join(a.proyecto, cfg.get("datos", "datos"))
            if (e["mapa"].get("estilo") or cfg.get("estilo_mapa", "3d")) == "3d":
                import mapas3d
                im = mapas3d.EscenaMapa(e["mapa"], dur, W, H, cfg.get("fps", 30), dd,
                                        buscar_fuente(a.proyecto)).cuadro(dur - 0.04)
            else:
                im = mapas.cuadro(e["mapa"], dur, dur, W // 2, H // 2, dd, buscar_fuente(a.proyecto), S=1)
            if e.get("texto"):
                dibujar_titulo(im, e["texto"], 1.0, fuente_titulo(a.proyecto, cfg), im.width, im.height,
                               hex_rgb(e.get("color_texto", cfg.get("color_resalte", "#FFD60A"))))
            ims.append(im)
            ets.append(f"{e.get('id', len(ims))}  {e['inicio']:.1f}s mapa")
            continue
        ruta = e.get("imagen") or e["capas"][0]["imagen"]
        im = Image.open(os.path.join(a.proyecto, ruta)).convert("RGBA")
        if e.get("capas"):
            for c in e["capas"][1:]:
                top = Image.open(os.path.join(a.proyecto, c["imagen"])).convert("RGBA").resize(im.size)
                im = Image.alpha_composite(im, top)
        ims.append(im)
        ets.append(f"{e.get('id', len(ims))}  {e['inicio']:.1f}s")
    vertical = cfg.get("formato", "vertical") == "vertical"
    cols = 6 if vertical else 4
    tam = 240 if vertical else 400
    por_hoja = cols * (4 if vertical else 5)
    for n in range(0, len(ims), por_hoja):
        salida = os.path.join(a.proyecto, f"hoja_{n // por_hoja + 1}.jpg")
        grilla(ims[n:n + por_hoja], ets[n:n + por_hoja], cols, tam, salida)


def cmd_revisar(a):
    import tempfile
    tmp = tempfile.mkdtemp()
    fps = 1.0 / a.cada
    subprocess.run([ff(), "-hide_banner", "-loglevel", "error", "-i", a.video, "-vf",
                    f"fps={fps},scale=360:-2", os.path.join(tmp, "f_%05d.jpg")], check=True)
    archivos = sorted(os.listdir(tmp))
    ims = [Image.open(os.path.join(tmp, x)) for x in archivos]
    ets = [f"{i * a.cada:.1f}s" for i in range(len(ims))]
    vertical = ims and ims[0].height > ims[0].width
    cols = 8 if vertical else 5
    por_hoja = cols * (4 if vertical else 6)
    base = os.path.splitext(a.video)[0]
    for n in range(0, len(ims), por_hoja):
        grilla(ims[n:n + por_hoja], ets[n:n + por_hoja], cols, 200 if vertical else 300,
               f"{base}_revision_{n // por_hoja + 1}.jpg")
    shutil.rmtree(tmp)


# ---------------------------------------------------------------- render

MOVS = ("acercar", "alejar", "izquierda", "derecha", "subir", "bajar", "quieto")


def caja_camara(iw, ih, W, H, mov, t, prof=1.0, intensidad=1.0):
    """Devuelve la caja (x0,y0,x1,y1) a recortar de una imagen iw x ih para el instante t (0..1)."""
    # mayor rectángulo con la proporción del lienzo que entra en la imagen
    if iw / ih > W / H:
        ch = ih
        cw = ih * W / H
    else:
        cw = iw
        ch = iw * H / W
    k = 0.12 * intensidad * prof
    p = 0.10 * intensidad * prof
    e = suave(t)
    z = 1.0
    dx = dy = 0.0
    if mov == "acercar":
        z = 1 + k * e
    elif mov == "alejar":
        z = 1 + k * (1 - e)
    elif mov in ("izquierda", "derecha"):
        z = 1 + p
        s = (e - 0.5) * (1 if mov == "izquierda" else -1)
        dx = s * 2
    elif mov in ("subir", "bajar"):
        z = 1 + p
        s = (e - 0.5) * (1 if mov == "subir" else -1)
        dy = s * 2
    else:
        z = 1 + 0.03 * intensidad * prof * e
    vw, vh = cw / z, ch / z
    cx = iw / 2 + dx * (iw - vw) / 2 * 0.9
    cy = ih / 2 + dy * (ih - vh) / 2 * 0.9
    cx = min(max(cx, vw / 2), iw - vw / 2)
    cy = min(max(cy, vh / 2), ih - vh / 2)
    return (cx - vw / 2, cy - vh / 2, cx + vw / 2, cy + vh / 2)


def preparar_capa(ruta, W, H, maximo=1.6, solo_rgb=False):
    im = Image.open(ruta)
    im = im.convert("RGBA" if (im.mode in ("RGBA", "LA", "P") and not solo_rgb) else "RGB")
    # limitar tamaño para velocidad: hasta 'maximo' veces el lienzo
    esc = min(1.0, (maximo * max(W, H)) / max(im.size))
    if esc < 1.0:
        im = im.resize((int(im.width * esc), int(im.height * esc)), Image.LANCZOS)
    return im


def envolver(texto, fnt, ancho, draw):
    palabras = texto.split()
    lineas, actual = [], ""
    for p in palabras:
        prueba = (actual + " " + p).strip()
        if draw.textlength(prueba, font=fnt) <= ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    if actual:
        lineas.append(actual)
    return lineas


def armar_bloques(palabras, max_chars, max_pal):
    bloques, actual = [], []
    for w in palabras:
        txt = " ".join(x["w"] for x in actual + [w])
        corte = actual and (len(txt) > max_chars or len(actual) >= max_pal or w["s"] - actual[-1]["e"] > 0.6)
        if corte:
            bloques.append(actual)
            actual = []
        actual.append(w)
        if re.search(r"[.!?…]$", w["w"]):
            bloques.append(actual)
            actual = []
    if actual:
        bloques.append(actual)
    out = []
    for i, b in enumerate(bloques):
        ini = b[0]["s"]
        fin = bloques[i + 1][0]["s"] if i + 1 < len(bloques) else b[-1]["e"] + 0.4
        fin = min(fin, b[-1]["e"] + 0.8)
        out.append({"ini": ini, "fin": fin, "palabras": b})
    return out


class Rotulador:
    def __init__(self, cfg, proyecto, W, H):
        self.W, self.H = W, H
        self.vertical = H > W
        self.fuente = buscar_fuente(proyecto)
        self.resalte = hex_rgb(cfg.get("color_resalte", "#FFD60A"))
        self.mayus = cfg.get("subtitulos_mayusculas", True)
        est = cfg.get("subtitulos", True)
        self.activo = bool(est)
        palabras = []
        ruta = os.path.join(proyecto, "palabras.json")
        if self.activo:
            if os.path.exists(ruta):
                with open(ruta, encoding="utf-8") as f:
                    palabras = json.load(f)
            else:
                palabras = repartir_palabras(cfg)
        if self.vertical:
            self.bloques = armar_bloques(palabras, 18, 3)
            self.tam = 78
            self.y = int(H * cfg.get("altura_subtitulos", 0.70))
        else:
            self.bloques = armar_bloques(palabras, 42, 8)
            self.tam = 58
            self.y = int(H * cfg.get("altura_subtitulos", 0.86))
        self.f = fuente(self.fuente, self.tam)

    def dibujar(self, img, t):
        if not self.activo:
            return
        b = None
        for x in self.bloques:
            if x["ini"] <= t < x["fin"]:
                b = x
                break
        if not b:
            return
        d = ImageDraw.Draw(img)
        ws = [(w["w"].upper() if self.mayus else w["w"]) for w in b["palabras"]]
        esp = d.textlength(" ", font=self.f)
        anchos = [d.textlength(w, font=self.f) for w in ws]
        total = sum(anchos) + esp * (len(ws) - 1)
        maxw = self.W * 0.88
        # si no entra en una línea, partir en dos
        lineas = [list(range(len(ws)))]
        if total > maxw and len(ws) > 1:
            mitad = len(ws) // 2
            lineas = [list(range(mitad)), list(range(mitad, len(ws)))]
        # pop al aparecer
        edad = t - b["ini"]
        alto_linea = int(self.tam * 1.18)
        y0 = self.y - (len(lineas) - 1) * alto_linea // 2
        for li, idxs in enumerate(lineas):
            lw = sum(anchos[i] for i in idxs) + esp * (len(idxs) - 1)
            x = (self.W - lw) / 2
            y = y0 + li * alto_linea
            if edad < 0.12:
                y += int((0.12 - edad) / 0.12 * 18)
            for i in idxs:
                w = b["palabras"][i]
                hablando = w["s"] <= t < max(w["e"], w["s"] + 0.08)
                color = self.resalte if hablando else (255, 255, 255)
                d.text((x, y), ws[i], font=self.f, fill=color, anchor="lm",
                       stroke_width=max(4, self.tam // 11), stroke_fill=(0, 0, 0))
                x += anchos[i] + esp


def fuente_titulo(proyecto, cfg):
    """Fuente gruesa y condensada para los rótulos (Anton, se baja sola; o fuente_titulo.ttf del proyecto)."""
    for c in (cfg.get("fuente_titulo"), "fuente_titulo.ttf", "fuente_titulo.otf"):
        if c and os.path.exists(os.path.join(proyecto, c)):
            return os.path.join(proyecto, c)
    try:
        import mapas3d
        r = mapas3d.fuente_titulo(os.path.join(proyecto, cfg.get("datos", "datos")))
        if r:
            return r
    except Exception:
        pass
    return buscar_fuente(proyecto)


def dibujar_titulo(img, texto, t_escena, fnt_ruta, W, H, color):
    """Rótulo grande arriba. Con '|' se parte en líneas: la última va en color, las otras en blanco."""
    if not texto:
        return
    vertical = H > W
    tam = 150 if vertical else 110
    k = 1.0
    if t_escena < 0.18:  # entra con golpe: más grande y se asienta
        k = 1 + (0.18 - t_escena) / 0.18 * 0.25
    partes = [p.strip() for p in texto.split("|")]
    d = ImageDraw.Draw(img)
    lineas = []
    for i, p in enumerate(partes):
        col = color if (i == len(partes) - 1) else (255, 255, 255)
        t = tam if (len(partes) == 1 or i == len(partes) - 1) else int(tam * 0.8)
        f = fuente(fnt_ruta, int(t * k))
        for ln in envolver(p, f, W * 0.9, d):
            lineas.append((ln, f, col))
    y = int(H * (0.09 if vertical else 0.08))
    for ln, f, col in lineas:
        alto = int(f.size * 1.05)
        cy = y + alto // 2
        d.text((W / 2 + 7, cy + 9), ln, font=f, anchor="mm", fill=(0, 0, 0),
               stroke_width=max(7, f.size // 12), stroke_fill=(0, 0, 0))
        d.text((W / 2, cy), ln, font=f, anchor="mm", fill=col,
               stroke_width=max(7, f.size // 12), stroke_fill=(10, 10, 10))
        y += alto


def firma(obj):
    return hashlib.sha1(json.dumps(obj, sort_keys=True).encode()).hexdigest()[:16]


def trabajo(args):
    proyecto, cfg, e, idx, W, H, fps, f0, f1, salida, crf, preset, sig = args
    t0 = time.time()
    rot = Rotulador(cfg, proyecto, W, H)
    render_escena(proyecto, cfg, e, idx, W, H, fps, f0, f1, rot, salida, crf, preset)
    with open(salida + ".firma", "w") as f:
        f.write(sig)
    return f"escena {e.get('id', idx + 1)} lista ({f1 - f0} cuadros, {time.time() - t0:.1f} s)"


def render_escena(proyecto, cfg, e, idx, W, H, fps, f0, f1, rot, salida, crf, preset):
    mov = e.get("movimiento") or MOVS[idx % 6]
    intensidad = e.get("intensidad", 1.0)
    capas = []
    mapa = e.get("mapa")
    dir_datos = os.path.join(proyecto, cfg.get("datos", "datos"))
    escena_3d = None
    if mapa:
        import mapas
        if (mapa.get("estilo") or cfg.get("estilo_mapa", "3d")) == "3d":
            import mapas3d
            escena_3d = mapas3d.EscenaMapa(mapa, (f1 - f0) / fps, W, H, fps, dir_datos, buscar_fuente(proyecto))
    elif e.get("imagen"):
        capas.append((preparar_capa(os.path.join(proyecto, e["imagen"]), W, H, solo_rgb=True), 1.0))
    else:
        for c in e["capas"]:
            capas.append((preparar_capa(os.path.join(proyecto, c["imagen"]), W, H), c.get("profundidad", 1.0)))
    golpe = cfg.get("golpe_corte", True) and e.get("golpe", True)
    fnt_ruta = fuente_titulo(proyecto, cfg)
    color_titulo = hex_rgb(e.get("color_texto", cfg.get("color_resalte", "#FFD60A")))
    n = f1 - f0
    proc = subprocess.Popen([ff(), "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
                             "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                             "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-threads", "2",
                             "-pix_fmt", "yuv420p", "-r", str(fps), salida], stdin=subprocess.PIPE)
    for k in range(n):
        t = k / max(1, n - 1)
        extra = 1.0
        if golpe and k < 7:
            extra = 1 + 0.07 * (1 - suave(k / 7))
        cuadro = None
        if mapa:
            if escena_3d:
                cuadro = escena_3d.cuadro(k / fps)
            else:
                cuadro = mapas.cuadro(mapa, k / fps, n / fps, W, H, dir_datos, buscar_fuente(proyecto))
            if extra != 1.0:
                bw, bh = W / extra, H / extra
                cuadro = cuadro.resize((W, H), Image.BICUBIC,
                                       box=((W - bw) / 2, (H - bh) / 2, (W + bw) / 2, (H + bh) / 2))
        for im, prof in capas:
            x0, y0, x1, y1 = caja_camara(im.width, im.height, W, H, mov, t, prof, intensidad)
            if extra != 1.0:
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                hw, hh = (x1 - x0) / 2 / extra, (y1 - y0) / 2 / extra
                x0, y0, x1, y1 = cx - hw, cy - hh, cx + hw, cy + hh
            fr = im.resize((W, H), Image.BICUBIC, box=(x0, y0, x1, y1))
            if cuadro is None:
                cuadro = fr
            else:
                if cuadro.mode != "RGBA":
                    cuadro = cuadro.convert("RGBA")
                if fr.mode != "RGBA":
                    fr = fr.convert("RGBA")
                cuadro = Image.alpha_composite(cuadro, fr)
        cuadro = cuadro.convert("RGB")
        t_abs = (f0 + k) / fps
        dibujar_titulo(cuadro, e.get("texto"), k / fps, fnt_ruta, W, H, color_titulo)
        rot.dibujar(cuadro, t_abs)
        proc.stdin.write(cuadro.tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit(f"ffmpeg falló en la escena {e.get('id', idx + 1)}")


def mezclar_audio(proyecto, cfg, video_mudo, salida, dur):
    voz = os.path.join(proyecto, cfg.get("audio", "voz.mp3"))
    args = [ff(), "-hide_banner", "-loglevel", "error", "-y", "-i", video_mudo, "-i", voz]
    filtros = ["[1:a]aresample=48000,asplit=2[voz][vozsc]"]
    mezcla = ["[voz]"]
    n_in = 2
    musica = cfg.get("musica")
    if musica and os.path.exists(os.path.join(proyecto, musica)):
        args += ["-stream_loop", "-1", "-i", os.path.join(proyecto, musica)]
        vol = cfg.get("volumen_musica", 0.12)
        filtros.append(f"[{n_in}:a]aresample=48000,volume={vol},atrim=0:{dur:.3f},"
                       f"afade=t=out:st={max(0, dur - 2):.3f}:d=2[mus]")
        filtros.append("[mus][vozsc]sidechaincompress=threshold=0.03:ratio=6:attack=30:release=500[musd]")
        mezcla.append("[musd]")
        n_in += 1
    else:
        filtros[0] = "[1:a]aresample=48000[voz]"
    usados = {}
    for ef in cfg.get("efectos", []):
        usados[ef["archivo"]] = usados.get(ef["archivo"], 0) + 1
        if usados[ef["archivo"]] > 2:
            continue
        ruta = os.path.join(proyecto, ef["archivo"])
        if not os.path.exists(ruta):
            print("AVISO: no existe el efecto", ruta)
            continue
        args += ["-i", ruta]
        ms = int(ef["tiempo"] * 1000)
        filtros.append(f"[{n_in}:a]aresample=48000,volume={ef.get('volumen', 0.5)},adelay={ms}|{ms}[ef{n_in}]")
        mezcla.append(f"[ef{n_in}]")
        n_in += 1
    filtros.append("".join(mezcla) + f"amix=inputs={len(mezcla)}:normalize=0:duration=first,"
                   "loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    args += ["-filter_complex", ";".join(filtros), "-map", "0:v", "-map", "[a]",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
             "-t", f"{dur:.3f}", "-movflags", "+faststart", salida]
    subprocess.run(args, check=True)


def cmd_render(a):
    cfg = cargar_proyecto(a.proyecto)
    errores, avisos, dur = validar(a.proyecto, cfg)
    for x in avisos:
        print("AVISO:", x)
    if errores:
        for x in errores:
            print("ERROR:", x)
        sys.exit(1)
    W, H = lienzo(cfg)
    fps = int(cfg.get("fps", 30 if H > W else 24))
    vertical = H > W
    crf = 22 if a.rapido else cfg.get("crf", 17 if vertical else 18)
    preset = "veryfast" if a.rapido else cfg.get("preset", "slow" if vertical else "medium")
    carpeta = os.path.join(a.proyecto, "tramos")
    os.makedirs(carpeta, exist_ok=True)
    rot = Rotulador(cfg, a.proyecto, W, H)
    palabras_sig = firma(rot.bloques)
    solo = {int(x) for x in a.solo.split(",")} if a.solo else None
    inicio_reloj = time.time()
    tramos = []
    tareas = []
    # cortes J y L: el cambio de imagen se corre respecto de la voz
    esc = cfg["escenas"]
    vis = [e["inicio"] for e in esc] + [esc[-1]["fin"]]
    for i in range(1, len(esc)):
        c = (esc[i].get("corte") or "").lower()
        if c:
            d = abs(float(esc[i].get("desfase", 0.3)))
            vis[i] = esc[i]["inicio"] + (d if c == "j" else -d)
    for i in range(1, len(esc)):
        vis[i] = min(max(vis[i], vis[i - 1] + 0.5), vis[i + 1] - 0.5 if i + 1 < len(vis) - 1 else vis[i + 1] - 0.3)
    for i, e in enumerate(cfg["escenas"]):
        f0 = round(vis[i] * fps)
        f1 = round(vis[i + 1] * fps)
        salida = os.path.join(carpeta, f"tramo_{i + 1:03d}.mp4")
        tramos.append(salida)
        imgs = [e.get("imagen")] + [c["imagen"] for c in e.get("capas", [])]
        mtimes = [os.path.getmtime(os.path.join(a.proyecto, x)) for x in imgs if x]
        sig = firma({"e": e, "W": W, "H": H, "fps": fps, "crf": crf, "p": preset, "m": mtimes,
                     "pal": palabras_sig, "res": cfg.get("color_resalte"), "g": cfg.get("golpe_corte", True)})
        sig_ruta = salida + ".firma"
        hecho = os.path.exists(salida) and os.path.exists(sig_ruta) and open(sig_ruta).read() == sig
        elegida = solo is not None and e.get("id", i + 1) in solo
        if solo is not None and not elegida and os.path.exists(salida):
            continue
        if hecho and not elegida:
            continue
        tareas.append((a.proyecto, cfg, e, i, W, H, fps, f0, f1, salida, crf, preset, sig))
    pendientes = 0
    if tareas:
        from concurrent.futures import ProcessPoolExecutor, FIRST_COMPLETED, wait
        n = a.procesos or max(1, (os.cpu_count() or 2) // 2)
        print(f"{len(tareas)} escenas para renderizar con {n} procesos", flush=True)
        with ProcessPoolExecutor(n) as ex:
            cola = list(tareas)
            activos = set()
            while cola or activos:
                while cola and len(activos) < n:
                    if a.max_segundos and time.time() - inicio_reloj > a.max_segundos:
                        pendientes = len(cola)
                        cola = []
                        break
                    activos.add(ex.submit(trabajo, cola.pop(0)))
                if not activos:
                    break
                listos, activos = wait(activos, return_when=FIRST_COMPLETED)
                for fu in listos:
                    print(fu.result(), flush=True)
    if pendientes:
        print(f"FALTAN {pendientes} escenas. Volvé a correr el mismo comando para seguir (lo hecho se guarda).")
        return
    lista = os.path.join(carpeta, "lista.txt")
    with open(lista, "w") as f:
        for t in tramos:
            f.write(f"file '{os.path.abspath(t)}'\n")
    mudo = os.path.join(carpeta, "mudo.mp4")
    subprocess.run([ff(), "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0",
                    "-i", lista, "-c", "copy", mudo], check=True)
    salida = a.salida or os.path.join(a.proyecto, cfg.get("nombre", "video") + ".mp4")
    mezclar_audio(a.proyecto, cfg, mudo, salida, dur)
    print(f"LISTO -> {salida}  ({dur:.1f} s, {W}x{H}, {fps} fps, {os.path.getsize(salida) / 1e6:.1f} MB)")


# ---------------------------------------------------------------- main

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)

    s = sp.add_parser("info"); s.add_argument("proyecto"); s.set_defaults(f=cmd_info)
    s = sp.add_parser("pausas"); s.add_argument("audio")
    s.add_argument("--db", type=float, default=-35); s.add_argument("--min", type=float, default=0.25)
    s.set_defaults(f=cmd_pausas)
    s = sp.add_parser("transcribir"); s.add_argument("audio"); s.add_argument("-o", "--salida", default="palabras.json")
    s.add_argument("--modelo", default="small"); s.add_argument("--idioma", default="pt")
    s.set_defaults(f=cmd_transcribir)
    s = sp.add_parser("palabras"); s.add_argument("proyecto"); s.set_defaults(f=cmd_palabras)
    s = sp.add_parser("mapa")
    s.add_argument("--datos", default="datos/paises.geojson")
    s.add_argument("--escala", default="50m", choices=["10m", "50m", "110m"])
    s.add_argument("--caja", required=True, help="lon_min,lat_min,lon_max,lat_max")
    s.add_argument("--tam", default="1080x1920")
    s.add_argument("--resaltar", default="", help="países separados por coma (nombre en inglés o ISO3)")
    s.add_argument("--puntos", default="", help="Nombre:lon,lat;Otro:lon,lat")
    s.add_argument("--mar", default="#16324F"); s.add_argument("--tierra", default="#E8DFC8")
    s.add_argument("--borde", default="#6B5E4A"); s.add_argument("--grosor", type=float, default=1.5)
    s.add_argument("--color-resalte", dest="color_resalte", default="#E63946")
    s.add_argument("--color-punto", dest="color_punto", default="#FFD60A")
    s.add_argument("--tam-texto", dest="tam_texto", type=int, default=56)
    s.add_argument("-o", "--salida", default="mapa.png")
    s.set_defaults(f=cmd_mapa)
    s = sp.add_parser("svg"); s.add_argument("archivos", nargs="+")
    s.add_argument("--tam", default="1620x2880", help="ancho x alto del PNG (1,5 veces el video)")
    s.set_defaults(f=cmd_svg)
    s = sp.add_parser("fotos"); s.add_argument("proyecto"); s.add_argument("--cuenta")
    s.add_argument("--modelo", default="@cf/black-forest-labs/flux-2-klein-9b")
    s.add_argument("--horizontal", dest="vertical", action="store_false")
    s.add_argument("--rehacer", type=lambda v: [int(x) for x in v.split(",") if x], default=[])
    s.set_defaults(f=cmd_fotos)
    s = sp.add_parser("hoja"); s.add_argument("proyecto"); s.set_defaults(f=cmd_hoja)
    s = sp.add_parser("render"); s.add_argument("proyecto")
    s.add_argument("--solo", default="", help="ids de escenas a rehacer, ej. 3,7")
    s.add_argument("--rapido", action="store_true", help="borrador de baja calidad")
    s.add_argument("--max-segundos", dest="max_segundos", type=float, default=0,
                   help="cortar después de N segundos y seguir en otra llamada")
    s.add_argument("--procesos", type=int, default=0, help="escenas en paralelo (por defecto, mitad de los núcleos)")
    s.add_argument("-o", "--salida", default="")
    s.set_defaults(f=cmd_render)
    s = sp.add_parser("revisar"); s.add_argument("video"); s.add_argument("--cada", type=float, default=0.5)
    s.set_defaults(f=cmd_revisar)
    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
