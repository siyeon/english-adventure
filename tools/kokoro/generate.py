#!/usr/bin/env python3
import argparse, json, pathlib, subprocess, hashlib, tempfile, sys
ROOT=pathlib.Path(__file__).resolve().parents[2]; HERE=pathlib.Path(__file__).resolve().parent; OUT=ROOT/'assets/audio'; OUT.mkdir(parents=True,exist_ok=True)
def key(s):return ' '.join(str(s).split()).replace('’',"'").replace('‘',"'").lower()
p=argparse.ArgumentParser();p.add_argument('--sample',action='store_true');p.add_argument('--missing',type=pathlib.Path,help='JSON downloaded from preview');p.add_argument('--force',action='store_true');a=p.parse_args()
manifest=HERE/'audio_manifest.json'; rows=json.loads(manifest.read_text()); known={key(r['text']):r for r in rows}
if a.missing:
 for text in json.loads(a.missing.read_text()):
  k=key(text)
  if k and k not in known:
   kind='word' if len(k.split())==1 else 'sentence';known[k]={'text':text,'kind':kind,'speed':1. if kind=='word' else .8,'file':hashlib.sha256(k.encode()).hexdigest()[:24]+'.mp3'}
 rows=list(known.values());manifest.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
 def dummy():pass
selected=[r for r in rows if key(r['text']) in {'can','cat','cap','pan','tan','nap','dog','cup','great job!','find the red bird.'}] if a.sample else rows

def index():
 data={key(r['text']):r['file'] for r in rows if (OUT/r['file']).is_file() and (OUT/r['file']).stat().st_size>0};(OUT/'index.js').write_text('window.EA_AUDIO_FILES = '+json.dumps(data,ensure_ascii=False)+';\n')
index()
from kokoro import KPipeline
import soundfile as sf
import numpy as np
pipeline=KPipeline(lang_code='a',device='cpu');failed=[]
try:
 for i,r in enumerate(selected,1):
  dst=OUT/r['file']
  if dst.exists() and dst.stat().st_size and not a.force:continue
  try:
   text=r['text']; text=text+'.' if r['kind']=='word' and text[-1].isalnum() else text
   parts=[np.asarray(audio) for _,_,audio in pipeline(text,voice='af_bella',speed=r['speed']) if audio is not None]
   if not parts:raise ValueError('No audio')
   with tempfile.TemporaryDirectory() as tmp:
    wav=pathlib.Path(tmp)/'a.wav'; mp3=pathlib.Path(tmp)/'a.mp3';sf.write(wav,np.concatenate(parts),24000);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(wav),'-b:a','128k',str(mp3)],check=True);dst.write_bytes(mp3.read_bytes())
   print(f'[{i}/{len(selected)}] {r["text"]}',flush=True)
  except Exception as e:failed.append(r['text']);print(f'FAILED {r["text"]}: {e}',file=sys.stderr)
finally:index()
if failed:print('Failed:',failed);sys.exit(1)
