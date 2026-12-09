"""Encode actual-speed app previews and short source excerpts for the timing review."""
import json,subprocess,sys
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[2];out=root/'references/timing';videos=Path(sys.argv[1]);ffmpeg='/opt/homebrew/bin/ffmpeg'
clips=json.loads((out/'clips.json').read_text())
for c in clips:
 folder=out/'clips'/c['folder'];dest=folder.with_suffix('.mp4')
 subprocess.run([ffmpeg,'-v','error','-y','-framerate',str(c['fps']),'-i',str(folder/'%04d.jpg'),'-frames:v',str(c['frames']),'-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
 s=c['source'];subprocess.run([ffmpeg,'-v','error','-y','-ss',str(s['start']),'-i',str(videos/(s['videoId']+'.mp4')),'-t',str(s['end']-s['start']),'-an','-vf','scale=-2:480','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(folder.with_name(folder.name+'-source.mp4'))],check=True)
# The strip keeps equal real-time increments, unlike pose-normalized previews.
c=next(c for c in clips if c['id']=='heian-godan' and c['first']==15);folder=out/'clips'/c['folder'];indices=[round((c['frames']-1)*i/7) for i in range(8)]
canvas=Image.new('RGB',(1040,650),'#142034');d=ImageDraw.Draw(canvas)
for i,n in enumerate(indices):
 im=Image.open(folder/f'{n:04}.jpg').resize((260,300));x=(i%4)*260;y=(i//4)*325;canvas.paste(im,(x,y+25));d.text((x+10,y+6),f"Godan 15-16  +{n/c['fps']:.2f}s",fill='white')
canvas.save(out/'crescent-sequence.jpg',quality=90)
print('Encoded',len(clips),'app/source pairs at actual speed.')
