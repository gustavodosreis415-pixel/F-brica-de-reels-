# hoja.py salida.jpg col t1 t2 ... -> mosaico de salida/foto_t.jpg
import sys; from PIL import Image, ImageDraw
out, c, ts = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; w, h = 360, 640; r = (len(ts) + c - 1) // c
S = Image.new('RGB', (c * w, r * h))
for i, t in enumerate(ts):
    im = Image.open(f'salida/foto_{t}.jpg').resize((w, h), Image.LANCZOS); ImageDraw.Draw(im).text((8, 6), t, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0)); S.paste(im, ((i % c) * w, (i // c) * h))
S.save(out, quality=88)
