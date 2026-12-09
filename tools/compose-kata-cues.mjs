// Build missing counted cues from the existing recordings, in both voices.
// This keeps changed choreography labels usable offline without new TTS.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { kataCountKana } from '../public/js/data/kata.js';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';
import { pronunciationKey } from '../public/js/pronunciation-audio.js';
for (const kata of KATA_CATALOG)
  for (const info of kata.info) {
    if (!info.n) continue;
    const number = kataCountKana(info.n);
    const files = [number, info.kana, number + '、' + info.kana].map(
      (t) => pronunciationClips[pronunciationKey(t)],
    );
    if (files.some((f) => !f)) throw new Error('Missing component recording: ' + info.kana);
    for (const voice of ['', 'male/']) {
      const [count, phrase, output] = files.map((f) =>
        fileURLToPath(new URL('../public/audio/ja/' + voice + f, import.meta.url)),
      );
      if (existsSync(output)) continue;
      const r = spawnSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-i',
          count,
          '-i',
          phrase,
          '-filter_complex',
          '[0:a][1:a]concat=n=2:v=0:a=1[a]',
          '-map',
          '[a]',
          '-codec:a',
          'libmp3lame',
          '-b:a',
          '64k',
          output,
        ],
        { stdio: 'inherit' },
      );
      if (r.status) throw new Error('Could not compose ' + output);
      console.log('Composed', voice || 'female/', number, info.kana);
    }
  }
