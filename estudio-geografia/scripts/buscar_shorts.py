#!/usr/bin/env python3
"""Shorts recientes de YouTube con fecha, vistas y duración (datos públicos de la página).
Uso: buscar_shorts.py [--pais MX] [--detalles 12] [--salida f.json] ["búsqueda" ...]
La lista sale de la búsqueda filtrada a "Shorts" y "este mes" (vistas redondeadas). Solo se abre la página
de los primeros, para fecha y duración. Va despacio y se detiene si YouTube limita: no aumentar el ritmo."""
import argparse, datetime as dt, json, re, sys, time, urllib.error, urllib.parse, urllib.request

BUSQUEDAS = ["geografia", "geografia curiosidades", "datos de paises", "frontera mas extraña", "isla mas remota",
    "por que nadie vive en", "mapa curiosidades", "lugares que no parecen reales", "paises del mundo",
    "mexico geografia", "argentina geografia", "bolivia mar", "chile curiosidades pais", "que pasaria si pais",
    "geography facts", "map facts"]
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36",
      "Accept-Language": "es-419,es;q=0.9"}
FILTRO = "EgQIBBAJ"  # Shorts de este mes, por relevancia

class Limitado(Exception): pass

class SinSalto(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, url):
        if "google.com/sorry" in url: raise Limitado("YouTube pide verificación")
        return super().redirect_request(req, fp, code, msg, headers, url)

ABRIR = urllib.request.build_opener(SinSalto)

def bajar(url):
    time.sleep(1)
    try:
        with ABRIR.open(urllib.request.Request(url, headers=UA), timeout=25) as r:
            return r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code == 429: raise Limitado("HTTP 429")
        raise

def json_tras(h, nombre):
    m = re.search(nombre + r"\s*=\s*", h)
    return json.JSONDecoder().raw_decode(h[m.end():])[0]

def nodos(x, clave):
    if isinstance(x, dict):
        if clave in x: yield x[clave]
        for v in x.values(): yield from nodos(v, clave)
    elif isinstance(x, list):
        for v in x: yield from nodos(v, clave)

def numero(t):
    m = re.search(r"([\d.,]+)\s*(k|mil(?!l)|m\b|mill\w*|b\b)?", t.lower().replace("\xa0", " "))
    if not m: return 0
    u = m[2] or ""
    if not u: return int(re.sub(r"\D", "", m[1]) or 0)
    return round(float(m[1].replace(",", ".")) * (1e3 if u in ("k", "mil") else 1e6 if u[0] == "m" else 1e9))

def buscar(frase, sp, pais):
    h = bajar("https://www.youtube.com/results?" + urllib.parse.urlencode(
        {"search_query": frase, "sp": sp, "gl": pais, "hl": "es-419"}))
    datos = json_tras(h, "ytInitialData"); filas = []
    for n in nodos(datos, "shortsLockupViewModel"):
        vid = re.search(r'"videoId": "([\w-]{11})"', json.dumps(n))
        m = re.match(r"(.*), ([^,]*(?:,\d+)?[^,]*?) (?:de )?(?:vistas|visualizaciones), (hace [^,-]+)", n.get("accessibilityText", ""), re.S)
        if vid and m: filas.append((vid[1], m[1], m[2], m[3].strip(), ""))
    for n in nodos(datos, "videoRenderer"):
        if "/shorts/" in json.dumps(n.get("navigationEndpoint", {})):
            filas.append((n["videoId"], n["title"]["runs"][0]["text"], n.get("viewCountText", {}).get("simpleText", ""),
                          n.get("publishedTimeText", {}).get("simpleText", ""), n.get("ownerText", {}).get("runs", [{}])[0].get("text", "")))
    for vid, titulo, vistas, hace, canal in filas:
        yield {"id": vid, "url": "https://www.youtube.com/shorts/" + vid, "titulo": titulo, "vistas": numero(vistas),
               "hace": hace, "canal": canal, "busqueda": frase}

def detalle(d):
    r = json_tras(bajar(f"https://www.youtube.com/watch?v={d['id']}&hl=es-419"), "ytInitialPlayerResponse")
    v, mf = r["videoDetails"], r["microformat"]["playerMicroformatRenderer"]
    d.update(canal=v["author"], vistas=int(v["viewCount"]), segundos=int(v["lengthSeconds"]), publicado=mf["publishDate"][:10])
    d["dias"] = (dt.datetime.now(dt.timezone.utc).date() - dt.date.fromisoformat(d["publicado"])).days

def main():
    p = argparse.ArgumentParser(); p.add_argument("frases", nargs="*")
    p.add_argument("--pais", default="MX"); p.add_argument("--detalles", type=int, default=12); p.add_argument("--salida")
    a = p.parse_args(); vistos = {}; limitado = False
    try:
        for f in a.frases or BUSQUEDAS:
            try:
                for d in buscar(f, FILTRO, a.pais): vistos.setdefault(d["id"], d)
            except (Limitado, KeyboardInterrupt): raise
            except Exception as e: print(f"fallo búsqueda {f!r}: {type(e).__name__} {e}", file=sys.stderr)
        for d in sorted(vistos.values(), key=lambda d: -d["vistas"])[:a.detalles]:
            try: detalle(d)
            except Limitado: raise
            except Exception as e: print(f"fallo detalle {d['id']}: {type(e).__name__} {e}", file=sys.stderr)
    except Limitado as e:
        limitado = True; print(f"DETENIDO: {e}. Esperar un rato; resultados parciales.", file=sys.stderr)
    lista = sorted(vistos.values(), key=lambda d: -d["vistas"])
    for d in lista:
        print(f"{d['vistas']:>11,}  {d.get('publicado') or d['hace']:15}  {str(d.get('segundos', '?')):>3}s  {d.get('canal', '')[:20]:20}  {d['titulo'][:100]}  {d['url']}")
    print(f"{len(lista)} Shorts, {sum('publicado' in d for d in lista)} con fecha exacta", file=sys.stderr)
    if a.salida: json.dump(lista, open(a.salida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0 if lista and not limitado else 1

if __name__ == "__main__": sys.exit(main())
