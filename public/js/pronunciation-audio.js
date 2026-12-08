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
  function cancel() {
    active = null;
    if (audio) {
      audio.onplaying = audio.onended = audio.onerror = null;
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {}
    }
    onSpeaking(false);
  }
  function playClip(file, rate = 0.85) {
    cancel();
    if (!audio || !file) {
      onStatus(
        'Não foi possível encontrar o áudio japonês desta técnica. Atualiza a página e tenta novamente.',
      );
      return;
    }
    const request = {};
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
    audio.onplaying = () => {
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
    audio.src = new URL('../audio/ja/' + file, import.meta.url).href;
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate / 0.85));
    audio.preservesPitch = true;
    audio.volume = 1;
    audio.muted = false;
    // Call play synchronously in the speaker/Play click, before awaiting anything.
    try {
      audio.play()?.catch(fail);
    } catch (error) {
      fail(error);
    }
  }
  return {
    speak: (text, rate = 0.85) => playClip(pronunciationClips[pronunciationKey(text)], rate),
    playKiai: () => playClip('kiai-shout.mp3'),
    cancel,
  };
}
