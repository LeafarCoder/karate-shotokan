"""Append visually reviewed karate.dev Heian frames without rebuilding old sources.

Usage: python tools/references/add-karate-dev-heian.py /path/to/source-videos
Requires ffprobe, OpenCV, Pillow. The input folder contains <id>.mp4 and yt-dlp
<id>.info.json files. Full video copies remain local/ignored; only the selected
stills and source metadata are added. Selection times are reviewed anchors, not
calibrated motion capture or a licence claim. Run native subject detection and
build-app-references.py after this script; see docs/karate-dev-heian-review.md.
"""
import argparse, bisect, csv, hashlib, json, math, re, subprocess
from fractions import Fraction
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('videos', type=Path)
args = parser.parse_args()
config = json.loads(Path(__file__).with_name('karate-dev-selections.json').read_text())
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 20)
heading = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 27)
new_files = []
summary = []
for kata, selection in config.items():
    folder = ROOT / 'references/kata' / kata
    path = folder / 'manifest.json'
    data = json.loads(path.read_text())
    ident = selection['videoId']
    video = args.videos / (ident + '.mp4')
    info = json.loads((args.videos / (ident + '.info.json')).read_text())
    raw = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=r_frame_rate:frame=best_effort_timestamp_time', '-of', 'json', str(video)])
    timing = json.loads(raw)
    stamps = [float(frame['best_effort_timestamp_time']) for frame in timing['frames']]
    fps = float(Fraction(timing['streams'][0]['r_frame_rate']))
    cap = cv2.VideoCapture(str(video))
    width, height = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    assert len(selection['main']) == data['countConvention']
    # Reruns only replace this addition's source/records; earlier curation survives.
    data['shots'] = [shot for shot in data['shots'] if shot['source'] != 'KD']
    data['sources']['KD'] = {
        'id': ident, 'label': info['title'], 'title': info['title'],
        'channel': info['channel'], 'url': 'https://www.youtube.com/watch?v=' + ident,
        'duration': info['duration'], 'width': width, 'height': height, 'fps': fps,
        'view': selection['view'], 'coverage': list(range(1, data['countConvention'] + 1)),
        'discoveredOn': 'https://karate.dev/kata', 'reviewedAt': '2026-12-11',
        'review': 'All counted actions visually mapped from timestamped overview/fine-sampling sheets; difficult phases checked separately. No joint angles inferred from hidden limbs.',
        'analysisRange': selection['interval'], 'timestampMethod': 'Decoded native frame index and ffprobe best_effort_timestamp_time.',
        'license': info.get('license') or 'No explicit open licence in retrieved YouTube metadata.',
        'localSourceSha256': hashlib.sha256(video.read_bytes()).hexdigest(),
    }
    requested = [(n + 1, t, 'reference') for n, t in enumerate(selection['main'])] + [tuple(row) for row in selection['extras']]
    records = []
    for number, seconds, phase in requested:
        i = bisect.bisect_left(stamps, seconds)
        candidates = [n for n in (i - 1, i) if 0 <= n < len(stamps)]
        frame = min(candidates, key=lambda n: abs(stamps[n] - seconds))
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame)
        ok, bgr = cap.read()
        if not ok:
            raise RuntimeError((kata, frame))
        image = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        name = f'{number:02d}-KD-{frame:06d}-{phase.replace(" ", "-")}.jpg'
        image.save(folder / 'frames' / name, quality=93)
        # Remove only the uniform outside letterbox borders. Preserve full frames.
        rgb = np.asarray(image)
        ys, xs = np.where(np.max(rgb, axis=2) > 40)
        preview = image
        if len(xs):
            preview = image.crop((max(0, int(xs.min()) - 3), max(0, int(ys.min()) - 3),
                min(width, int(xs.max()) + 4), min(height, int(ys.max()) + 4)))
        preview.thumbnail((720, 600))
        preview.save(folder / 'previews' / name, quality=90)
        flags = ['Source-specific demonstration; perspective and occlusion do not establish calibrated 3D joint angles.']
        if str(number) in selection['notes']:
            flags.append(selection['notes'][str(number)])
        record = {'movement': number, 'source': 'KD', 'phase': phase,
            'time': stamps[frame], 'frame': frame, 'file': 'frames/' + name,
            'preview': 'previews/' + name, 'flags': flags,
            'review': 'visually mapped' if phase == 'reference' else 'manually located phase'}
        records.append(record)
        new_files.append(str(folder / 'previews' / name))
    cap.release()
    data['shots'] += records
    data['shots'].sort(key=lambda s: (s['movement'], s['source'], s['time']))
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    # Refresh the offline gallery's embedded data and remove obsolete source counts.
    gallery = folder / 'index.html'
    page = gallery.read_text()
    page = re.sub(r'(<script id="data" type="application/json">).*?(</script>)',
        lambda m: m[1] + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + m[2], page, flags=re.S)
    page = re.sub(r'All (?:four|five|six) sources', 'All sources', page)
    page = re.sub(r"\$\('intro'\).textContent\s*=\s*`.*?`;",
        "$('intro').textContent=`${data.shots.length} selected screenshots from ${Object.keys(data.sources).length} videos. All ${data.countConvention} counted movements have references; phase labels and viewing limitations remain source-specific.`;", page)
    if 'karate-dev-counts.jpg' not in page:
        page = page.replace('<nav>', '<nav><a href="karate-dev-counts.jpg">Colorado source: all counts</a><a href="karate-dev-phases.jpg">Colorado source: selected phases</a>', 1)
    gallery.write_text(page)
    with (folder / 'timestamps.csv').open('w', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['movement', 'name', 'source', 'video_id', 'phase', 'seconds', 'frame', 'image', 'youtube_url', 'review', 'notes'])
        for shot in data['shots']:
            s = data['sources'][shot['source']]
            writer.writerow([shot['movement'], data['movements'][shot['movement'] - 1]['name'], shot['source'], s['id'], shot['phase'], shot['time'], shot['frame'], shot['file'], s['url'] + '&t=' + str(int(shot['time'])) + 's', shot.get('review', ''), ' '.join(shot.get('flags', []))])
    # A dedicated KD contact sheet makes this addition directly reviewable.
    for group, shots in [('counts', [s for s in records if s['phase'] == 'reference']), ('phases', [s for s in records if s['phase'] != 'reference'])]:
        cols, tw, th = 4, 400, 315
        sheet = Image.new('RGB', (cols * tw, 65 + math.ceil(len(shots) / cols) * th), '#142034')
        draw = ImageDraw.Draw(sheet)
        draw.text((16, 12), kata.replace('-', ' ').title() + ' · Colorado Karate Club · ' + group, font=heading, fill='white')
        for i, shot in enumerate(shots):
            im = Image.open(folder / shot['preview'])
            im.thumbnail((390, 245))
            x, y = i % cols * tw, 65 + i // cols * th
            sheet.paste(im, (x + (tw - im.width) // 2, y))
            draw.text((x + 10, y + 250), f'{shot["movement"]:02d} · {shot["time"]:.3f}s · {shot["phase"]}', font=font, fill='white')
        sheet.save(folder / f'karate-dev-{group}.jpg', quality=93)
    summary.append({'kataId': kata, 'videoId': ident, 'counts': data['countConvention'], 'addedShots': len(records), 'reviewedRange': selection['interval']})
    print(kata, len(records), 'reviewed snapshots', flush=True)

# Refresh catalog records from manifests; no generated images or old frames touched.
catalog_path = ROOT / 'references/catalog.json'
catalog = json.loads(catalog_path.read_text())
for collection in catalog['collections']:
    if collection['kataId'] not in config:
        continue
    data = json.loads((ROOT / 'references' / collection['path'] / 'manifest.json').read_text())
    collection['sources'] = data['sources']
    collection['movements'] = [dict(move, screenshots=[dict(shot, id=f'{collection["kataId"]}-{shot["movement"]:02d}-{shot["source"]}-{shot["frame"]}-{shot["phase"].replace(" ", "-")}') for shot in data['shots'] if shot['movement'] == move['number']]) for move in data['movements']]
catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
(ROOT / 'artifacts/karate-dev/new-preview-files.json').write_text(json.dumps(new_files))
(ROOT / 'references/karate-dev/heian-review.json').write_text(json.dumps({'reviewedAt': '2026-12-11', 'method': 'Visual overview of all five full videos, then native timestamped snapshots mapped to all 117 application counts. Source-specific phases; no choreography change.', 'collections': summary}, indent=2) + '\n')
print('New preview paths: artifacts/karate-dev/new-preview-files.json')
