"""Refresh catalog and comparison posters from existing curated manifests.
Unlike build-library.py, this does not need source video copies.
"""
import json,textwrap
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[2];r=root/'references';p=r/'catalog.json';catalog=json.loads(p.read_text())
regular='/System/Library/Fonts/Supplemental/Arial.ttf';bold='/System/Library/Fonts/Supplemental/Arial Bold.ttf'
if not Path(regular).exists():regular,bold='DejaVuSans.ttf','DejaVuSans-Bold.ttf'
font=ImageFont.truetype(regular,17);large=ImageFont.truetype(bold,26)
for c in catalog['collections']:
 folder=r/c['path'];m=json.loads((folder/'manifest.json').read_text());c['sources']=m['sources']
 c['movements']=[dict(move,screenshots=[dict(s,id=f'{c["kataId"]}-{s["movement"]:02d}-{s["source"]}-{s["frame"]}-{s["phase"].replace(" ","-")}') for s in m['shots'] if s['movement']==move['number']]) for move in m['movements']]
 if c['kataId'] not in ['heian-yondan','heian-godan']:continue
 for start in range(1,c['countConvention']+1,6):
  counts=list(range(start,min(start+6,c['countConvention']+1)));sheet=Image.new('RGB',(1600,80+280*len(counts)),'#142034');d=ImageDraw.Draw(sheet);d.text((20,15),c['kataId']+f' counts {counts[0]}-{counts[-1]}: A / B / C / D',font=large,fill='white')
  for row,n in enumerate(counts):
   y=80+row*280;d.text((15,y+10),str(n).zfill(2),font=large,fill='#8be2d5')
   for k,line in enumerate(textwrap.wrap(m['movements'][n-1]['name'],23)[:4]):d.text((15,y+48+k*22),line,font=font,fill='white')
   for col,key in enumerate('ABCD'):
    shot=next(s for s in m['shots'] if s['movement']==n and s['source']==key and s['phase']=='reference');im=Image.open(folder/shot['preview']);im.thumbnail((335,225));x=220+col*345;sheet.paste(im,(x+(335-im.width)//2,y));d.text((x+6,y+232),f'{key}: {shot["time"]:.3f}s',font=font,fill='#becde4')
  sheet.save(folder/f'counts-{counts[0]:02d}-{counts[-1]:02d}.jpg',quality=93)
p.write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')
print('Refreshed',sum(len(m['screenshots']) for c in catalog['collections'] for m in c['movements']),'screenshots')
