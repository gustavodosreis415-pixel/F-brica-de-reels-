# Uso: python3 autojitter.py gera_X.py X.sculta X.glb
# Compila; se uma peça falhar (booleana não-manifold), mexe ±0.6% nos números da linha dela e tenta de novo.
import sys, re, subprocess, random
gen, scl, glb = sys.argv[1:4]
random.seed(3)
for it in range(80):
    subprocess.run(['python3', gen], capture_output=True)
    r = subprocess.run(f'npx -y sculta-3d eval --strict --scene --out {glb} {scl}', shell=True, capture_output=True, text=True)
    out = r.stdout + r.stderr
    m = re.search(r"violation on '([\w]+)'", out)
    if not m:
        print(it, out.splitlines()[0][:120]); break
    part = m.group(1); s = open(gen).read()
    k = s.find(f"'{part} = "); k = s.find(f"{part} = ") if k < 0 else k
    i = s.rfind('\n', 0, k) + 1; j = s.index('\n', k); line = s[i:j]
    if 'intersect(' not in line:
        print('não sei mexer em', part, out[:300]); break
    a = line.index('intersect(')
    nl = line[:a] + re.sub(r'-?\d+\.\d+', lambda mm: '%.4f' % (float(mm.group(0)) * (1 + random.uniform(-0.006, 0.006))) if abs(float(mm.group(0))) > 0.05 else mm.group(0), line[a:])
    open(gen, 'w').write(s[:i] + nl + s[j:])
    print(it, 'mexi em', part)
