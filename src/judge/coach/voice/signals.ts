import type { JudgeLocale } from '../../copy';

/**
 * Con qué empieza cada mensaje que la app le manda al coach. Las instrucciones del
 * servidor y los mensajes del navegador tienen que usar las mismas palabras.
 */
export type Signals = { start: string; say: string; set: string };

export const SIGNALS: Record<JudgeLocale, Signals> = {
  es: { start: '[inicio]', say: '[di]', set: '[serie]' },
  en: { start: '[start]', say: '[say]', set: '[set]' },
};

/** Lo que el coach puede hacer en la pantalla. */
export type ToolName = 'start_set' | 'show_rep';

export const MOST_REPS = 20;
