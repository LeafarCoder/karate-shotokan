// Remove the study recording's pauses and fit the ready command at its original
// pitch. Web Audio playbackRate otherwise raises its pitch to fit before "ichi".
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pronunciationClips } from '../public/js/pronunciation-clips.js';

const destination = fileURLToPath(
  new URL('../public/audio/ja/' + pronunciationClips['ようい'], import.meta.url),
);
const duration = (file) =>
  Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      file,
    ]),
  );

// The shortest window is 0.8 / 1.5 - 0.04 = 0.493 seconds. Leave headroom
// for MP3 padding so the ready command plays at rate 1 at every supported speed.
if (duration(destination) <= 0.48) {
  console.log('Female yoi already fits the opening at its natural pitch');
} else {
  const staging = mkdtempSync(join(tmpdir(), 'karate-yoi-'));
  try {
    const trimmed = join(staging, 'trimmed.wav');
    const encoded = join(staging, 'yoi.mp3');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      destination,
      '-af',
      'silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.025,' +
        'areverse,silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.025,areverse',
      '-c:a',
      'pcm_f32le',
      trimmed,
    ]);
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      trimmed,
      '-af',
      'atempo=' + Math.max(1, duration(trimmed) / 0.43),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '64k',
      encoded,
    ]);
    if (duration(encoded) > 0.49) throw Error('Yoi still exceeds the opening speech window');
    renameSync(encoded, destination);
    console.log('Prepared female yoi without changing its pitch');
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
