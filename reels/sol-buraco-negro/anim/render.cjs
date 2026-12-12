// Renderiza la animación: node render.cjs --w 720 --h 1280 [--fps 30] [--from 0 --to 24] [--fotos 0.5,3] --out DIR
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const W = +(args.w || 720), H = +(args.h || 1280), FPS = +(args.fps || 30);
const OUT = args.out || 'frames';
const DIR = __dirname;
fs.mkdirSync(OUT, { recursive: true });

const b64 = (f) => fs.readFileSync(path.join(DIR, f)).toString('base64');
const shader = fs.readFileSync(path.join(DIR, 'shader.glsl'), 'utf8');
const palabras = fs.readFileSync(path.join(DIR, '..', 'palabras.json'), 'utf8');
const tl = fs.readFileSync(path.join(DIR, 'timeline.js'), 'utf8');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(data:font/ttf;base64,${b64('anton.ttf')})}
@font-face{font-family:Mont;font-weight:900;src:url(data:font/ttf;base64,${b64('mont900.ttf')})}
@font-face{font-family:Mont;font-weight:800;src:url(data:font/ttf;base64,${b64('mont800.ttf')})}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#000}
#wrap{position:absolute;inset:0;overflow:hidden}
canvas{position:absolute;left:0;top:0;width:1080px;height:1920px;transform-origin:50% 50%}
#flash{position:absolute;inset:0;background:#fff;opacity:0}
#big{position:absolute;left:40px;right:40px;top:210px;text-align:center;font-family:Anton;font-size:150px;line-height:1.0;color:#fff;
  letter-spacing:1px;-webkit-text-stroke:12px #000;paint-order:stroke fill;
  text-shadow:0 0 30px rgba(0,0,0,.9),0 0 60px rgba(0,0,0,.6);transform-origin:50% 40%}
#big .y{color:#FFD23F}
#big .big2{font-size:190px}
#sub{position:absolute;left:60px;right:60px;top:1415px;text-align:center;font-family:Mont;font-weight:900;font-size:76px;line-height:1.12;color:#fff;
  -webkit-text-stroke:11px #000;paint-order:stroke fill;text-shadow:0 5px 14px rgba(0,0,0,.85)}
#sub .w{display:inline-block;margin:0 .1em}
#sub .hid{visibility:hidden}
#sub .nw{transform:scale(1.12)}
.lab{position:absolute;font-family:Mont;font-weight:800;color:#fff;font-size:44px;letter-spacing:3px;-webkit-text-stroke:7px #000;paint-order:stroke fill;
  text-shadow:0 0 12px #000;white-space:nowrap;transform:translate(-50%,0)}
.ring{position:absolute;border:4px solid rgba(255,255,255,.95);border-radius:50%;box-shadow:0 0 10px rgba(0,0,0,.8),inset 0 0 6px rgba(0,0,0,.6);transform:translate(-50%,-50%)}
.line{position:absolute;width:3px;background:rgba(255,255,255,.95);box-shadow:0 0 6px #000;transform:translate(-50%,0)}
</style></head><body>
<div id="wrap"><canvas id="c" width="${W}" height="${H}"></canvas></div>
<div id="labels"></div><div id="big"></div><div id="sub"></div><div id="flash"></div>
<script>window.PALABRAS=${palabras};</script>
<script>${tl}</script>
<script>
const SH=${JSON.stringify(shader)};
const cv=document.getElementById('c');
const gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});
function mk(t,s){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;}
const pr=gl.createProgram();
gl.attachShader(pr,mk(gl.VERTEX_SHADER,'#version 300 es\\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,SH));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
gl.useProgram(pr);
const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n);
function project(P,pos){
  const f=norm(sub(P.camTgt,P.camPos));let r=norm([-f[2],0,f[0]]);let u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  const c=Math.cos(P.roll),s=Math.sin(P.roll);const r2=r.map((x,i)=>x*c+u[i]*s),u2=u.map((x,i)=>x*c-r[i]*s);
  const d=sub(pos,P.camPos);const z=d[0]*f[0]+d[1]*f[1]+d[2]*f[2];if(z<=0)return null;
  const k=2*Math.tan(P.fov*Math.PI/360);
  const x=(d[0]*r2[0]+d[1]*r2[1]+d[2]*r2[2])/z/k, y=(d[0]*u2[0]+d[1]*u2[1]+d[2]*u2[2])/z/k;
  return [540+x*1920,960-y*1920];
}

let lastBig='';
window.frame=function(t){
  const P=TL.shot(t);
  gl.viewport(0,0,${W},${H});
  gl.uniform2f(U('uRes'),${W},${H});gl.uniform1f(U('uT'),t);
  gl.uniform3fv(U('uCamPos'),P.camPos);gl.uniform3fv(U('uCamTgt'),P.camTgt);
  gl.uniform1f(U('uFov'),P.fov);gl.uniform1f(U('uRoll'),P.roll);
  gl.uniform1f(U('uBH'),P.bh);gl.uniform1f(U('uDisk'),P.disk);gl.uniform1f(U('uWave'),P.wave);gl.uniform1f(U('uWaveAmp'),P.waveAmp);
  gl.uniform4fv(U('uSun'),P.sun);gl.uniform4fv(U('uSunStretch'),P.sunStretch);gl.uniform1f(U('uSunGlass'),P.sunGlass);gl.uniform1f(U('uSunVis'),P.sunVis);
  gl.uniform4fv(U('uEarth'),P.earth);gl.uniform1f(U('uFill'),P.fill);gl.uniform1f(U('uCell'),P.cell);
  gl.uniform1f(U('uGal'),P.gal);gl.uniform3fv(U('uGalSun'),P.galSun);gl.uniform1f(U('uGalSunR'),P.galSunR);
  gl.uniform1f(U('uStars'),P.stars);gl.uniform1f(U('uExpo'),P.expo);gl.uniform1f(U('uStream'),P.stream);gl.uniform1f(U('uSeed'),P.seed);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();
  // golpe de zoom en cada corte + flash
  let cut=0;for(const c of TL.CUTS)if(c<=t)cut=c;
  const dc=t-cut;const punch=cut>0?Math.max(0,1-dc/0.35):0;
  const sc=1+0.09*punch*punch;
  cv.style.transform='scale('+sc+')';
  const fl=(cut>0?Math.max(0,1-dc/0.12)*0.55:0)+((t>18.55&&t<18.8)?(1-(t-18.55)/0.25)*0.6:0)+((t>10.6&&t<10.9)?((t-10.6)/0.3)*0.85:0);
  document.getElementById('flash').style.opacity=Math.min(1,fl);
  // labels
  let lh='';
  for(const L of P.labels){const p=project(P,L.pos);if(!p)continue;const x=p[0],y=p[1];
    const rr=L.small?34:46;
    if(L.ring)lh+='<div class=ring style="left:'+x+'px;top:'+y+'px;width:'+rr*2+'px;height:'+rr*2+'px;opacity:'+L.a+'"></div>';
    if(!L.side&&!L.above&&y+rr+72>1330)L.above=true;
    if(L.side){lh+='<div class=line style="left:'+(x+rr+40)+'px;top:'+(y-1)+'px;height:3px;width:70px;transform:translate(-50%,0)"></div>';
      lh+='<div class=lab style="left:'+(x+rr+80)+'px;top:'+(y-27)+'px;opacity:'+L.a+';transform:none">'+L.txt+'</div>';}
    else if(L.above){if(L.ring){lh+='<div class=line style="left:'+x+'px;top:'+(y-rr-60)+'px;height:60px;opacity:'+L.a+'"></div>';lh+='<div class=lab style="left:'+x+'px;top:'+(y-rr-120)+'px;opacity:'+L.a+'">'+L.txt+'</div>';}
      else lh+='<div class=lab style="left:'+x+'px;top:'+(y-150)+'px;opacity:'+L.a+'">'+L.txt+'</div>';}
    else{lh+='<div class=line style="left:'+x+'px;top:'+(y+rr)+'px;height:70px;opacity:'+L.a+'"></div>';
    lh+='<div class=lab style="left:'+x+'px;top:'+(y+rr+72)+'px;opacity:'+L.a+'">'+L.txt+'</div>';}
  }
  document.getElementById('labels').innerHTML=lh;
  const B=TL.bigText(t);const big=document.getElementById('big');
  if(B){if(lastBig!==B.html){big.innerHTML=B.html;lastBig=B.html;}
    const d=t-B.t0;const pop=Math.max(0,1-d/0.2);
    big.style.opacity=Math.min(1,d/0.08+0.0001);
    big.style.transform='scale('+(1+0.35*pop*pop+0.03*Math.min(d,3)/3)+')';
    const p2=big.querySelector('.pop2');if(p2){const d2=t-19.5;p2.style.display='inline-block';p2.style.transform='scale('+(1+0.35*Math.max(0,1-d2/0.2)**2)+')';}
  } else {big.innerHTML='';lastBig='';}
  document.getElementById('sub').innerHTML=TL.subtitle(t);
  return true;
};
</script></body></html>`;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', (m) => console.log('PAGE', m.text()));
  page.on('pageerror', (e) => { console.error('PAGEERR', e.message); process.exit(1); });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  let times = [];
  if (args.fotos) times = String(args.fotos).split(',').map(Number);
  else {
    const from = +(args.from || 0), to = +(args.to || 24);
    for (let f = Math.round(from * FPS); f < Math.round(to * FPS); f++) times.push(f / FPS);
  }
  const t0 = Date.now();
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    await page.evaluate((t) => window.frame(t), t);
    const name = args.fotos ? `t${t.toFixed(2)}.jpg` : `f${String(Math.round(t * FPS)).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 93 });
    if (i % 10 === 0) console.log(`${i + 1}/${times.length} t=${t.toFixed(2)} ${((Date.now() - t0) / (i + 1) / 1000).toFixed(2)}s/fr`);
  }
  await browser.close();
})();
