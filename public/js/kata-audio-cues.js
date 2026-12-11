import { pronunciationClips } from './pronunciation-clips.js';
import { announcementClips } from './announcement-clips.js';
import { pronunciationKey } from './pronunciation-audio.js';
import { kataCountKana } from './data/kata.js';

export function kataAudioCues(kata, voice = 'female') {
  const prefix = voice === 'male' ? 'male/' : '';
  const cues = [];
  function spoken(time, text, announcement = false) {
    const file = (announcement ? announcementClips : pronunciationClips)[pronunciationKey(text)];
    if (file)
      cues.push({
        time,
        channel: 'voice',
        file: prefix + (announcement ? 'announcements/' : '') + file,
      });
  }
  for (const cue of kata.model.opening.cues) spoken(cue.time, cue.text, cue.text === kata.kana);
  kata.model.steps.slice(1, -1).forEach((step, index) => spoken(step.tB, kataCountKana(index + 1)));
  spoken(kata.model.steps.at(-1).tB, kata.info.at(-1).kana);
  for (const frame of kata.model.frames)
    if (frame.kiai) cues.push({ time: frame.ta, channel: 'kiai', file: 'kiai-short.mp3' });
  return cues.sort((a, b) => a.time - b.time);
}
