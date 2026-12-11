import { pronunciationClips } from './pronunciation-clips.js';
import { announcementClips } from './announcement-clips.js';

export const pronunciationKey = (text) => text.replace(/[\s、,。！!]/gu, '');

// Ordinary same-origin MP3 playback works without Brave's system TTS voices.
export function createPronunciationAudio({
  host = window,
  onStatus,
  onSpeaking,
  onAutoplayBlocked = () => {},
  onPlaybackStarted = () => {},
}) {
  const defaultAudio = host.Audio ? new host.Audio() : null;
  const channels = {
    voice: { audio: defaultAudio, active: null },
    kiai: { audio: host.Audio ? new host.Audio() : null, active: null },
  };
  let kiaiPlaying = false;
  const prepared = new Map();
  for (const [channel, { audio }] of Object.entries(channels)) {
    if (!audio) continue;
    audio.preload = 'auto';
    if (host.document) {
      audio.id = channel === 'voice' ? 'pronunciationAudio' : 'kiaiAudio';
      audio.hidden = true;
      host.document.body.append(audio);
    }
  }
  let voice = 'female';
  const clipUrl = (file, channel = 'voice', announcement = false) =>
    new URL(
      '../audio/ja/' +
        (channel === 'voice' && voice === 'male' ? 'male/' : '') +
        (announcement ? 'announcements/' : '') +
        file,
      import.meta.url,
    ).href;
  function preload(texts, announcement = false) {
    if (!host.Audio) return;
    for (const text of texts) {
      const file = (announcement ? announcementClips : pronunciationClips)[pronunciationKey(text)];
      if (!file) continue;
      const url = clipUrl(file, 'voice', announcement);
      if (prepared.has(url)) continue;
      const clip = new host.Audio();
      clip.preload = 'auto';
      clip.src = url;
      clip.load?.();
      prepared.set(url, clip);
    }
  }
  const levels = { voice: 1, kiai: 1 };
  function updateVolumes() {
    for (const [channel, { audio }] of Object.entries(channels)) {
      if (audio)
        audio.volume =
          levels[channel] * (channel === 'voice' && kiaiPlaying && levels.kiai > 0 ? 0.3 : 1);
    }
  }
  function setVolume(channel, value) {
    levels[channel] = value;
    updateVolumes();
  }
  function cancelChannel(channel) {
    const player = channels[channel];
    player.active = null;
    if (player.audio) {
      player.audio.onloadedmetadata =
        player.audio.onplaying =
        player.audio.onended =
        player.audio.onerror =
          null;
      player.audio.pause();
      try {
        player.audio.currentTime = 0;
      } catch {}
    }
    if (channel === 'voice') onSpeaking(false);
    else {
      kiaiPlaying = false;
      updateVolumes();
    }
  }
  function cancel() {
    cancelChannel('voice');
    cancelChannel('kiai');
  }
  function fitCue() {
    const { audio, active } = channels.voice;
    if (!active?.remainingTime || !Number.isFinite(audio.duration)) return;
    const available = active.remainingTime() - 0.04;
    const neededRate = (audio.duration - audio.currentTime) / available;
    if (available <= 0 || neededRate > 2) {
      cancelChannel('voice');
      return;
    }
    audio.playbackRate = Math.max(1, neededRate);
  }
  function playClip(file, rate = 0.85, channel = 'voice', remainingTime, announcement = false) {
    cancelChannel(channel);
    const player = channels[channel];
    if (!player.audio || !file) {
      onStatus(
        'Não foi possível encontrar o áudio japonês desta técnica. Atualiza a página e tenta novamente.',
      );
      return;
    }
    const url = clipUrl(file, channel, announcement);
    const nextAudio = channel === 'voice' ? prepared.get(url) || defaultAudio : player.audio;
    if (nextAudio !== player.audio) {
      player.audio.remove?.();
      player.audio = nextAudio;
      if (host.document) {
        nextAudio.id = 'pronunciationAudio';
        nextAudio.hidden = true;
        host.document.body.append(nextAudio);
      }
    }
    const audio = player.audio;
    try {
      audio.currentTime = 0;
    } catch {}
    const request = { channel, remainingTime };
    player.active = request;
    onStatus('');
    const fail = (error) => {
      if (player.active !== request) return;
      cancelChannel(channel);
      if (error?.name === 'NotAllowedError') onAutoplayBlocked();
      onStatus(
        error?.name === 'NotAllowedError'
          ? 'Toca em «Ativar som» para ouvir o treino.'
          : 'Não foi possível carregar o áudio. Verifica a ligação e tenta novamente.',
      );
    };
    audio.onloadedmetadata = () => {
      if (player.active === request && channel === 'voice') fitCue();
    };
    audio.onplaying = () => {
      if (player.active === request && channel === 'voice') fitCue();
      if (player.active !== request) return;
      onStatus('');
      onPlaybackStarted();
      if (channel === 'voice') onSpeaking(true);
      else {
        kiaiPlaying = true;
        updateVolumes();
      }
    };
    audio.onended = () => {
      if (player.active !== request) return;
      cancelChannel(channel);
    };
    audio.onerror = fail;
    if (audio.src !== url) audio.src = url;
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate / 0.85));
    audio.preservesPitch = true;
    updateVolumes();
    audio.muted = false;
    // Call play synchronously in the speaker/Play click, before awaiting anything.
    try {
      audio.play()?.catch(fail);
    } catch (error) {
      fail(error);
    }
  }
  return {
    preload,
    speak: (text, rate = 0.85, remainingTime) =>
      playClip(pronunciationClips[pronunciationKey(text)], rate, 'voice', remainingTime),
    announce: (text) =>
      playClip(announcementClips[pronunciationKey(text)], 0.85, 'voice', undefined, true),
    fitCue,
    cancelVoice: () => cancelChannel('voice'),
    cancelKiai: () => cancelChannel('kiai'),
    playKiai: () => playClip('kiai-short.mp3', 0.85, 'kiai'),
    setVoice: (value) => {
      const next = value === 'male' ? 'male' : 'female';
      if (voice === next) return;
      cancelChannel('voice');
      voice = next;
    },
    setVoiceVolume: (value) => setVolume('voice', value),
    setKiaiVolume: (value) => setVolume('kiai', value),
    cancel,
  };
}
