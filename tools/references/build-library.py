"""Rebuild curated Heian research collections from local source video copies.
Usage: python tools/references/build-library.py /path/to/source-videos
Dependencies: opencv-python-headless, numpy, Pillow. Videos are not bundled.
"""
import argparse,csv,json,math,re,textwrap
from pathlib import Path
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[2]
CFG=json.loads((Path(__file__).with_name('heian-selections.json')).read_text())
parser=argparse.ArgumentParser();parser.add_argument('videos',type=Path);args=parser.parse_args()
FONT='/System/Library/Fonts/Supplemental/Arial.ttf';BOLD='/System/Library/Fonts/Supplemental/Arial Bold.ttf'
if not Path(FONT).exists():FONT='DejaVuSans.ttf';BOLD='DejaVuSans-Bold.ttf'
font=ImageFont.truetype(FONT,17);small=ImageFont.truetype(FONT,14);large=ImageFont.truetype(BOLD,26)
TEMPLATE=(ROOT/'references/kata/heian-nidan/index.html').read_text()
METHOD='Native video frames in the mapped kata/teaching interval were analyzed. High-motion spans retain native-rate candidates with 150 ms padding; quieter holds retain 2 fps candidates. Main count references were visually mapped using overview and fine sampling sheets. Additional transition candidates are selected by motion energy and explicitly marked as automatically selected. Camera cuts, freeze frames, occlusions and style differences are retained as limitations; no frames are generated or interpolated.'
all_collections=[]
for kata,cfg in CFG.items():
 out=ROOT/'references/kata'/kata;out.mkdir(parents=True,exist_ok=True)
 for subdir in ['frames','previews','analysis']:(out/subdir).mkdir(exist_ok=True)
 moves=[{'number':n+1,'name':name,'techniqueKeys':cfg['techniqueKeys'][n],'note':'Count references use the application’s counting convention. A count can contain several actions; inspect its transition samples and source video before using it as a pose target.'} for n,name in enumerate(cfg['labels'])]
 if kata=='heian-godan':moves[10]['note']='Hand-shape comparison required: source D labels this action tate-shuto-uke. Do not copy the app’s current punch label without checking the open-hand/fist action in each source.'
 if kata=='heian-yondan':
  for n in [5,8]:moves[n-1]['note']='The 27-count convention assigns a separate count to the closed preparation before the kick. Other instructional counts may combine it with the kick; match actions rather than spoken numbers.'
 manifest={'title':cfg['name']+' — video reference repertoire','kataId':kata,'countConvention':cfg['count'],'method':METHOD,'review':cfg['review'],'sources':{},'movements':moves,'shots':[]}
 for key,source in cfg['sources'].items():
  ident=source['id'];path=args.videos/(ident+'.mp4');info=json.loads((args.videos/(ident+'.info.json')).read_text());cap=cv2.VideoCapture(str(path));fps=cap.get(cv2.CAP_PROP_FPS);width=int(cap.get(cv2.CAP_PROP_FRAME_WIDTH));height=int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT));times=cfg['times'][key]
  start=max(0,min(times)-1.5);end=min(info['duration']-.1,max(times)+1);first=round(start*fps);last=round(end*fps);cap.set(cv2.CAP_PROP_POS_FRAMES,first);rows=[];prev=None
  for frame in range(first,last+1):
   ok,bgr=cap.read()
   if not ok:break
   gray=cv2.cvtColor(cv2.resize(bgr,(160,120)),cv2.COLOR_BGR2GRAY);score=0 if prev is None else float(np.percentile(cv2.absdiff(gray,prev),95));sharp=float(cv2.Laplacian(gray,cv2.CV_32F).var());rows.append([frame,round(frame/fps,5),round(score,3),round(sharp,3)]);prev=gray
  scores=np.array([r[2] for r in rows]);threshold=max(4,float(np.percentile(scores,60)));active=scores>threshold;pad=max(1,round(fps*.15));active=np.convolve(active.astype(int),np.ones(2*pad+1,dtype=int),mode='same')>0;candidates=[r[0] for i,r in enumerate(rows) if active[i] or r[0]%max(1,round(fps/2))==0]
  analysis={'sourceId':ident,'fps':fps,'analysisRange':[first/fps,rows[-1][1]],'framesAnalyzed':len(rows),'motionThreshold':threshold,'samples':rows,'adaptiveSampleIndices':candidates};(out/'analysis'/f'{key}-motion.json').write_text(json.dumps(analysis,separators=(',',':')))
  manifest['sources'][key]={'id':ident,'label':info['title'],'title':info['title'],'channel':info.get('channel'),'url':'https://www.youtube.com/watch?v='+ident,'duration':info['duration'],'width':width,'height':height,'fps':fps,'framesAnalyzed':len(rows),'adaptiveCandidates':len(candidates),'analysisRange':analysis['analysisRange'],'view':source['view'],'lineage':source['lineage'],'coverage':list(range(1,cfg['count']+1)),'analysis':'analysis/'+key+'-motion.json'}
  selected=[{'movement':n+1,'time':t,'phase':'reference','review':'visually mapped','flags':[]} for n,t in enumerate(times)]+[dict(s,review='manually located phase') for s in cfg['extras'] if s['source']==key]
  # Three motion-energy quantiles per count from the modern continuous demo.
  # They are transition candidates, not claimed anatomical endpoints.
  if key=='C':
   for n,t in enumerate(times):
    a=first/fps if n==0 else times[n-1]+.04;b=t-.04
    pool=[r for r in rows if a<=r[1]<=b and r[2]>threshold]
    if len(pool)<3:continue
    weights=np.cumsum([r[2] for r in pool]);seen=set()
    for quantile in [.2,.5,.8]:
     row=pool[min(len(pool)-1,int(np.searchsorted(weights,weights[-1]*quantile)))];frame=row[0]
     if frame in seen:continue
     seen.add(frame);selected.append({'movement':n+1,'time':row[1],'phase':'transition candidate','review':'automatic motion selection','flags':['Automatically selected intermediate frame; inspect the sequence before assigning a named subphase.']})
  unique=set()
  for s in selected:
   frame=round(s['time']*fps);n=s['movement'];phase=s['phase'];identity=(n,frame,phase)
   if identity in unique:continue
   unique.add(identity);cap.set(cv2.CAP_PROP_POS_FRAMES,frame);ok,bgr=cap.read()
   if not ok:raise RuntimeError((kata,key,frame))
   name=f'{n:02d}-{key}-{frame:06d}-{phase.replace(" ","-")}.jpg';original=Image.fromarray(cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB));original.save(out/'frames'/name,quality=93)
   # Preview only: remove legacy black borders, preserve original pixels in frames/.
   image=original
   if key in ['A','B']:
    rgb=np.array(original);mask=np.max(rgb,axis=2)>45;ys,xs=np.where(mask)
    if len(xs):image=image.crop((max(0,int(xs.min())-3),max(0,int(ys.min())-3),min(width,int(xs.max())+4),min(height,int(ys.max())+4)))
   image.thumbnail((720,600));image.save(out/'previews'/name,quality=90)
   flags=list(s['flags'])
   if key=='B':flags.append('Historical recording / SKIF comparison: retain source-specific execution; small or blurred limbs may limit angle inference.')
   if key=='D':flags.append('Edited instructional footage with held frames and possible mirror reflections; follow the main performer.')
   if kata=='heian-sandan' and key=='D' and n in [2,5,12,14,16,19]:flags.append('Brief phase in a wide view; performer is small. Compare the other three sources.')
   if kata=='heian-yondan' and key in ['A','B','C'] and n in [15,19]:flags.append('Rear/foreshortened kick view; this reference is not a calibrated extension measurement.')
   if kata=='heian-godan' and n==11:flags.append('Compare open-hand tate-shuto versus fist shape across the sources.')
   record={'movement':n,'source':key,'phase':phase,'time':frame/fps,'frame':frame,'file':'frames/'+name,'preview':'previews/'+name,'flags':flags,'review':s['review']};manifest['shots'].append(record)
  cap.release();print(kata,key,len(rows),'native frames',len(selected),'selections',flush=True)
 manifest['shots'].sort(key=lambda s:(s['movement'],s['source'],s['time']))
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
 with (out/'timestamps.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['movement','name','source','video_id','phase','seconds','frame','image','youtube_url','review','notes'])
  for s in manifest['shots']:w.writerow([s['movement'],moves[s['movement']-1]['name'],s['source'],manifest['sources'][s['source']]['id'],s['phase'],s['time'],s['frame'],s['file'],manifest['sources'][s['source']]['url']+'&t='+str(int(s['time']))+'s',s['review'],' '.join(s['flags'])])
 # Offline gallery reuses the established reference viewer.
 page=re.sub(r'(<script id="data" type="application/json">).*?(</script>)',lambda m:m[1]+json.dumps(manifest,ensure_ascii=False).replace('</','<\\/')+m[2],TEMPLATE,flags=re.S)
 page=page.replace('Heian Nidan',cfg['name']).replace('26-count',str(cfg['count'])+'-count').replace('All 26 counts','All '+str(cfg['count'])+' counts').replace('26-count convention',str(cfg['count'])+'-count convention').replace('All five sources','All four sources').replace('repertoire-26.jpg',f'repertoire-{cfg["count"]}.jpg')
 page=re.sub(r'<a href="count-07-phases.jpg">.*?</a>','<a href="phase-sequences.jpg">Key phase sequences</a>',page)
 page=page.replace('The 15-second excerpt ends around count 15.','The selected source intervals cover the full sequence. Some tutorial sequences use cuts and freeze frames.').replace('Technique names are reference labels, not corrections inferred from the current app.','Technique names are reference labels; source-specific differences and automatically selected transition candidates are flagged.').replace('kata/heian-nidan/steps','kata/'+kata+'/steps')
 page=re.sub(r"\$\('intro'\).textContent=`.*?`;",lambda m:"$('intro').textContent=`${data.shots.length} selected screenshots from four videos. All ${data.countConvention} counts have four source references, with extra phase and transition samples.`;",page)
 page=page.replace('preparation / transition / recovery frames','phase / transition frames')
 (out/'index.html').write_text(page)
 # Main repertoire and four-way comparison pages.
 refs=[s for s in manifest['shots'] if s['phase']=='reference']
 def tile(path,w,h):
  im=Image.open(out/path);im.thumbnail((w,h));return im
 cw,ch=360,300;poster=Image.new('RGB',(1440,100+math.ceil(cfg['count']/4)*ch),'#142034');d=ImageDraw.Draw(poster);d.text((20,16),cfg['name']+' · numbered screenshot repertoire',font=large,fill='white');d.text((20,56),'Four video sources per count · timestamps and phases in index.html',font=font,fill='#becde4')
 for i,m in enumerate(moves):
  s=next(s for s in refs if s['movement']==i+1 and s['source']=='A');im=tile(s['preview'],350,215);x=i%4*cw;y=100+i//4*ch;poster.paste(im,(x+(cw-im.width)//2,y));d.text((x+10,y+216),f'{i+1:02d} · A · {s["time"]:.3f}s',font=font,fill='white')
  for k,line in enumerate(textwrap.wrap(m['name'],35)[:2]):d.text((x+10,y+241+k*19),line,font=small,fill='#becde4')
 poster.save(out/f'repertoire-{cfg["count"]}.jpg',quality=93)
 for start in range(1,cfg['count']+1,6):
  counts=list(range(start,min(start+6,cfg['count']+1)));sheet=Image.new('RGB',(1600,80+280*len(counts)),'#142034');d=ImageDraw.Draw(sheet);d.text((20,15),cfg['name']+f' · counts {counts[0]}–{counts[-1]} · A / B / C / D',font=large,fill='white')
  for row,n in enumerate(counts):
   y=80+row*280;d.text((15,y+10),str(n).zfill(2),font=large,fill='#8be2d5')
   for k,line in enumerate(textwrap.wrap(moves[n-1]['name'],23)[:4]):d.text((15,y+48+k*22),line,font=font,fill='white')
   for col,key in enumerate('ABCD'):
    s=next(s for s in refs if s['movement']==n and s['source']==key);im=tile(s['preview'],335,225);x=220+col*345;sheet.paste(im,(x+(335-im.width)//2,y));d.text((x+6,y+232),f'{key} · {s["time"]:.3f}s',font=font,fill='#becde4')
  sheet.save(out/f'counts-{counts[0]:02d}-{counts[-1]:02d}.jpg',quality=93)
 # Phase sheets explicitly exclude the automatically selected candidates.
 phases=[s for s in manifest['shots'] if s['phase'] not in ['reference','transition candidate']]
 if not phases:phases=[s for s in manifest['shots'] if s['phase']=='transition candidate'][:20]
 sheet=Image.new('RGB',(1440,80+math.ceil(len(phases)/5)*225),'#142034');d=ImageDraw.Draw(sheet);d.text((18,18),cfg['name']+' · key phase sequences (chronological within source)',font=large,fill='white')
 phases.sort(key=lambda s:(s['movement'],s['source'],s['time']))
 for i,s in enumerate(phases):
  im=tile(s['preview'],280,175);x=i%5*288;y=80+i//5*225;sheet.paste(im,(x+(288-im.width)//2,y));d.text((x+6,y+178),f'{s["movement"]:02d} · {s["source"]} · {s["time"]:.3f}s',font=font,fill='white');d.text((x+6,y+201),s['phase'],font=small,fill='#becde4')
 sheet.save(out/'phase-sequences.jpg',quality=93)
 collection={'id':kata+'-video-reference-v1','kataId':kata,'countConvention':cfg['count'],'path':'kata/'+kata,'manifest':'manifest.json','gallery':'index.html','sources':manifest['sources'],'movements':[dict(m,screenshots=[dict(s,id=f'{kata}-{s["movement"]:02d}-{s["source"]}-{s["frame"]}-{s["phase"].replace(" ","-")}') for s in manifest['shots'] if s['movement']==m['number']]) for m in moves]};all_collections.append(collection)
 print('Built',kata,len(manifest['shots']),'screenshots',flush=True)
cat_path=ROOT/'references/catalog.json';catalog=json.loads(cat_path.read_text());replaced={c['kataId'] for c in all_collections};catalog['collections']=[c for c in catalog['collections'] if c['kataId'] not in replaced]+all_collections;catalog['collections'].sort(key=lambda c:['heian-shodan','heian-nidan','heian-sandan','heian-yondan','heian-godan'].index(c['kataId']));cat_path.write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')
