# hoja.py salida.jpg t1 t2 ... -> mosaico de capturas ya renderizadas (salida/foto_t.jpg)
import sys; from PIL import Image, ImageDraw
out, ts = sys.argv[1], sys.argv[2:]; c = 4; w, h = 360, 640; r = (len(ts) + c - 1) // c
S = Image.new('RGB', (c * w, r * h))
for i, t in enumerate(ts):
    im = Image.open(f'salida/foto_{t}.jpg').resize((w, h)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 90, 30), fill=(0, 0, 0)); d.text((6, 6), t, fill=(255, 255, 255))
    S.paste(im, ((i % c) * w, (i // c) * h))
S.save(out, quality=85)
