# Genera datos/data.js: palabras (de ../palabras.json, sin las vacías) y amplitud de la voz por fotograma (30 fps).
import subprocess, numpy as np, json
raw=subprocess.run(['ffmpeg','-loglevel','error','-i','../entrada/voz.m4a','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.float32); n=1600
fr=len(a)//n; rms=np.sqrt((a[:fr*n].reshape(fr,n)**2).mean(1)); rms=rms/np.percentile(rms,98)
w=[x for x in json.load(open('../palabras.json')) if x['text']]
open('datos/data.js','w').write('export const WORDS='+json.dumps([{'t':x['text'],'s':x['start'],'e':x['end']} for x in w],ensure_ascii=False)+';\nexport const AMP='+json.dumps([round(float(min(1,x)),3) for x in rms])+';\n')
