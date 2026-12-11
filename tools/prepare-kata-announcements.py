"""Generate firmer Japanese kata declarations, preserving ordinary study speech.

Run with the same Kokoro environment/cache as generate-pronunciation.py.
Only the five Heian names get dedicated feminine and masculine recordings.
The exclamation, tighter pace and restrained compression give the declaration
more presence; it is still spoken, rather than a shouted kiai.
"""
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
import soundfile as sf
import torch
import unidic
import unidic_lite
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
keys = {'へいあんしょだん', 'へいあんにだん', 'へいあんさんだん', 'へいあんよんだん', 'へいあんごだん'}
phrases = [p for p in json.loads((ROOT / 'tools/pronunciation-phrases.json').read_text())
           if p['key'] in keys]
assert len(phrases) == 5, 'Expected exactly the five Heian title recordings'
torch.set_num_threads(4)
unidic.DICDIR = unidic_lite.DICDIR
pipeline = KPipeline(lang_code='j', repo_id='hexgrad/Kokoro-82M', device='cpu')
filters = (
    'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.025,'
    'equalizer=f=180:t=q:w=0.8:g=1.5,equalizer=f=2200:t=q:w=0.9:g=1.2,'
    'acompressor=threshold=0.15:ratio=2:attack=5:release=70:makeup=1.2,'
    'loudnorm=I=-15:TP=-1.5:LRA=4,apad=pad_dur=0.04'
)
for voice, folder in [('jf_alpha', ''), ('jm_kumo', 'male')]:
    output = ROOT / 'public/audio/ja' / folder / 'announcements'
    output.mkdir(parents=True, exist_ok=True)
    for phrase in phrases:
        chunks = [result.audio.numpy() for result in pipeline(
            phrase['text'].replace(' ', '、') + '！', voice=voice, speed=1.04)]
        samples = np.concatenate(chunks)
        if len(samples) < 1200 or np.max(np.abs(samples)) < 0.01:
            raise RuntimeError('Empty announcement: ' + phrase['text'])
        with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
            sf.write(wav.name, samples, 24000)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav.name, '-af', filters,
                            '-codec:a', 'libmp3lame', '-b:a', '96k',
                            str(output / phrase['file'])], check=True)
        print(voice, phrase['text'], flush=True)
mapping = {p['key']: p['file'] for p in phrases}
(ROOT / 'public/js/announcement-clips.js').write_text(
    '// Dedicated kata declarations. Generate with tools/prepare-kata-announcements.py.\n'
    + 'export const announcementClips = ' + json.dumps(mapping, ensure_ascii=False, indent=2) + ';\n')
