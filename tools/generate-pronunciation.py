"""Generate the site's Japanese MP3 clips with Kokoro-82M (offline at runtime).

Authoring dependencies: kokoro==0.9.4, misaki[ja]==0.9.4, unidic-lite, soundfile, ffmpeg.
Run with HF_HOME pointing to a writable model cache. This is not a Pages build step.
Use --voice jm_kumo for the masculine voice; the default jf_alpha is feminine.
Run node tools/build-pronunciation-options.mjs first after changing name options or glossary terms.
"""
import argparse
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
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--voice', choices=['jf_alpha', 'jm_kumo'], default='jf_alpha')
parser.add_argument('--refresh-counts', action='store_true', help='Regenerate just the short kata count cues')
args = parser.parse_args()
OUT = ROOT / 'public/audio/ja'
if args.voice == 'jm_kumo':
    OUT = OUT / 'male'
OUT.mkdir(parents=True, exist_ok=True)
torch.set_num_threads(4)
unidic.DICDIR = unidic_lite.DICDIR
pipeline = KPipeline(lang_code='j', repo_id='hexgrad/Kokoro-82M', device='cpu')
phrases = json.loads((ROOT / 'tools/pronunciation-phrases.json').read_text())
# The recorded kiai is prepared separately with tools/prepare-kiai.py.
for index, phrase in enumerate(phrases):
    destination = OUT / phrase['file']
    count = phrase.get('count', False)
    if args.refresh_counts and not count:
        continue
    if destination.exists() and not args.refresh_counts:
        continue
    chunks = [result.audio.numpy() for result in pipeline(
        phrase['text'].replace(' ', '、') + ('。' if count else ''),
        voice=args.voice, speed=0.95 if count else 0.9)]
    if not chunks:
        raise RuntimeError(f"No Japanese audio generated for {phrase['text']}")
    samples = np.concatenate(chunks)
    if len(samples) < 1200 or np.max(np.abs(samples)) < 0.01:
        raise RuntimeError(f"Empty or silent pronunciation: {phrase['text']}")
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        sf.write(wav.name, samples, 24000)
        filters = 'loudnorm=I=-16:TP=-1.5:LRA=7'
        if count:
            # Keep quiet consonants and the complete final syllable. Aggressive
            # silence trimming and extra tempo compression made counts sound cut.
            lead = 'silenceremove=start_periods=1:start_threshold=-65dB:start_silence=0.03'
            tail = 'silenceremove=start_periods=1:start_threshold=-65dB:start_silence=0.12'
            filters += f',{lead},areverse,{tail},areverse,apad=pad_dur=0.04'
        # Refreshes can run while the development server is serving the old clip.
        with tempfile.TemporaryDirectory(dir=OUT) as staging:
            encoded = Path(staging) / destination.name
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav.name, '-af', filters,
                            '-codec:a', 'libmp3lame', '-b:a', '64k', str(encoded)], check=True)
            encoded.replace(destination)
    print(f"{index + 1}/{len(phrases)} {phrase['text']} -> {destination.name}", flush=True)
