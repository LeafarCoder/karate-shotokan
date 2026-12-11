"""Prepare the recorded CC0 kiai; authoring only (Python + ffmpeg).

Source: "Kung Fu Yell.aif" by oldedgar, https://freesound.org/s/97977/
License: https://creativecommons.org/publicdomain/zero/1.0/
Usage: python tools/prepare-kiai.py /path/to/97977_1490788-hq.mp3
Download: https://cdn.freesound.org/previews/97/97977_1490788-hq.mp3

"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
# Use the first single shout. Remove the lead-in and later repeated calls,
# Lower the call by four semitones, then compensate its duration independently.
# Two tempo filters retain the short burst while keeping the deeper pitch.
subprocess.run([
    'ffmpeg', '-v', 'error', '-y', '-i', sys.argv[1],
    '-af', 'atrim=start=0.245:end=1.18,asetpts=PTS-STARTPTS,'
           'highpass=f=70,aresample=44100,asetrate=44100*0.793700526,aresample=44100,'
           'atempo=1.6,atempo=1.25992105,loudnorm=I=-14:TP=-1.5:LRA=7,'
           'afade=t=in:d=0.005,afade=t=out:st=0.524:d=0.06',
    '-ar', '44100', '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '96k',
    str(ROOT / 'public/audio/ja/kiai-short.mp3'),
], check=True)
