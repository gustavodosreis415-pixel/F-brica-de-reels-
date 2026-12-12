#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uT;
uniform vec3 uCamPos, uCamTgt;
uniform float uFov, uRoll;
uniform float uBH, uDisk, uWave, uWaveAmp, uDiskTilt;
uniform vec4 uSun;        // pos, radius
uniform vec4 uSunStretch; // dir, amount
uniform float uSunGlass, uSunVis;
uniform vec4 uEarth;      // pos, radius
uniform float uFill, uCell;
uniform float uGal;
uniform vec3 uGalSun;     // sun position in galaxy units
uniform float uGalSunR;
uniform float uStars, uExpo, uStream, uSeed;
out vec4 o;

#define PI 3.14159265

float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float noise(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p,int oct){float a=.5,s=0.;for(int i=0;i<7;i++){if(i>=oct)break;s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

// ---------------- background ----------------
vec3 starLayer(vec3 d,float sc,float dens,float pa){
  vec3 p=d*sc; vec3 id=floor(p); vec3 f=fract(p);
  float h=hash13(id+uSeed);
  if(h>dens) return vec3(0);
  vec3 off=0.3+0.4*hash33(id+7.1);
  float dd=length(f-off);
  float w=max(0.06,pa*sc*0.9);
  float b=hash13(id+3.3); b=b*b*b*3.+0.15;
  float tw=0.85+0.15*sin(uT*3.+h*200.);
  vec3 c=mix(vec3(1.,.75,.55),vec3(.65,.8,1.),hash13(id+9.));
  return c*b*tw*exp(-dd*dd/(w*w))*(0.06/w)*(0.06/w);
}
vec3 background(vec3 d,float pa){
  vec3 col=vec3(0);
  col+=starLayer(d,90.,0.05,pa)*1.6;
  col+=starLayer(d,190.,0.05,pa)*0.9;
  col+=starLayer(d,420.,0.06,pa)*0.6;
  vec3 n=normalize(vec3(0.35,1.,0.25));
  float b=dot(d,n);
  float band=exp(-b*b*9.);
  float m=fbm(d*3.5+2.,5);
  float dust=smoothstep(0.45,0.75,fbm(d*7.+9.,4));
  vec3 mw=mix(vec3(0.3,0.25,0.42),vec3(0.75,0.6,0.45),m)*band*m*m*0.22*(1.-0.75*dust*band);
  col+=mw;
  col+=vec3(0.012,0.01,0.025)*fbm(d*2.,3);
  return col*uStars;
}

// ---------------- sun ----------------
vec3 sunSurface(vec3 s,vec3 vd){
  // s: unit-ish normal in sun space
  float t=uT*0.15;
  float g=fbm(s*9.+vec3(t,0,-t),4);
  vec3 cs=s*55.+vec3(0,t*3.,0);
  float g2=1.-abs(fbm(cs,3)*2.-1.);           // granulación con bordes oscuros
  g2=pow(g2,2.5);
  float spots=smoothstep(0.72,0.78,fbm(s*4.+11.,4));
  float mu=clamp(dot(s,-vd),0.,1.);
  float limb=0.35+0.65*pow(mu,0.55);
  float I=(0.55+0.45*g+0.35*g2)*limb*(1.-0.8*spots);
  vec3 c=mix(vec3(0.85,0.18,0.01),vec3(1.0,0.55,0.15),smoothstep(0.45,1.0,I));
  // filaments near limb
  float fil=pow(1.-mu,3.)*fbm(s*9.-t,4);
  return c*I*I*1.7+vec3(1.,.35,.06)*fil*1.2;
}
// stretched sun: transform world point into unit-ish sun space
vec3 toSun(vec3 p){
  vec3 q=p-uSun.xyz;
  vec3 dir=uSunStretch.xyz; float k=uSunStretch.w;
  float along=dot(q,dir);
  q=q-dir*along + dir*along/(1.+k);
  q*= (1.+k*0.25); // thin out while stretching
  return q/uSun.w;
}
bool segSphere(vec3 a,vec3 b,out float tt){ // unit sphere at origin, segment a->b
  vec3 d=b-a; float A=dot(d,d); float B=dot(a,d); float C=dot(a,a)-1.;
  float disc=B*B-A*C; if(disc<0.)return false;
  float t=(-B-sqrt(disc))/A; if(t<0.||t>1.)return false; tt=t; return true;
}

// ---------------- earth ----------------
vec3 earthShade(vec3 n,vec3 vd,vec3 ld,float detail){
  vec3 sp=n; sp.xz=rot(uT*0.25)*sp.xz;
  float cont=fbm(sp*2.2+4.,6);
  float land=smoothstep(0.50,0.52,cont);
  float ice=smoothstep(0.82,0.9,abs(sp.y));
  vec3 ocean=mix(vec3(0.01,0.05,0.18),vec3(0.02,0.14,0.35),fbm(sp*8.,3));
  vec3 grn=mix(vec3(0.08,0.22,0.05),vec3(0.42,0.33,0.16),smoothstep(0.52,0.66,cont)+0.3*fbm(sp*12.,3));
  vec3 c=mix(ocean,grn,land); c=mix(c,vec3(0.9),ice);
  vec3 cp=n; cp.xz=rot(uT*0.33)*cp.xz;
  float cl=smoothstep(0.5,0.75,fbm(cp*4.5+vec3(0,uT*0.05,0),5));
  c=mix(c,vec3(1.),cl*0.85);
  float dif=max(dot(n,ld),0.);
  float spec=pow(max(dot(reflect(-ld,n),-vd),0.),40.)*(1.-land)*(1.-cl)*0.6;
  vec3 col=c*(dif*1.6+0.015)+vec3(1.,.9,.8)*spec*dif;
  float rim=pow(1.-max(dot(n,-vd),0.),3.);
  col+=vec3(0.25,0.5,1.)*rim*(0.25+1.2*max(dot(n,ld)+0.3,0.));
  return col;
}
bool raySphere(vec3 ro,vec3 rd,vec3 c,float r,out float t0,out float t1){
  vec3 oc=ro-c; float b=dot(oc,rd); float cc=dot(oc,oc)-r*r; float h=b*b-cc;
  if(h<0.)return false; h=sqrt(h); t0=-b-h; t1=-b+h; return t1>0.;
}

// earths filling the sun (grid DDA inside the sphere)
const mat3 GR=mat3(0.8660,0.3536,-0.3536, -0.2500,0.9268,0.2803, 0.4268,-0.1268,0.8954);
vec4 fillEarths(vec3 ro,vec3 rd,float tin,float tout){
  float cs=uCell;
  ro=uSun.xyz+GR*(ro-uSun.xyz); rd=GR*rd;
  vec3 p=ro+rd*(tin+1e-4);
  vec3 cell=floor(p/cs);
  vec3 st=sign(rd);
  vec3 tDelta=abs(cs/rd);
  vec3 nb=(cell+max(st,0.))*cs;
  vec3 tMax=(nb-p)/rd + (tin+1e-4);
  float t=tin;
  for(int i=0;i<90;i++){
    if(t>tout)break;
    vec3 cc=(cell+0.5)*cs;
    vec3 jit=(hash33(cell)-0.5)*cs*0.2;
    vec3 c=cc+jit-uSun.xyz;
    float rr=length(c);
    if(rr<uSun.w*0.96){
      float h=hash13(cell+1.7);
      float order=rr/uSun.w*0.55+h*0.45;   // fill from the center outwards
      float sc=smoothstep(order,order+0.06,uFill);
      if(sc>0.){
        float rad=cs*0.34*sc*(0.75+0.25*hash13(cell+5.));
        float a,b;
        if(raySphere(ro,rd,cc+jit,rad,a,b)&&a<=min(min(tMax.x,tMax.y),tMax.z)){
          vec3 n=normalize(ro+rd*a-cc-jit);
          vec3 hc=hash33(cell+2.);
          vec3 sn=n; sn.xz=rot(hc.x*6.28+uT*0.6)*sn.xz;
          float cont=fbm(sn*2.+hc*20.,4);
          vec3 base=mix(vec3(0.0,0.12,0.45),vec3(0.05,0.3,0.03),smoothstep(0.5,0.56,cont));
          base=mix(base,vec3(0.95),smoothstep(0.62,0.8,fbm(sn*3.5+hc*9.,3))*0.6);
          vec3 L=normalize(-rd+vec3(-0.5,0.7,0.)); 
          float lit=0.12+0.88*max(dot(n,L),0.);
          float rim=pow(1.-max(dot(n,-rd),0.),3.);
          vec3 col=base*lit*0.9+vec3(0.1,0.4,1.)*rim*0.35;
          return vec4(col,a);
        }
      }
    }
    if(tMax.x<tMax.y&&tMax.x<tMax.z){t=tMax.x;tMax.x+=tDelta.x;cell.x+=st.x;}
    else if(tMax.y<tMax.z){t=tMax.y;tMax.y+=tDelta.y;cell.y+=st.y;}
    else{t=tMax.z;tMax.z+=tDelta.z;cell.z+=st.z;}
  }
  return vec4(0,0,0,-1);
}

// ---------------- accretion disk ----------------
vec3 blackbody(float T){
  vec3 c=mix(vec3(0.5,0.06,0.01),vec3(1.0,0.35,0.06),smoothstep(0.,0.35,T));
  c=mix(c,vec3(1.0,0.72,0.38),smoothstep(0.3,0.7,T));
  c=mix(c,vec3(1.0,0.95,0.85),smoothstep(0.65,1.05,T));
  c=mix(c,vec3(0.8,0.88,1.0),smoothstep(1.1,1.6,T));
  return c;
}
const float DIN=2.6, DOUT=11.;
vec4 diskSample(vec3 x,vec3 v){
  float r=length(x.xz);
  if(r<DIN||r>DOUT)return vec4(0);
  float om=pow(r,-1.5)*2.2;
  vec2 q=rot(-uT*om)*x.xz;
  float an=atan(q.y,q.x);
  float n=fbm(vec3(r*2.6,cos(an)*1.6,sin(an)*1.6),5);
  float s=fbm(vec3(r*7.,cos(an)*0.8+3.,sin(an)*0.8),4);
  float rings=0.35+0.9*smoothstep(0.35,0.75,s);
  float T=pow(DIN/r,0.85)*1.05;
  // doppler
  vec3 vel=normalize(vec3(-x.z,0.,x.x))*sqrt(0.5/r)*1.1;
  float beta=length(vel);
  float cosang=dot(normalize(vel),-v);
  float D=1./( (1./sqrt(1.-beta*beta)) * (1.-beta*cosang) );
  float boost=clamp(pow(D,3.),0.15,6.);
  float edge=smoothstep(DIN,DIN+0.5,r)*smoothstep(DOUT,DOUT-4.5,r);
  float dens=edge*(0.25+1.1*n*rings);
  float wave=0.;
  if(uWaveAmp>0.){float dw=r-uWave; wave=uWaveAmp*exp(-dw*dw*2.5);}
  vec3 c=blackbody(T*clamp(D,0.6,1.5)+wave*0.4)*(T*T*2.2+0.15)*boost*dens*(1.+wave*3.);
  float a=clamp(dens*0.95,0.,0.93)*uDisk;
  return vec4(c*uDisk*1.5,a);
}

// ---------------- tidal stream (sun -> disk) ----------------
float streamDist(vec3 p,out float th,out float w){
  w=1.;
  vec3 sp=uSun.xyz;
  float R0=length(sp.xz); float ph0=atan(sp.z,sp.x);
  float THETA=1.6*PI;
  float ph=atan(p.z,p.x);
  th=mod(ph-ph0,2.*PI);
  if(th>THETA) return 1e3;
  float u=th/THETA;
  float rs=mix(R0,DIN+0.6,pow(u,0.8));
  float ys=sp.y*pow(1.-u,3.);
  w=mix(uSun.w*0.28,0.06,pow(u,0.5));
  return length(vec2(length(p.xz)-rs,p.y-ys));
}

// ---------------- galaxy ----------------
vec3 galaxy(vec3 ro,vec3 rd,float pa){
  vec3 col=vec3(0);
  float fadeNear=smoothstep(0.03,0.3,abs(ro.y));
  if(abs(rd.y)>1e-5){
    float t=-ro.y/rd.y;
    if(t>0.){
      vec3 x=ro+rd*t;
      vec2 xz=rot(uT*0.03)*x.xz;
      float r=length(xz); float th=atan(xz.y,xz.x);
      float arm=th-log(max(r,0.015))/0.27;
      float a2=0.5+0.5*cos(2.*arm);
      float a4=0.5+0.5*cos(4.*arm+1.3);
      float arms=pow(a2,3.)+pow(a4,5.)*0.35;
      float n=fbm(vec3(xz*7.,0.5),5);
      float n2=fbm(vec3(xz*30.,3.),3);
      float disk=exp(-r/0.33);
      float dens=disk*(0.14+arms*1.5*(0.3+0.95*n))*smoothstep(1.3,0.6,r)*(1.-0.45*exp(-r/0.12));
      vec3 c=mix(vec3(1.,0.8,0.55),vec3(0.62,0.76,1.),smoothstep(0.08,0.45,r))*dens;
      float dust=pow(0.5+0.5*cos(2.*arm-0.7),5.)*smoothstep(0.07,0.25,r)*smoothstep(1.1,0.4,r)*smoothstep(0.35,0.7,n);
      c*=1.-0.85*dust;
      c+=vec3(1.,0.35,0.55)*pow(n2,5.)*arms*disk*5.;
      // resolved stars sprinkle
      vec2 g=xz*260.; vec2 gi=floor(g); float hh=hash13(vec3(gi,4.));
      if(hh<0.12){vec2 off=hash33(vec3(gi,1.)).xy; float dd=length(fract(g)-off); c+=vec3(0.9,0.9,1.)*exp(-dd*dd*60.)*disk*arms*1.5;}
      col+=c*1.5*fadeNear;
    }
  }
  vec3 sro=ro*vec3(1,2.6,1), srd=normalize(rd*vec3(1,2.6,1));
  float tc=max(-dot(sro,srd),0.); float d=length(sro+srd*tc);
  col+=vec3(1.,0.82,0.55)*(exp(-d*d/0.0035)*1.1+exp(-d/0.05)*0.2)*(0.3+0.7*fadeNear);
  // galactic center spark (Sgr A*)
  col+=vec3(1.,0.9,0.8)*exp(-d*d/0.00002)*6.;
  // the Sun
  vec3 toS=uGalSun-ro; float ds=length(toS);
  float ang=acos(clamp(dot(rd,toS/ds),-1.,1.));
  float rad=uGalSunR/ds;
  col+=vec3(1.,0.8,0.5)*(smoothstep(rad+pa,rad,ang)*3.+exp(-ang/(rad*1.5+pa*1.5))*0.8+exp(-ang/(rad*5.+pa*6.))*0.12);
  return col;
}

vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}

void main(){
  vec2 uv=(gl_FragCoord.xy-0.5*uRes)/uRes.y;
  vec3 f=normalize(uCamTgt-uCamPos);
  vec3 r=normalize(cross(f,vec3(0,1,0)));
  vec3 u=cross(r,f);
  vec3 r2=r*cos(uRoll)+u*sin(uRoll); vec3 u2=u*cos(uRoll)-r*sin(uRoll);
  float k=2.*tan(radians(uFov)*0.5);
  vec3 rd=normalize(f+(uv.x*r2+uv.y*u2)*k);
  float pa=k/uRes.y;
  vec3 ro=uCamPos;
  vec3 col=vec3(0); float A=0.;

  if(uGal>0.5){
    col=galaxy(ro,rd,pa)+background(rd,pa)*0.35;
  } else {
    vec3 p=ro, v=rd;
    float h2=dot(cross(p,v),cross(p,v));
    bool done=false;
    float coronaAcc=0.;
    for(int i=0;i<300;i++){
      float rr=length(p);
      if(uBH>0.5&&rr<1.0){A=1.;done=true;break;}
      float dt=uBH>0.5?clamp(0.075*rr,0.025,2.5):60.;
      if(uBH>0.5&&rr<3.)dt=min(dt,0.06*rr*rr);
      if(uSunVis>0.){float ds=length(p-uSun.xyz)-uSun.w*(1.+uSunStretch.w); dt=min(dt,max(ds*0.7,0.02*uSun.w));}
      float sth=0.,sw=1.;
      if(uStream>0.){float sd=streamDist(p,sth,sw); dt=min(dt,max((sd-sw)*0.6,0.015));}
      vec3 np,nv;
      if(uBH>0.5){
        vec3 acc=-1.5*h2*p/pow(rr,5.);
        nv=normalize(v+acc*dt); np=p+nv*dt;
      } else { nv=v; np=p+v*dt; }
      // disk crossing
      if(uDisk>0.&&uBH>0.5&&sign(p.y)!=sign(np.y)){
        float tt=p.y/(p.y-np.y); vec3 x=mix(p,np,tt);
        vec4 dc=diskSample(x,nv);
        col+=(1.-A)*dc.rgb*dc.a; A+=(1.-A)*dc.a;
        if(A>0.995){done=true;break;}
      }
      // disk haze glow
      if(uDisk>0.&&uBH>0.5){
        float rx=length(np.xz);
        float hz=exp(-abs(np.y)*3.5)*smoothstep(DIN-0.4,DIN+1.,rx)*smoothstep(DOUT+3.,DIN+2.,rx);
        col+=(1.-A)*vec3(1.,0.45,0.15)*hz*dt*0.012*uDisk;
      }
      // stream emission
      if(uStream>0.){
        float th,w; float sd=streamDist(np,th,w)/w;
        if(sd<3.){
          float fl=fbm(vec3(th*6.-uT*3.,sd*1.5,1.),4);
          float e=exp(-sd*sd*1.6)*(0.4+1.2*fl)*uStream;
          vec3 sc=mix(vec3(1.,0.55,0.18),vec3(1.,0.85,0.6),exp(-sd*sd*4.));
          float aa=clamp(e*dt*1.5/w,0.,0.6);
          col+=(1.-A)*sc*e*2.0*aa; A+=(1.-A)*aa*0.5;
        }
      }
      // sun
      if(uSunVis>0.){
        vec3 a=toSun(p), b=toSun(np);
        // corona: closest approach to sun center on this segment
        vec3 sd=b-a; float tc=clamp(-dot(a,sd)/dot(sd,sd),0.,1.);
        if((tc>0.||i==0)&&tc<1.){float dmin=length(a+sd*tc); coronaAcc=max(coronaAcc,1./max(dmin,1.));}
        float tt;
        if(segSphere(a,b,tt)){
          vec3 hp=normalize(mix(a,b,tt));
          vec3 sc=sunSurface(hp,nv)*uSunVis;
          if(uSunGlass>0.){
            float mu=clamp(dot(hp,-nv),0.,1.);
            float al=mix(1.,0.02+0.55*pow(1.-mu,3.),uSunGlass);
            vec3 ep=mix(p,np,tt);
            float t0,t1; vec3 inside=vec3(0);
            if(raySphere(ep-nv*0.001,nv,uSun.xyz,uSun.w,t0,t1)){
              vec4 e=fillEarths(ep,nv,0.,t1);
              vec3 glow=vec3(1.,0.38,0.06)*0.35*(t1/uSun.w);
              inside=e.w>0.?e.rgb:glow;
            }
            col+=(1.-A)*(sc*al+inside*(1.-al));
          } else col+=(1.-A)*sc;
          A=1.;done=true;break;
        }
      }
      // earth
      if(uEarth.w>0.){
        vec3 a=(p-uEarth.xyz)/uEarth.w, b=(np-uEarth.xyz)/uEarth.w; float tt;
        if(segSphere(a,b,tt)){
          vec3 n=normalize(mix(a,b,tt));
          vec3 ld=normalize(uSun.xyz-uEarth.xyz);
          col+=(1.-A)*earthShade(n,nv,ld,1.); A=1.;done=true;break;
        }
        // thin atmosphere halo
        vec3 sd=b-a; float tc=clamp(-dot(a,sd)/dot(sd,sd),0.,1.);
        if(tc>0.&&tc<1.){float dm=length(a+sd*tc); if(dm>1.){vec3 ld=normalize(uSun.xyz-uEarth.xyz); float lit=max(dot(normalize(a+sd*tc),ld)+0.4,0.);
          col+=(1.-A)*vec3(0.3,0.55,1.)*exp(-(dm-1.)*28.)*0.9*lit;}}
      }
      p=np; v=nv;
      if(uBH>0.5){ if(length(p)>60.&&dot(p,v)>0.)break; }
      else if(length(p-uCamPos)>200.)break;
    }
    if(uSunVis>0.){
      float g=coronaAcc;
      col+=(1.-A*mix(0.6,0.97,uSunGlass))*vec3(1.,0.42,0.1)*(pow(g,8.)*1.2+pow(g,2.5)*0.07)*uSunVis;
    }
    if(!done) col+=(1.-A)*background(v,pa);
  }

  col*=uExpo;
  col=aces(col);
  // vignette + grain
  vec2 q=gl_FragCoord.xy/uRes;
  col*=0.55+0.45*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),0.25);
  col=pow(col,vec3(1./2.2));
  col+=(hash13(vec3(gl_FragCoord.xy,uT*60.))-0.5)*0.025;
  o=vec4(col,1.);
}
