import { phon } from './pronunciation.js';

export function createPronunciationAudio({ host = window, onStatus, onSpeaking }) {
  const synth = host.speechSynthesis;
  let utterance = null;
  let active = null;
  function cancel() {
    active = null;
    utterance = null;
    synth?.cancel();
    onSpeaking(false);
  }
  function speak(text, rate = 0.85) {
    cancel();
    if (!synth || !host.SpeechSynthesisUtterance) {
      onStatus(
        'Este navegador não disponibiliza áudio de pronúncia. Experimenta no Safari, Chrome ou Edge.',
      );
      return;
    }
    const request = {};
    active = request;
    try {
      // Voices can arrive after page load. Refresh on each user-initiated play.
      const voices = synth.getVoices();
      const japanese = voices.find((voice) => /^ja(?:-|$)/i.test(voice.lang));
      const fallback =
        voices.find((voice) => /^pt(?:-|$)/i.test(voice.lang)) ||
        voices.find((voice) => voice.default) ||
        voices[0];
      const voice = japanese || fallback;
      const approximate = !japanese && Boolean(voice);
      utterance = new host.SpeechSynthesisUtterance(
        approximate ? phon(text).replace(/[·、]/g, ' ') : text.replace(/ /g, '、'),
      );
      utterance.lang = voice?.lang || 'ja-JP';
      if (voice) utterance.voice = voice;
      utterance.rate = rate;
      utterance.volume = 1;
      utterance.onstart = () => {
        if (active !== request) return;
        onSpeaking(true);
        onStatus(
          approximate
            ? 'Sem voz japonesa instalada: a ouvir uma aproximação. Instala uma voz japonesa para uma pronúncia mais fiel.'
            : '',
        );
      };
      utterance.onend = () => {
        if (active !== request) return;
        active = null;
        utterance = null;
        onSpeaking(false);
      };
      utterance.onerror = (event) => {
        if (active !== request) return;
        active = null;
        utterance = null;
        onSpeaking(false);
        if (!['canceled', 'interrupted'].includes(event.error)) {
          onStatus(
            'Não foi possível reproduzir a voz. Verifica o som do separador e as vozes de texto para fala do dispositivo.',
          );
        }
      };
      // cancel() does not reset a paused synthesis queue in every browser.
      synth.resume();
      synth.speak(utterance);
      synth.resume();
    } catch {
      active = null;
      utterance = null;
      onSpeaking(false);
      onStatus(
        'Não foi possível iniciar a pronúncia neste navegador. Verifica as vozes de texto para fala do dispositivo.',
      );
    }
  }
  return { speak, cancel };
}
