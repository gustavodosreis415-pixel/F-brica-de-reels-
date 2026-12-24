"""Compara vistas de publicaciones previamente seleccionadas como equivalentes."""
import json
import statistics
import sys

def comparar(datos):
    objetivo = datos["objetivo"]
    controles = datos["controles"]
    ids = set()
    for fila in [objetivo, *controles]:
        clave = fila["id"]
        if not isinstance(clave, str) or not clave.strip() or clave.strip() in ids:
            raise ValueError("ID vacío o repetido")
        ids.add(clave.strip())
        if type(fila["vistas"]) is not int or fila["vistas"] < 0:
            raise ValueError("Se requieren vistas enteras no negativas")
    base = statistics.median(x["vistas"] for x in controles) if controles else None
    razon = round(objetivo["vistas"] / base, 3) if base and len(controles) >= 5 else None
    return dict(n=len(controles), mediana=base, multiplo=razon)

if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as archivo:
        print(json.dumps(comparar(json.load(archivo))))
