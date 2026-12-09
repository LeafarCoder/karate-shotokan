"""Build the offline library landing page from its catalog."""
import json,html
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];r=ROOT/'references';catalog=json.loads((r/'catalog.json').read_text());collections=catalog['collections'];total=sum(len(m['screenshots']) for c in collections for m in c['movements']);videos={s['id'] for c in collections for s in c['sources'].values()};counts=sum(c['countConvention'] for c in collections)
rows=[];tech={}
for c in collections:
 name=c['kataId'].replace('-',' ').title();shots=sum(len(m['screenshots']) for m in c['movements']);rows.append(f'<tr><th><a href="{c["path"]}/{c["gallery"]}">{name}</a></th><td>{c["countConvention"]}</td><td>{len(c["sources"])}</td><td>{shots}</td><td><a href="{c["path"]}/repertoire-{c["countConvention"]}.jpg">Overview</a> · <a href="{c["path"]}/timestamps.csv">Timestamps</a></td></tr>')
 for m in c['movements']:
  for key in m.get('techniqueKeys',[]):tech.setdefault(key,[]).append(f'<a href="{c["path"]}/{c["gallery"]}#count-{m["number"]}">{name} {m["number"]:02d}: {html.escape(m["name"])}</a>')
lookup=''.join(f'<details><summary>{html.escape(key)} · {len(links)} counts</summary><ul>'+''.join('<li>'+a+'</li>' for a in links)+'</ul></details>' for key,links in sorted(tech.items()))
page=f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Heian reference library</title><style>:root{{color-scheme:dark}}*{{box-sizing:border-box}}body{{margin:0 auto;padding:32px;max-width:1300px;background:#111827;color:#eef3fb;font:17px/1.6 system-ui}}h1{{font-size:clamp(32px,5vw,56px);line-height:1.15}}a{{color:#8be2d5}}p{{color:#b7c5d9;max-width:90ch}}table{{border-collapse:collapse;width:100%;margin:24px 0}}td,th{{text-align:left;padding:14px;border-bottom:1px solid #3a4b64}}.scroll{{overflow:auto}}img{{max-width:100%;height:auto}}details{{padding:10px 0;border-bottom:1px solid #3a4b64}}summary{{cursor:pointer}}nav{{display:flex;flex-wrap:wrap;gap:20px}}:focus-visible{{outline:3px solid #8be2d5}}li{{margin:6px 0}}</style><h1>Heian reference library</h1><p>{total} screenshots · {len(videos)} source videos · all {counts} counted movements across five kata. Open a kata for original frames, exact timestamps, source links, phase sequences and viewing limitations.</p><nav><a href="timing/index.html">Timing and actual-speed comparisons</a><a href="pose-review/index.html">Pose corrections: before / after</a><a href="README.md">Library conventions</a><a href="research-notes.md">Research and findings</a><a href="catalog.json">App-facing catalog</a></nav><div class="scroll"><table><thead><tr><th>Kata</th><th>Counts</th><th>Videos</th><th>Screenshots</th><th>Indexes</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div><p>Main count references were visually mapped. Automatically selected transition candidates are clearly labelled; a camera cut or hidden limb cannot establish a 3D joint path. Count conventions and source-specific execution differences remain explicit.</p><img src="library-overview.jpg" alt="Four-video comparison examples from Shodan, Sandan, Yondan and Godan"><h2>Find references by technique</h2><p>Technique keys match the application's vocabulary. Labels are lookup aids; consult source-specific notes before using an image as a pose target.</p>{lookup}</html>'''
(r/'index.html').write_text(page)
print(total,'screenshots',len(videos),'videos',counts,'counts',len(tech),'technique keys')

# A compact four-source example for each newly researched kata.
from PIL import Image, ImageDraw, ImageFont
font_path = '/System/Library/Fonts/Supplemental/Arial.ttf'
bold_path = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
if not Path(font_path).exists():
    font_path, bold_path = 'DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'
font = ImageFont.truetype(font_path, 19)
title = ImageFont.truetype(bold_path, 28)
poster = Image.new('RGB', (1600, 1440), '#142034')
draw = ImageDraw.Draw(poster)
for row, (kata, count) in enumerate([('heian-shodan', 7), ('heian-sandan', 12), ('heian-yondan', 6), ('heian-godan', 19)]):
    base = r / 'kata' / kata
    manifest = json.loads((base / 'manifest.json').read_text())
    y = row * 360
    draw.text((20, y + 10), kata.replace('-', ' ').title() + f' · count {count:02d} · four video sources', font=title, fill='white')
    for col, key in enumerate('ABCD'):
        shots = [s for s in manifest['shots'] if s['movement'] == count and s['source'] == key]
        shot = next(s for s in shots if s['phase'] == 'reference')
        if kata == 'heian-godan':
            sequence = [s for s in shots if s['phase'] == 'jump sequence']
            shot = sequence[len(sequence) // 2]
        image = Image.open(base / shot['preview'])
        image.thumbnail((390, 245))
        x = col * 400
        poster.paste(image, (x + (400 - image.width) // 2, y + 55))
        draw.text((x + 14, y + 308), f'{key} · {shot["time"]:.3f}s · {shot["phase"]}', font=font, fill='#becde4')
poster.save(r / 'library-overview.jpg', quality=94)
