"""Build the durable technique/kata posture comparison from actual mesh renders."""
from pathlib import Path
from html import escape
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2] / 'references' / 'posture-review'
cases = [
    ('gyaku-kamae', 'Gyaku-zuki · kamae'),
    ('gyaku-finish', 'Gyaku-zuki · punch'),
    ('zenkutsu', 'Zenkutsu-dachi'),
    ('oi-finish', 'Oi-zuki · punch'),
    ('gedan-finish', 'Gedan-barai · finish'),
    ('age-finish', 'Age-uke · finish'),
    ('nidan-21', 'Heian Nidan · movement 21 (Gyaku-zuki)'),
    ('shodan-1', 'Heian Shodan · movement 1 (Gedan-barai)'),
]
rows = []
for slug, title in cases:
    cells = ''.join(f'<figure><img loading="lazy" src="{stage}/{slug}-{angle}.jpg"><figcaption>{stage} · {angle}°</figcaption></figure>' for angle in [15, 90] for stage in ['before', 'after'])
    rows.append(f'<section><h2>{escape(title)}</h2><div class="views">{cells}</div></section>')
html = '''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shared technique and kata postures</title>
<style>body{background:#142133;color:#edf0fa;font:18px/1.5 system-ui;max-width:1600px;margin:auto;padding:28px}a{color:#8ce0d4}.views{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}figure{margin:0}img{width:100%;display:block}figcaption{padding:8px}section{margin:36px 0}@media(max-width:850px){.views{grid-template-columns:repeat(2,1fr)}}h1{line-height:1.15}</style>
<a href="../index.html">Reference library</a><h1>Shared technique and kata postures</h1><p>The earlier front-stance correction covered kata. Standalone techniques now share the same stance geometry and arm-resolution policy. Compare the lower pelvis, longer stance, extended rear leg and close, rib-level hikite.</p><p>Each before/after pair uses the same camera and actual human mesh. Kata views are aligned to their movement direction. The standard front stance changes consistently; each technique retains its own active hand target.</p><p><a href="../../docs/shared-postures.md">Implementation and consistency checks</a></p>
'''+''.join(rows)
(root/'index.html').write_text(html)
# Compact, legible preview showing both guard and attack from the same camera.
canvas = Image.new('RGB', (1040, 1300), '#142133')
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 25)
for row, (slug,title) in enumerate(cases[:2]):
    y=row*650
    draw.text((20,y+10), title, font=font, fill='#edf0fa')
    for col, stage in enumerate(['before','after']):
        pic=Image.open(root/stage/f'{slug}-90.jpg')
        canvas.paste(pic,(col*520,y+45))
        draw.text((col*520+20,y+610),stage,font=font,fill='#edf0fa')
canvas.save(root/'comparison.jpg',quality=92)
print('Built shared-posture gallery and Gyaku-zuki comparison')
