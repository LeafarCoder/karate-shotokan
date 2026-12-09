"""Replace a mistimed main reference; retain the old image as preparation.
Usage: python tools/references/refine-frame.py kata source movement seconds video
Requires Pillow and ffmpeg. Regenerate overview sheets with build-library.py.
"""
import csv,json,re,subprocess,sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
kata,key,count,seconds,video=sys.argv[1:];count=int(count);seconds=float(seconds)
folder=root/'references/kata'/kata;manifest=json.loads((folder/'manifest.json').read_text());fps=manifest['sources'][key]['fps'];frame=round(seconds*fps);seconds=frame/fps
old=next(s for s in manifest['shots'] if s['movement']==count and s['source']==key and s['phase']=='reference')
old['phase']='preparation';old['review']='Reclassified during pose review';old['flags'].append('This image precedes the final counted posture. Use the corrected reference endpoint, not this preparation, as the held pose.')
name=f'{count:02d}-{key}-{frame:06d}-reference.jpg';file=folder/'frames'/name
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(seconds),'-i',video,'-frames:v','1','-q:v','2',str(file)],check=True)
im=Image.open(file);im.thumbnail((720,600));im.save(folder/'previews'/name,quality=90)
new={**old,'phase':'reference','review':'Endpoint visually checked at native frame rate','time':seconds,'frame':frame,'file':'frames/'+name,'preview':'previews/'+name,'flags':['Replaces an earlier mistimed reference; preparation image retained separately.']}
manifest['shots'].append(new);manifest['shots'].sort(key=lambda s:(s['movement'],s['source'],s['time']))
(folder/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
p=folder/'index.html';page=p.read_text();page=re.sub(r'(<script id="data" type="application/json">).*?(</script>)',lambda m:m[1]+json.dumps(manifest,ensure_ascii=False).replace('</','<\\/')+m[2],page,flags=re.S);p.write_text(page)
with (folder/'timestamps.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['movement','name','source','video_id','phase','seconds','frame','image','youtube_url','review','notes'])
 for s in manifest['shots']:
  source=manifest['sources'][s['source']];name=manifest['movements'][s['movement']-1]['name'];w.writerow([s['movement'],name,s['source'],source['id'],s['phase'],s['time'],s['frame'],s['file'],source['url']+'&t='+str(int(s['time']))+'s',s['review'],' '.join(s['flags'])])
cfg=root/'tools/references/heian-selections.json';data=json.loads(cfg.read_text());data[kata]['times'][key][count-1]=seconds;cfg.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
print(kata,key,count,seconds)
