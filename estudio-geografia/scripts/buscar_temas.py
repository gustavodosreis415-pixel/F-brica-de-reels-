#!/usr/bin/env python3
"""Autocompletado de YouTube por país: qué escribe la gente en el buscador.
Uso: buscar_temas.py [--paises MX,AR] [--salida archivo.json] ["frase" ...]
No informa cantidad de búsquedas: solo sugerencias, en qué países salen y en qué puesto."""
import argparse, json, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

SEMILLAS = ["por que el pais", "por que la isla", "por que la frontera", "por que mexico", "por que argentina",
    "por que chile", "por que brasil", "por que bolivia", "que pasaria si mexico", "que pasaria si argentina",
    "que hay en el fondo de", "el lugar mas", "el pais mas", "la ciudad mas", "la isla mas", "la frontera mas",
    "lugares que no parecen reales", "lugares prohibidos", "por que nadie vive en", "geografia imposible",
    "geografia curiosidades", "donde queda", "por que no se puede", "mapa de"]

def sugerencias(frase, pais):
    q = urllib.parse.urlencode({"client": "firefox", "ds": "yt", "hl": "es-419", "gl": pais, "q": frase,
                                "ie": "utf-8", "oe": "utf-8"})
    with urllib.request.urlopen("https://suggestqueries.google.com/complete/search?" + q, timeout=20) as r:
        return json.loads(r.read().decode("utf-8", "replace"))[1]

def main():
    p = argparse.ArgumentParser()
    p.add_argument("frases", nargs="*"); p.add_argument("--paises", default="MX,AR,CO,PE,CL"); p.add_argument("--salida")
    a = p.parse_args()
    res, fallos, paises = {}, 0, a.paises.split(",")
    pares = [(f, c) for f in (a.frases or SEMILLAS) for c in paises]
    def pedir(par):
        try: return par, sugerencias(*par), None
        except Exception as e: return par, [], e
    with ThreadPoolExecutor(5) as ex:
        for (frase, pais), lista, error in ex.map(pedir, pares):
            if error:
                fallos += 1; print(f"fallo {frase!r} {pais}: {error}", file=sys.stderr)
            for puesto, s in enumerate(lista, 1):
                res.setdefault(s, {"semilla": frase, "paises": {}})["paises"][pais] = puesto
    orden = sorted(res.items(), key=lambda x: (-len(x[1]["paises"]), min(x[1]["paises"].values())))
    for s, d in orden:
        print(f"{len(d['paises'])}/{len(paises)}  {s}  [{', '.join(f'{k}:{v}' for k, v in d['paises'].items())}]")
    if a.salida:
        json.dump(dict(orden), open(a.salida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(res)} sugerencias, {fallos} fallos", file=sys.stderr)
    return 1 if not res else 0

if __name__ == "__main__":
    sys.exit(main())
