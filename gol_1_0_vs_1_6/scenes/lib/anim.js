// Animação das cenas para o vídeo. Só age em modo vídeo (?g=<início global>&d=<duração>):
// sem esses parâmetros a página continua sendo a cena estática aprovada.
// Cada cena registra funções on(t => ...) com t em segundos locais; o renderizador chama
// window.setT(t) quadro a quadro (30 fps) e tira a captura. Tudo é determinístico.
export const Q = new URLSearchParams(location.search);
export const VIDEO = Q.has('g');
export const G0 = +(Q.get('g') || 0), DUR = +(Q.get('d') || 5);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (t, t0, d) => clamp((t - t0) / d);
export const ease = {
  out: x => 1 - (1 - x) ** 3,
  inout: x => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2,
  back: x => { const c = 1.9, c3 = c + 1; return 1 + c3 * (x - 1) ** 3 + c * (x - 1) ** 2; },
};
const fns = []; const punches = [];
let hook = null;
export const on = f => fns.push(f);
export const onFrame = f => { hook = f; };          // render assíncrono (cenas 3D)
export const punch = (t0, k = 0.035) => punches.push([t0, k]);

// ---- efeitos ---------------------------------------------------------------------------
export function hide(el) { on(() => { el.style.opacity = 0; }); }
export function pop(el, t0, d = 0.4, s0 = 0.3) {
  on(t => { const p = prog(t, t0, d); el.style.opacity = clamp(p * 4); el.style.scale = String(s0 + (1 - s0) * ease.back(p)); });
}
export function fade(el, t0, d = 0.4) { on(t => { el.style.opacity = ease.out(prog(t, t0, d)); }); }
export function slide(el, t0, dx, dy = 0, d = 0.45) {
  on(t => { const p = ease.out(prog(t, t0, d)); el.style.opacity = clamp(prog(t, t0, d * 0.4)); el.style.translate = `${dx * (1 - p)}px ${dy * (1 - p)}px`; });
}
export function drawPath(path, t0, d = 0.45) {
  const mk = path.getAttribute('marker-end');
  on(t => {
    const L = path.getTotalLength(), p = ease.out(prog(t, t0, d));
    path.style.strokeDasharray = `${L} ${L + 50}`; path.style.strokeDashoffset = L * (1 - p);
    path.style.opacity = p > 0 ? 1 : 0;
    if (mk) { if (p >= 0.98) path.setAttribute('marker-end', mk); else path.removeAttribute('marker-end'); }
  });
}
// etiqueta criada por base.label(): seta desenha e etiqueta salta
export function label(el, t0) { pop(el, t0 + 0.12, 0.35, 0.5); if (el.arrow) drawPath(el.arrow, t0, 0.35); }
// contador numérico
export function count(el, t0, to, d = 0.5, from = 0) {
  const node = [...el.childNodes].find(n => n.nodeType === 3);
  on(t => { node.textContent = String(Math.round(from + (to - from) * ease.out(prog(t, t0, d)))); });
}
// tremida de motor (px), entre t0 e t1
export function shake(el, t0, t1, a = 3) {
  on(t => {
    const k = t >= t0 && t < t1 ? a * Math.min(1, (t - t0) / 0.1, (t1 - t) / 0.15) : 0;
    el.style.rotate = k ? `${Math.sin(t * 97) * k * 0.12}deg` : '0deg';
    el.style.translate = k ? `${Math.sin(t * 83) * k}px ${Math.cos(t * 71) * k * 0.6}px` : '0px 0px';
  });
}

// ---- câmera, legendas e setT ----------------------------------------------------------
// O quadro inteiro encolhe para 87% e desce 36 px: assim a faixa de legenda (y ≈ 1490–1590)
// e a área dos botões do Instagram ficam livres.
const SC = 0.87, TY = 36, LEG_Y = 1488;
export async function init() {
  if (!VIDEO) return;
  const c = document.getElementById('c');
  const cam = document.createElement('div'); cam.id = 'cam';
  Object.assign(cam.style, { position: 'absolute', left: 0, top: 0, width: '1080px', height: '1920px', transformOrigin: '540px 0', transform: `translateY(${TY}px) scale(${SC})` });
  c.parentNode.insertBefore(cam, c); cam.appendChild(c);
  c.style.transformOrigin = '540px 860px';
  document.body.style.cssText += ';width:1080px;height:1920px;position:relative;overflow:hidden';
  const st = document.createElement('style');
  st.textContent = `#leg{position:absolute;left:0;width:1080px;top:${LEG_Y}px;text-align:center;pointer-events:none}
  #leg span.lg{display:inline-block;background:#fff;border:5px solid #101a3a;border-radius:20px;padding:6px 28px 10px;font:700 64px/1.15 Oswald;letter-spacing:1px;color:#101a3a;text-transform:uppercase;white-space:nowrap;box-shadow:0 8px 0 rgba(16,26,58,.15)}
  #leg i{font-style:normal}#leg i.on{color:#e2372c}`;
  document.head.appendChild(st);
  const leg = document.createElement('div'); leg.id = 'leg'; document.body.appendChild(leg);
  const legs = await (await fetch('http://local/subtitles/legendas.json')).json();
  let cur = null, box = null, words = [];
  function sub(g) {
    const L = legs.find(l => g >= l.i && g < l.f);
    if (L !== cur) {
      cur = L; leg.innerHTML = '';
      if (L) {
        box = document.createElement('span'); box.className = 'lg'; leg.appendChild(box);
        words = L.p.map((w, k) => { const e = document.createElement('i'); e.textContent = w.w; box.appendChild(e); if (k < L.p.length - 1) box.appendChild(document.createTextNode(' ')); return e; });
        let fs = 64; while (box.getBoundingClientRect().width > 860 && fs > 40) { fs -= 2; box.style.fontSize = fs + 'px'; }
      }
    }
    if (!L) return;
    let k = 0; L.p.forEach((w, j) => { if (g >= w.i) k = j; });
    words.forEach((e, j) => e.classList.toggle('on', j === k));
    const p = prog(g, L.i, 0.14); box.style.scale = String(0.86 + 0.14 * ease.back(p)); box.style.opacity = clamp(p * 3);
  }
  window.setT = async t => {
    for (const f of fns) f(t);
    let z = 1 + 0.07 * (1 - ease.out(prog(t, 0, 0.32))) + 0.03 * clamp(t / DUR);
    for (const [t0, k] of punches) if (t >= t0) z += k * (1 - ease.out(prog(t, t0, 0.3)));
    c.style.transform = `scale(${z})`;
    sub(G0 + t);
    if (hook) await hook(t);
  };
}
