"""Build labelled model/reference sheets from saved, attributed native frames."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[2];out=root/'references/nidan7-review';head=root/'references/head-review'
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',21);small=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',17)
items=[
 (out/'before/heian-nidan-07--90.jpg',(20,75,440,530),'Previous model','Same fixed camera as corrected model'),
 (out/'after/heian-nidan-07--90.jpg',(20,75,440,530),'Corrected model','Moderate kick · gaze toward attack'),
 (root/'references/kata/heian-nidan/frames/07-D-extension-00165.jpg',(0,300,650,1035),'D · 5.500s','Lower kick · foot clipped at source edge'),
 (root/'references/kata/heian-nidan/frames/07-A-extension-00318.jpg',(70,80,395,400),'A · 10.600s','Higher kick · rear oblique'),
 (root/'references/kata/heian-nidan/frames/07-C-extension-00374.jpg',(0,185,170,425),'C · 12.479s · corrected timing','Native peak · original stream 360 × 640'),
 (root/'references/kata/heian-nidan/frames/07-B-extension-00399.jpg',(145,380,600,980),'B · 13.313s','Rear view · independent performer')]
canvas=Image.new('RGB',(1500,1240),'#142034');d=ImageDraw.Draw(canvas)
for i,(file,box,title,note) in enumerate(items):
 im=Image.open(file).crop(box);scale=min(480/im.width,530/im.height);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS);x=(i%3)*500;y=(i//3)*620;d.text((x+15,y+9),title,font=font,fill='white');canvas.paste(im,(x+(500-im.width)//2,y+42+(530-im.height)//2));d.text((x+12,y+585),note,font=small,fill='#becde4')
canvas.save(out/'comparison.jpg',quality=94)
profile=Image.new('RGB',(1040,650),'#142034');d=ImageDraw.Draw(profile)
for i,stage in enumerate(['before','after']):
 im=Image.open(head/stage/'heian-nidan-7-90.jpg');profile.paste(im,(i*520,40));d.text((i*520+18,7),stage.title()+' head rendering',font=font,fill='white')
profile.save(head/'comparison.jpg',quality=94)
cards=''.join(f'<h2>{name}</h2><div class="pair"><figure><img src="before/{ident}-{n}-{a}.jpg" alt="Previous head rendering"><figcaption>Previous rendering</figcaption></figure><figure><img src="after/{ident}-{n}-{a}.jpg" alt="Connected neck and rigid head"><figcaption>Renderer correction</figcaption></figure></div>' for ident,n,name in [('heian-nidan',7,'Nidan 7'),('heian-yondan',6,'Yondan 6'),('heian-yondan',9,'Yondan 9')] for a in [90,20])
(head/'index.html').write_text(f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Human head rendering correction</title><style>body{{font:17px/1.5 system-ui;background:#142034;color:#eef3fb;max-width:1100px;margin:2rem auto;padding:0 1rem}}a{{color:#8be2d5}}.pair{{display:grid;grid-template-columns:1fr 1fr;gap:1rem}}figure{{margin:0}}img{{width:100%}}@media(max-width:600px){{.pair{{grid-template-columns:1fr}}}}</style><h1>Human neck/head rendering correction</h1><p>These close-ups isolate the renderer change with the original body poses held constant. The neck is attached above the solved shoulders; the head keeps its bind attachment and shape. Cameras use the same head-relative viewing angles.</p><p>The subsequent Nidan 7 body correction is separate: <a href="../nidan7-review/index.html">final whole-pose audit and video references</a>.</p>{cards}')
print('Built six-panel body comparison and isolated head close-ups.')
