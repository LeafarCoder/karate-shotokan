"""Measure native-frame activity windows around the curated kata counts.
python tools/references/analyze-timing.py /folder/containing/video-id.mp4
Activity is a screen-space cue, not joint velocity, force or energy.
"""
import csv,json,sys
from pathlib import Path
import cv2,numpy as np
ROOT=Path(__file__).resolve().parents[2];out=ROOT/'references/timing';videos=Path(sys.argv[1])
primary={'heian-shodan':'C','heian-nidan':'B','heian-sandan':'C','heian-yondan':'C','heian-godan':'C'}
result={'schemaVersion':1,'method':'Native-frame top-0.5-percent luminance difference; one-frame holes closed; camera cuts excluded. Windows are visual activity estimates around curated references, not force, energy or calibrated joint measurements.','kata':{}}
for kata,key in primary.items():
 m=json.loads((ROOT/'references/kata'/kata/'manifest.json').read_text());source=m['sources'][key];cap=cv2.VideoCapture(str(videos/(source['id']+'.mp4')));fps=cap.get(cv2.CAP_PROP_FPS)
 if not fps:raise RuntimeError('Missing video: '+source['id'])
 anchors=[]
 for n in range(1,m['countConvention']+1):
  shots=[s for s in m['shots'] if s['movement']==n and s['source']==key]
  shot=next((s for phase in ['reference','extension'] for s in shots if s['phase']==phase),shots[len(shots)//2]);anchors.append(shot['time'])
 start=max(0,anchors[0]-(5 if kata=='heian-yondan' else 2));end=anchors[-1]+1.5;first=round(start*fps);cap.set(cv2.CAP_PROP_POS_FRAMES,first);rows=[];prev=None
 for f in range(first,round(end*fps)+1):
  ok,bgr=cap.read()
  if not ok:break
  gray=cv2.cvtColor(cv2.resize(bgr,(320,180)),cv2.COLOR_BGR2GRAY)
  if prev is None:score=mean=cut=0
  else:
   diff=cv2.absdiff(gray,prev);top=max(32,int(diff.size*.005));score=float(np.mean(np.partition(diff.ravel(),-top)[-top:]));mean=float(np.mean(diff));cut=int(np.mean(diff>35)>.28 and mean>14)
  rows.append([f,round(f/fps,6),round(score,3),round(mean,3),cut]);prev=gray
 cap.release();samples=np.array(rows);activity=samples[:,2].copy()
 cuts=np.where(samples[:,4]>0)[0]
 for c in cuts:activity[max(0,c-1):min(len(activity),c+2)]=0
 activity=np.convolve(activity,[.2,.6,.2],mode='same');events=[]
 for n,anchor in enumerate(anchors):
  a=start if n==0 else anchors[n-1]+.02;b=anchor+min(.16,(anchors[n+1]-anchor)*.22 if n+1<len(anchors) else .16)
  idx=np.where((samples[:,1]>=a)&(samples[:,1]<=b))[0];values=activity[idx]
  baseline=float(np.percentile(values,15));peak=float(np.percentile(values,95));threshold=baseline+max(4,(peak-baseline)*.60)
  active=values>=threshold
  for i in range(1,len(active)-1):
   if active[i-1] and active[i+1]:active[i]=True
  indices=np.where(active)[0];flags=[]
  if len(indices):onset=float(samples[idx[indices[0]],1])-1/fps;settle=float(samples[idx[indices[-1]],1])
  else:onset=max(a,anchor-.35);settle=anchor;flags.append('No separable activity peak; fallback window requires review')
  if any(a<=samples[c,1]<=b for c in cuts):flags.append('Camera cut in count window; timing needs visual review')
  events.append({'count':n+1,'reference':anchor,'onset':round(onset,4),'settle':round(settle,4),'active':round(settle-onset,4),'threshold':round(threshold,2),'flags':flags})
 for i,event in enumerate(events):event['pauseAfter']=round(max(0,events[i+1]['onset']-event['settle']),4) if i+1<len(events) else 1.2
 evidence={'source':key,'videoId':source['id'],'url':source['url'],'fps':fps,'uncertaintySeconds':round(2/fps,4),'samples':rows,'events':events}
 (out/'analysis'/f'{kata}-{key}.json').write_text(json.dumps(evidence,separators=(',',':'))+'\n')
 result['kata'][kata]={'source':key,'videoId':source['id'],'url':source['url'],'fps':fps,'uncertaintySeconds':round(2/fps,4),'events':events}
 print(kata,[(e['count'],e['active'],e['pauseAfter'],bool(e['flags'])) for e in events])
(out/'observed.json').write_text(json.dumps(result,indent=2)+'\n')
with (out/'observed.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['kata','count','source','reference','onset','settle','active','pause_after','flags'])
 for kata,k in result['kata'].items():
  for e in k['events']:w.writerow([kata,e['count'],k['videoId'],e['reference'],e['onset'],e['settle'],e['active'],e['pauseAfter'],'; '.join(e['flags'])])
