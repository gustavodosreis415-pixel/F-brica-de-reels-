# Sonido sintetizado (sin muestras de terceros). La voz entra intacta; todo lo demás va por debajo.
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfiltfilt, fftconvolve
from scipy.io import wavfile
SR=48000; DUR=1015/30; N=int(DUR*SR); t=np.arange(N)/SR; R=np.random.default_rng(7)
bp=lambda x,a,b:sosfiltfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x); lp=lambda x,f:sosfiltfilt(butter(2,f,'low',fs=SR,output='sos'),x)
mus=np.zeros(N); fx=np.zeros(N); amb=np.zeros(N)
def pon(dst,x,s,g): i=int(s*SR); n=min(len(x),N-i); dst[i:i+n]+=g*x[:n]
env=lambda n,a,d:np.minimum(1,np.arange(n)/SR/a)*np.exp(-np.arange(n)/SR/d)
# ambiente: agua (y viento en las tomas de superficie), en bucle
w=lp(R.normal(size=N),380); w/=abs(w).max(); v=bp(R.normal(size=N),300,1400); v/=abs(v).max()
fuera=np.zeros(N)
for a,b in[(5.77,7.43),(9.07,11.63),(14.2,15.73),(16.95,20.13),(22.47,24.77)]: fuera+=np.clip((t-a)/.12,0,1)*np.clip((b-t)/.12,0,1)
fuera=np.clip(fuera,0,1); amb+=.16*w*(1-fuera)*(1+.3*np.sin(2*np.pi*3*t/DUR)); amb+=.07*v*fuera*(1+.4*np.sin(2*np.pi*5*t/DUR))
# música: acordes suspendidos + pulso + arpegio pentatónico andino en La menor
ac=[(110,164.8,261.6,329.6),(87.3,174.6,261.6,349.2),(130.8,196,261.6,392),(98,196,246.9,293.7)]; L=DUR/8
for k in range(8):
    n=int((L+1.2)*SR); q=np.arange(n)/SR; e=np.clip(q/.9,0,1)*np.clip((L+1.2-q)/1.2,0,1); x=sum(np.sin(2*np.pi*f*q+.5*np.sin(2*np.pi*.23*q+j))/(1+j*.6)+.4*np.sin(2*np.pi*f*1.004*q) for j,f in enumerate(ac[k%4])); pon(mus,x*e,k*L,.055)
bt=DUR/64; esc=[440,523.3,587.3,659.3,784,880]
for i in range(64):
    s=i*bt; n=int(.5*SR); q=np.arange(n)/SR
    if i%2==0: pon(mus,np.sin(2*np.pi*(52*q+6*(1-np.exp(-q*30))))*np.exp(-q*9),s,.24)
    if i%4!=3: f=esc[(i*5+i//8)%6]; n=int(.9*SR); q=np.arange(n)/SR; pon(mus,(np.sin(2*np.pi*f*q)+.4*np.sin(4*np.pi*f*q)*np.exp(-q*8))*np.exp(-q*5),s,.05)
# efectos: cada uno como máximo dos veces
def burb():
    x=np.zeros(int(1.3*SR))
    for _ in range(16): s=R.uniform(0,1); f=R.uniform(350,1000); n=int(.07*SR); q=np.arange(n)/SR; i=int(s*SR); x[i:i+n]+=np.sin(2*np.pi*(f*q+f*5*q*q))*np.exp(-q*45)*R.uniform(.3,1)
    return x
def golpe(): n=int(1.0*SR); q=np.arange(n)/SR; return np.sin(2*np.pi*(44*q+7*(1-np.exp(-q*22))))*np.exp(-q*4.5)+.25*lp(R.normal(size=n),900)*np.exp(-q*28)
def brillo(): n=int(1.7*SR); q=np.arange(n)/SR; return sum(np.sin(2*np.pi*f*q+i)*np.exp(-q*(2.5+i*.7))*np.clip((q-i*.03)/.004,0,1)/(1+i*.4) for i,f in enumerate([1318,1976,2637,3322,4186]))
def piedra(): n=int(.7*SR); q=np.arange(n)/SR; return lp(R.normal(size=n),260)*6*np.exp(-q*12)+np.sin(2*np.pi*72*q)*np.exp(-q*14)
def aire(): n=int(.8*SR); q=np.arange(n)/SR; return bp(R.normal(size=n),500,2600)*np.sin(np.pi*q/.8)**3*3
def salida(): n=int(1.2*SR); q=np.arange(n)/SR; return bp(R.normal(size=n),700,6000)*np.exp(-q*4)*np.clip(q/.05,0,1)*2.2
def plop(): n=int(.8*SR); q=np.arange(n)/SR; return np.sin(2*np.pi*(260*q+420*q*q))*np.exp(-q*16)+bp(R.normal(size=n),900,5000)*np.exp(-q*9)*.9
def camp(): n=int(2*SR); q=np.arange(n)/SR; return sum(np.sin(2*np.pi*f*q)*np.exp(-q*d)*g for f,d,g in[(294,1.8,1),(588,2.6,.5),(811,3.5,.3)])
FX=[('burbujas',burb,.0,.10),('burbujas',burb,11.7,.10),('golpe',golpe,7.44,.42),('golpe',golpe,21.02,.36),('brillo',brillo,2.36,.05),('brillo',brillo,28.48,.04),('piedra',piedra,5.06,.22),('piedra',piedra,25.93,.28),('aire',aire,10.0,.12),('aire',aire,23.7,.12),('salida del agua',salida,16.93,.11),('chapuzon',plop,19.74,.18),('campana',camp,14.74,.09)]
from collections import Counter; c=Counter(f[0] for f in FX); assert max(c.values())<=2; print(dict(c))
for _,f,s,g in FX: pon(fx,f(),s,g)
ir=R.normal(size=int(1.6*SR))*np.exp(-np.arange(int(1.6*SR))/SR*3.6); ir/=np.sqrt((ir**2).sum()); rev=lambda x:fftconvolve(x,ir)[:N]
sr,voz=wavfile.read('../audio/voz.wav'); assert sr==SR; voz=voz.astype(float)/32768; voz=voz if voz.ndim==1 else voz[:,0]; voz=np.pad(voz,(0,max(0,N-len(voz))))[:N]
# baja la música cuando habla
e=np.sqrt(np.maximum(lp(voz**2,6),0)); duck=1-.5*np.clip(e/.05,0,1)
fondo=(mus+.3*rev(mus))*.26*duck+amb*.28+(fx+.25*rev(fx))*.8
k=int(.012*SR); fondo[:k]*=np.linspace(0,1,k); fondo[-k:]*=np.linspace(1,0,k)
rms=lambda x:20*np.log10(np.sqrt(np.mean(x**2))+1e-9); act=e>.02; print('voz',rms(voz[act]),'fondo bajo voz',rms(fondo[act]))
der=np.roll(fondo,int(.011*SR)); g=1.75
m=np.stack([voz*g+fondo*g*.85+0*der, voz*g+(.6*fondo+.4*der)*g*.85],1)
wavfile.write('salida/mezcla_cruda.wav',SR,m.astype(np.float32))
subprocess.run(['ffmpeg','-y','-v','error','-i','salida/mezcla_cruda.wav','-af','alimiter=limit=0.84:level=false:attack=3:release=60','-ar','48000','salida/mezcla.wav'],check=True)
