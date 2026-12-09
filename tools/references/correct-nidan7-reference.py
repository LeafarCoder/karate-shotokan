"""Correct source C's mistimed count-7 phases from a native-frame video copy.
Usage: python tools/references/correct-nidan7-reference.py video.mp4
"""
import csv,json,re,sys
from pathlib import Path
import cv2
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[2];out=root/'references/kata/heian-nidan'
m=json.loads((out/'manifest.json').read_text());cap=cv2.VideoCapture(sys.argv[1]);fps=cap.get(cv2.CAP_PROP_FPS)
assert abs(fps-m['sources']['C']['fps'])<.001,'source frame rate changed'
corrections={360:('preparation','Before the kick chamber; not a chamber endpoint.'),368:('chamber','Earlier extension label was wrong: the knee is still chambered.'),372:('extension approach','The leg is opening; this is before peak extension, not retraction.')}
for shot in m['shots']:
 if shot['movement']==7 and shot['source']=='C' and shot['frame'] in corrections:
  shot['previousPhase']={360:'chamber',368:'extension',372:'retraction'}[shot['frame']];shot['legacyId']=f'heian-nidan-07-C-{shot["frame"]}-{shot["previousPhase"]}';shot['phase'],note=corrections[shot['frame']];shot['review']='Corrected by native-frame review';shot['flags']=list(dict.fromkeys(shot['flags']+[note]))
for frame,phase in [(374,'extension'),(379,'retraction')]:
 name=f'07-C-{phase}-{frame:05}.jpg';cap.set(cv2.CAP_PROP_POS_FRAMES,frame);ok,bgr=cap.read();assert ok
 im=Image.fromarray(cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB));im.save(out/'frames'/name,quality=95);preview=im.copy();preview.thumbnail((720,600));preview.save(out/'previews'/name,quality=93)
 shot={'movement':7,'source':'C','phase':phase,'time':frame/fps,'frame':frame,'file':'frames/'+name,'preview':'previews/'+name,'width':im.width,'height':im.height,'review':'Visually checked at native frame rate','flags':['Captured from the native-rate 360 × 640 stream; older frames used a higher-resolution stream.'] + (['Kicking foot is near the left source edge; toe shape is not measured from this view.'] if phase=='extension' else [])}
 m['shots']=[s for s in m['shots'] if not(s['movement']==7 and s['source']=='C' and s['frame']==frame)];m['shots'].append(shot)
m['shots'].sort(key=lambda s:(s['movement'],s['source'],s['time']));(out/'manifest.json').write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n')
p=out/'index.html';page=p.read_text();page=re.sub(r'(<script id="data" type="application/json">).*?(</script>)',lambda x:x[1]+json.dumps(m,ensure_ascii=False).replace('</','<\\/')+x[2],page,flags=re.S);p.write_text(page)
with (out/'timestamps.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['movement','name','source','video_id','phase','seconds','frame','image','youtube_url','review','notes'])
 for s in m['shots']:
  source=m['sources'][s['source']];w.writerow([s['movement'],m['movements'][s['movement']-1]['name'],s['source'],source['id'],s['phase'],s['time'],s['frame'],s['file'],source['url']+'&t='+str(int(s['time']))+'s',s.get('review',''),' '.join(s['flags'])])
# Replace the misleading C row in the phase poster, leaving other sources intact.
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',19);big=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',28)
canvas=Image.new('RGB',(1440,1260),'#142034');d=ImageDraw.Draw(canvas);d.text((24,20),'Count 7 · chamber → kick → retraction',font=big,fill='white')
for row,key in enumerate('ABCD'):
 y=80+row*255;d.text((20,y+10),key,font=big,fill='#8be2d5')
 for col,phase in enumerate(['chamber','extension','retraction']):
  shots=[s for s in m['shots'] if s['movement']==7 and s['source']==key and s['phase']==phase];s=shots[-1];im=Image.open(out/s['file']);im.thumbnail((380,215));x=100+col*440;canvas.paste(im,(x+(380-im.width)//2,y));d.text((x+8,y+220),f'{phase} · {s["time"]:.3f}s',font=font,fill='white')
canvas.save(out/'count-07-phases.jpg',quality=94)
print('Corrected source C: chamber 12.279s, peak 12.479s, recoil 12.646s; original images retained.')
