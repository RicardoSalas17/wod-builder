/*
  Motor del reloj: funciones puras que responden "¿qué debe marcar a los X ms?".
  No cuenta ticks. Quien lo usa le pasa el tiempo real transcurrido, así que si el
  navegador frena la pestaña o el celular se duerme, al volver marca lo correcto.
*/

export const PREP_MS = 10_000;

export type ClockKind = 'forTime' | 'amrap' | 'emom' | 'tabata';

export type ClockConfig =
  | { kind: 'forTime'; capSec: number | null }
  | { kind: 'amrap'; durationSec: number }
  | {
      kind: 'emom';
      everySec: number;
      rounds: number;
      /** Un ejercicio por ronda o todos juntos. Sin valor, lo decide el texto. */
      alternate?: boolean;
    }
  | { kind: 'tabata'; workSec: number; restSec: number; rounds: number };

export type ClockPhase = 'prep' | 'work' | 'rest' | 'done';

export type ClockReading = {
  phase: ClockPhase;
  /** Segundos que se muestran en grande. */
  seconds: number;
  /** Cuánto de la banda del disco está pintado, de 0 a 1. */
  fill: number;
  /** Ronda actual; 0 si el reloj no va por rondas. */
  round: number;
  rounds: number;
};

export type Cue = { atMs: number; kind: 'tick' | 'go' | 'rest' | 'end' };

export const CLOCK_KINDS: readonly ClockKind[] = [
  'forTime',
  'amrap',
  'emom',
  'tabata',
];

export const DEFAULT_CONFIGS: {
  [K in ClockKind]: Extract<ClockConfig, { kind: K }>;
} = {
  forTime: { kind: 'forTime', capSec: null },
  amrap: { kind: 'amrap', durationSec: 12 * 60 },
  emom: { kind: 'emom', everySec: 60, rounds: 10 },
  tabata: { kind: 'tabata', workSec: 20, restSec: 10, rounds: 8 },
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Duración total en ms, o null si el reloj corre sin tope. */
export const totalMs = (config: ClockConfig): number | null => {
  switch (config.kind) {
    case 'forTime':
      return config.capSec === null ? null : config.capSec * 1000;
    case 'amrap':
      return config.durationSec * 1000;
    case 'emom':
      return config.everySec * config.rounds * 1000;
    case 'tabata':
      // Incluye el último descanso: 8 rondas de 20/10 son los 4:00 clásicos.
      return (config.workSec + config.restSec) * config.rounds * 1000;
  }
};

const roundsOf = (config: ClockConfig): number =>
  config.kind === 'emom' || config.kind === 'tabata' ? config.rounds : 0;

/** Qué marca el reloj. `elapsedMs` es negativo durante la cuenta de preparación. */
export const readClock = (
  config: ClockConfig,
  elapsedMs: number,
): ClockReading => {
  const rounds = roundsOf(config);

  if (elapsedMs < 0) {
    return {
      phase: 'prep',
      seconds: Math.ceil(-elapsedMs / 1000),
      fill: clamp(1 + elapsedMs / PREP_MS, 0, 1),
      round: 0,
      rounds,
    };
  }

  const total = totalMs(config);
  if (total !== null && elapsedMs >= total) {
    return {
      phase: 'done',
      seconds: config.kind === 'forTime' ? total / 1000 : 0,
      fill: config.kind === 'forTime' ? 1 : 0,
      round: rounds,
      rounds,
    };
  }

  // Al contar hacia abajo se redondea hacia arriba: 12:00 dura su segundo
  // completo y 0:00 aparece justo al terminar, como en un reloj de box.
  const countdown = (leftMs: number): number => Math.ceil(leftMs / 1000);

  switch (config.kind) {
    case 'forTime':
      return {
        phase: 'work',
        seconds: Math.floor(elapsedMs / 1000),
        // Sin tope no hay "cuánto falta": la banda da una vuelta por minuto.
        fill:
          total === null ? (elapsedMs % 60_000) / 60_000 : elapsedMs / total,
        round: 0,
        rounds,
      };
    case 'amrap': {
      const left = config.durationSec * 1000 - elapsedMs;
      return {
        phase: 'work',
        seconds: countdown(left),
        fill: left / (config.durationSec * 1000),
        round: 0,
        rounds,
      };
    }
    case 'emom': {
      const every = config.everySec * 1000;
      const left = every - (elapsedMs % every);
      return {
        phase: 'work',
        seconds: countdown(left),
        fill: left / every,
        round: Math.floor(elapsedMs / every) + 1,
        rounds,
      };
    }
    case 'tabata': {
      const work = config.workSec * 1000;
      const rest = config.restSec * 1000;
      const inCycle = elapsedMs % (work + rest);
      const working = inCycle < work;
      const left = working ? work - inCycle : work + rest - inCycle;
      return {
        phase: working ? 'work' : 'rest',
        seconds: countdown(left),
        fill: left / (working ? work : rest),
        round: Math.floor(elapsedMs / (work + rest)) + 1,
        rounds,
      };
    }
  }
};

/** Avisos sonoros de todo el WOD, en ms desde el arranque (la preparación va en negativo). */
export const listCues = (config: ClockConfig): Cue[] => {
  const cues: Cue[] = [];

  // 3, 2, 1 antes de un cambio. Si el tramo previo es muy corto, solo los que quepan.
  const countInto = (atMs: number, roomMs: number): void => {
    for (const second of [3, 2, 1]) {
      if (second * 1000 < roomMs) {
        cues.push({ atMs: atMs - second * 1000, kind: 'tick' });
      }
    }
  };

  countInto(0, PREP_MS);
  cues.push({ atMs: 0, kind: 'go' });

  if (config.kind === 'emom') {
    const every = config.everySec * 1000;
    for (let round = 1; round < config.rounds; round += 1) {
      countInto(round * every, every);
      cues.push({ atMs: round * every, kind: 'go' });
    }
    countInto(config.rounds * every, every);
  }

  if (config.kind === 'tabata') {
    const work = config.workSec * 1000;
    const rest = config.restSec * 1000;
    for (let round = 0; round < config.rounds; round += 1) {
      const start = round * (work + rest);
      if (round > 0) {
        countInto(start, rest);
        cues.push({ atMs: start, kind: 'go' });
      }
      cues.push({ atMs: start + work, kind: 'rest' });
    }
  }

  const total = totalMs(config);
  if (total !== null) {
    if (config.kind === 'amrap' || config.kind === 'forTime') {
      countInto(total, total);
    }
    cues.push({ atMs: total, kind: 'end' });
  }

  return cues;
};

/** 272 → "4:32"; 3725 → "1:02:05". */
export const formatClock = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const pad = (value: number): string => String(value).padStart(2, '0');

  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
};

export type ClockField =
  | 'cap'
  | 'duration'
  | 'every'
  | 'work'
  | 'rest'
  | 'rounds';

export const FIELDS: Record<ClockKind, readonly ClockField[]> = {
  forTime: ['cap'],
  amrap: ['duration'],
  emom: ['every', 'rounds'],
  tabata: ['work', 'rest', 'rounds'],
};

/** Mínimo y máximo de cada ajuste. Valen igual para los botones, los enlaces y el chat. */
export const LIMITS = {
  forTime: { cap: [60, 90 * 60] },
  amrap: { duration: [60, 90 * 60] },
  emom: { every: [15, 600], rounds: [1, 60] },
  tabata: { work: [5, 300], rest: [5, 300], rounds: [1, 50] },
} as const satisfies {
  [K in ClockKind]: Partial<Record<ClockField, readonly [number, number]>>;
};

const FIRST_CAP_SEC = 10 * 60;

/** Valor de un ajuste: segundos, número de rondas, o null para "sin tope". */
export const fieldValue = (
  config: ClockConfig,
  field: ClockField,
): number | null => {
  if (config.kind === 'forTime') return field === 'cap' ? config.capSec : null;
  if (config.kind === 'amrap')
    return field === 'duration' ? config.durationSec : null;
  if (field === 'rounds') return config.rounds;
  if (config.kind === 'emom') return field === 'every' ? config.everySec : null;
  if (field === 'work') return config.workSec;
  return field === 'rest' ? config.restSec : null;
};

/** Sube o baja un ajuste un paso, siempre dentro de límites razonables. */
export const nudge = (
  config: ClockConfig,
  field: ClockField,
  direction: 1 | -1,
): ClockConfig => {
  const step = (
    value: number,
    by: number,
    [min, max]: readonly [number, number],
  ): number => clamp(value + by * direction, min, max);

  switch (config.kind) {
    case 'forTime':
      if (field !== 'cap') return config;
      // Desde "sin tope" se entra en 10:00: subir de minuto en minuto cansa.
      if (config.capSec === null) {
        return direction === 1 ? { ...config, capSec: FIRST_CAP_SEC } : config;
      }
      return config.capSec <= 60 && direction === -1
        ? { ...config, capSec: null }
        : { ...config, capSec: step(config.capSec, 60, LIMITS.forTime.cap) };
    case 'amrap':
      return field === 'duration'
        ? {
            ...config,
            durationSec: step(config.durationSec, 60, LIMITS.amrap.duration),
          }
        : config;
    case 'emom':
      if (field === 'every')
        return {
          ...config,
          everySec: step(config.everySec, 15, LIMITS.emom.every),
        };
      return field === 'rounds'
        ? { ...config, rounds: step(config.rounds, 1, LIMITS.emom.rounds) }
        : config;
    case 'tabata':
      if (field === 'work')
        return {
          ...config,
          workSec: step(config.workSec, 5, LIMITS.tabata.work),
        };
      if (field === 'rest')
        return {
          ...config,
          restSec: step(config.restSec, 5, LIMITS.tabata.rest),
        };
      return field === 'rounds'
        ? { ...config, rounds: step(config.rounds, 1, LIMITS.tabata.rounds) }
        : config;
  }
};
