"""Package existing reference pixels + reviewed subject boxes for the app.

Optional first argument imports JSON output from detect-karateka.swift. Original
images remain unchanged; the browser clips each image around the supplied box.
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
BOXES=ROOT/'references/karateka-boxes.json'
OVERRIDES={
 'heian-nidan/previews/20-KD-001735-reference.jpg':[295,25,245,360],
 'heian-sandan/previews/12-B-000982-raised-knee.jpg':[45,0,145,187],
 'heian-yondan/previews/09-B-000812-reference.jpg':[4,0,202,206],
 'heian-yondan/previews/12-B-000889-chamber.jpg':[148,0,91,224],
 'heian-yondan/previews/12-B-000894-reference.jpg':[115,0,116,219],
}
def optimize_preview(source, destination):
    original = source.read_bytes()
    # Both variants copy the original DCT coefficients and metadata without re-encoding.
    candidates = [original]
    for scan in ([], ['-progressive']):
        candidates.append(subprocess.run(
            ['jpegtran', '-copy', 'all', '-optimize', *scan],
            input=original, capture_output=True, check=True,
        ).stdout)
    destination.write_bytes(min(candidates, key=len))

if len(sys.argv)>1:
    boxes={}
    for row in json.loads(Path(sys.argv[1]).read_text()):
        path=Path(row['file']);key=str(path.relative_to(ROOT/'references/kata'))
        box=OVERRIDES.get(key,row.get('box'))
        if not box:raise ValueError('Subject needs visual review: '+key)
        boxes[key]={'width':row['width'],'height':row['height'],
            'box':[round(v,2) for v in box],
            'method':'visually-reviewed' if key in OVERRIDES else row['method'],
            'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    BOXES.write_text(json.dumps({'space':'preview pixels, top-left origin','images':boxes},indent=2)+'\n')
boxes=json.loads(BOXES.read_text())['images']
total=0
for manifest in sorted((ROOT/'references/kata').glob('*/manifest.json')):
    data=json.loads(manifest.read_text());kata=manifest.parent.name
    out=ROOT/'public/references'/kata;out.mkdir(parents=True,exist_ok=True)
    frames=[]
    for shot in data['shots']:
        original=manifest.parent/shot['preview'];key=kata+'/'+shot['preview']
        geometry=boxes[key]
        assert hashlib.sha256(original.read_bytes()).hexdigest()==geometry['sha256'],key+' changed; recalculate its subject box'
        x,y,w,h=geometry['box'];assert w>5 and h>5
        # Symmetric padding is deliberately not clamped to the frame: otherwise
        # a performer near one edge would be pushed off-centre in the crop.
        mx=max(8,w*.12);my=max(8,h*.10)
        crop=[round(x-mx,2),round(y-my,2),round(w+mx*2,2),round(h+my*2,2)]
        name=original.name;optimize_preview(original,out/name)
        frames.append({'movement':shot['movement'],'source':shot['source'],
            'phase':shot['phase'],'time':shot['time'],'frame':shot['frame'],
            'image':name,'width':geometry['width'],'height':geometry['height'],
            'box':geometry['box'],'crop':crop,
            'automatic':shot.get('review')=='automatic motion selection' or shot['phase']=='transition candidate'})
    sources={key:{'id':s['id'],'title':s.get('title',s.get('label',key)),
        'channel':s.get('channel') or s.get('label',key),'url':s['url']}
        for key,s in data['sources'].items()}
    payload={'kataId':kata,'count':data['countConvention'],'sources':sources,'frames':frames}
    (out/'index.json').write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
    total+=len(frames)
print(f'Packaged {total} centred references for five kata; source pixels preserved.')
