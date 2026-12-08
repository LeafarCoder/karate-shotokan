"""Generate the site's Japanese MP3 clips with Kokoro-82M (offline at runtime).

Authoring dependencies: kokoro==0.9.4, misaki[ja]==0.9.4, unidic-lite, soundfile, ffmpeg.
Run with HF_HOME pointing to a writable model cache. This is not a Pages build step.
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
OUT = ROOT / 'public/audio/ja'
OUT.mkdir(parents=True, exist_ok=True)
torch.set_num_threads(4)
unidic.DICDIR = unidic_lite.DICDIR
pipeline = KPipeline(lang_code='j', repo_id='hexgrad/Kokoro-82M', device='cpu')
phrases = json.loads((ROOT / 'tools/pronunciation-phrases.json').read_text())
phrases.append({'text': 'えいっ！', 'file': 'kiai.mp3'})
for index, phrase in enumerate(phrases):
    destination = OUT / phrase['file']
    if destination.exists():
        continue
    shout = phrase['file'] == 'kiai.mp3'
    chunks = [result.audio.numpy() for result in pipeline(
        phrase['text'].replace(' ', '、'), voice='jf_alpha', speed=1.15 if shout else 0.9)]
    if not chunks:
        raise RuntimeError(f"No Japanese audio generated for {phrase['text']}")
    samples = np.concatenate(chunks)
    if len(samples) < 1200 or np.max(np.abs(samples)) < 0.01:
        raise RuntimeError(f"Empty or silent pronunciation: {phrase['text']}")
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        sf.write(wav.name, samples, 24000)
        filters = 'loudnorm=I=-16:TP=-1.5:LRA=7'
        if shout:
            filters = 'silenceremove=start_periods=1:start_threshold=-40dB,' + filters
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav.name, '-af', filters,
                        '-codec:a', 'libmp3lame', '-b:a', '64k', str(destination)], check=True)
    print(f"{index + 1}/{len(phrases)} {phrase['text']} -> {destination.name}", flush=True)
