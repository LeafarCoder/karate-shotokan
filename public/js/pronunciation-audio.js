import { pronunciationClips } from './pronunciation-clips.js';

export const pronunciationKey = (text) => text.replace(/[\s、,。！!]/gu, '');

// Ordinary same-origin MP3 playback works without Brave's system TTS voices.
export function createPronunciationAudio({ host = window, onStatus, onSpeaking }) {
  const audio = host.Audio ? new host.Audio() : null;
  if (audio) {
    audio.preload = 'auto';
    if (host.document) {
      audio.id = 'pronunciationAudio';
      audio.hidden = true;
      host.document.body.append(audio);
    }
  }
  let active = null;
  let voice = 'female';
  const levels = { voice: 1, kiai: 1 };
  function setVolume(channel, value) {
    levels[channel] = value;
    if (active?.channel === channel) audio.volume = value;
  }
  function cancel() {
    active = null;
    if (audio) {
      audio.onloadedmetadata = audio.onplaying = audio.onended = audio.onerror = null;
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {}
    }
    onSpeaking(false);
  }
  function fitCue() {
    if (!active?.remainingTime || !Number.isFinite(audio.duration)) return;
    const available = active.remainingTime() - 0.04;
    const neededRate = (audio.duration - audio.currentTime) / available;
    if (available <= 0 || neededRate > 2) {
      cancel();
      return;
    }
    audio.playbackRate = Math.max(1, neededRate);
  }
  function playClip(file, rate = 0.85, channel = 'voice', remainingTime) {
    cancel();
    if (!audio || !file) {
      onStatus(
        'Não foi possível encontrar o áudio japonês desta técnica. Atualiza a página e tenta novamente.',
      );
      return;
    }
    const request = { channel, remainingTime };
    active = request;
    const fail = (error) => {
      if (active !== request) return;
      active = null;
      onSpeaking(false);
      onStatus(
        error?.name === 'NotAllowedError'
          ? 'O Brave bloqueou o áudio. Nas definições deste site, permite Som e volta a tocar no altifalante.'
          : 'Não foi possível carregar o áudio. Verifica a ligação e tenta novamente.',
      );
    };
    audio.onloadedmetadata = () => {
      if (active === request) fitCue();
    };
    audio.onplaying = () => {
      if (active === request) fitCue();
      if (active !== request) return;
      onStatus('');
      onSpeaking(true);
    };
    audio.onended = () => {
      if (active !== request) return;
      active = null;
      onSpeaking(false);
    };
    audio.onerror = fail;
    const folder = channel === 'voice' && voice === 'male' ? 'male/' : '';
    audio.src = new URL('../audio/ja/' + folder + file, import.meta.url).href;
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate / 0.85));
    audio.preservesPitch = true;
    audio.volume = levels[channel];
    audio.muted = false;
    // Call play synchronously in the speaker/Play click, before awaiting anything.
    try {
      audio.play()?.catch(fail);
    } catch (error) {
      fail(error);
    }
  }
  return {
    speak: (text, rate = 0.85, remainingTime) =>
      playClip(pronunciationClips[pronunciationKey(text)], rate, 'voice', remainingTime),
    fitCue,
    cancelKiai: () => {
      if (active?.channel === 'kiai') cancel();
    },
    playKiai: () => playClip('kiai-short.mp3', 0.85, 'kiai'),
    setVoice: (value) => {
      const next = value === 'male' ? 'male' : 'female';
      if (voice === next) return;
      if (active?.channel === 'voice') cancel();
      voice = next;
    },
    setVoiceVolume: (value) => setVolume('voice', value),
    setKiaiVolume: (value) => setVolume('kiai', value),
    cancel,
  };
}
