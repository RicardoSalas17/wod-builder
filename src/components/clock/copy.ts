import type { ClockConfig } from '@/domain/clock';
import { formatClock } from '@/domain/clock';
import type { Mark } from '@/domain/workout-run';
import type es from '@/messages/es.json';

export type ClockCopy = (typeof es)['clock'];

/** Reemplaza `{clave}` en los textos que llegan ya traducidos del servidor. */
export const fill = (
  template: string,
  values: Record<string, string | number>,
): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

export const roundsText = (copy: ClockCopy, count: number): string =>
  fill(count === 1 ? copy.roundsDone.one : copy.roundsDone.other, { n: count });

/** Resultado en corto: "4:32", "14 + 6", "10/10". */
export const markResult = (mark: Mark): string => {
  switch (mark.config.kind) {
    case 'forTime':
      return formatClock(mark.timeMs / 1000);
    case 'amrap':
      return mark.reps > 0 ? `${mark.rounds} + ${mark.reps}` : `${mark.rounds}`;
    default:
      return `${mark.rounds}/${mark.config.rounds}`;
  }
};

/** Ajustes en una línea: "12:00", "10 × 1:00", "8 × 0:20/0:10". */
export const configText = (config: ClockConfig, copy: ClockCopy): string => {
  switch (config.kind) {
    case 'forTime':
      return config.capSec === null
        ? copy.noCap
        : fill(copy.capAt, { time: formatClock(config.capSec) });
    case 'amrap':
      return formatClock(config.durationSec);
    case 'emom':
      return `${config.rounds} × ${formatClock(config.everySec)}`;
    case 'tabata':
      return `${config.rounds} × ${formatClock(config.workSec)}/${formatClock(config.restSec)}`;
  }
};

/** Lo que marcará el disco al arrancar. */
export const openingValue = (config: ClockConfig): string => {
  switch (config.kind) {
    case 'forTime':
      return '0:00';
    case 'amrap':
      return formatClock(config.durationSec);
    case 'emom':
      return formatClock(config.everySec);
    case 'tabata':
      return formatClock(config.workSec);
  }
};
