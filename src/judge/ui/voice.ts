import type { JudgeLocale } from '../copy';

export type Voice = {
  /** El teléfono solo deja hablar si la primera vez fue dentro de un toque. */
  unlock: () => void;
  /** Calla lo que estaba diciendo, a menos que se le pida esperar a que termine. */
  say: (text: string, options?: { wait: boolean }) => void;
  setEnabled: (enabled: boolean) => void;
};

/** En macOS la primera voz de la lista puede ser una de broma. */
const PREFERRED = ['Paulina', 'Mónica', 'Samantha', 'Sabina', 'Zira'];

// Las voces que no son locales mandan el texto a un servidor, y aquí nada sale. Si no
// hay una local en el idioma, se queda solo con los tonos.
const pickVoice = (
  voices: readonly SpeechSynthesisVoice[],
  locale: JudgeLocale,
): SpeechSynthesisVoice | undefined => {
  const local = voices.filter(
    ({ localService, lang }) =>
      localService && lang.toLowerCase().startsWith(locale),
  );
  return (
    local.find(({ name }) => PREFERRED.some((good) => name.includes(good))) ??
    local.find((voice) => voice.default) ??
    local[0]
  );
};

export const createVoice = (locale: JudgeLocale): Voice => {
  let enabled = true;
  const synth = (): SpeechSynthesis | undefined => window.speechSynthesis;

  return {
    unlock: () => {
      // De paso pide la lista de voces, que Chrome entrega un momento después.
      synth()?.getVoices();
      synth()?.speak(new SpeechSynthesisUtterance(''));
    },
    say: (text, { wait } = { wait: false }) => {
      const speech = synth();
      const voice = speech && pickVoice(speech.getVoices(), locale);
      if (!enabled || !voice) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 1.15;
      // Vale lo último que pasó: un aviso atrasado confunde a media serie.
      if (!wait && (speech.speaking || speech.pending)) speech.cancel();
      speech.speak(utterance);
    },
    setEnabled: (next) => {
      enabled = next;
      if (!next) synth()?.cancel();
    },
  };
};
