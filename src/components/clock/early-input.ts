import { CLOCK_KINDS, type ClockKind } from '@/domain/clock';

export type EarlyInput = { name: string; text: string; kind: ClockKind | null };

const valueOf = (selector: string): string =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)
    ?.value ?? '';

/**
 * Con internet lento la página se ve antes de que cargue el JavaScript. Lo que
 * alguien escribe o elige en ese rato queda en el campo, pero React no lo sabe:
 * sin esto el reloj arrancaría vacío aunque el WOD esté a la vista.
 */
export const readEarlyInput = (defaultKind: ClockKind): EarlyInput => {
  const chosen = valueOf('input[name="clock-kind"]:checked');
  const kind = CLOCK_KINDS.find((option) => option === chosen) ?? null;
  return {
    name: valueOf('.pad-name'),
    text: valueOf('.pad-text'),
    kind: kind === defaultKind ? null : kind,
  };
};
