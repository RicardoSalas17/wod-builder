import { type ClockConfig, type ClockKind, PREP_MS, totalMs } from './clock';

/*
  Un WOD en curso se guarda como marcas de tiempo, no como un contador.
  Por eso sobrevive a recargar la página o a que el celular se bloquee.
*/
export type WorkoutRun = {
  config: ClockConfig;
  name: string;
  text: string;
  startedAt: number;
  /** Lo acumulado hasta la última pausa; empieza en negativo por la preparación. */
  accMs: number;
  resumedAt: number | null;
  /** Momento (ms de WOD) en que se marcó cada ronda. */
  rounds: number[];
  markId: string | null;
};

export type Mark = {
  id: string;
  name: string;
  text: string;
  config: ClockConfig;
  finishedAt: number;
  timeMs: number;
  /** Llegó al tope sin terminar (solo For Time). */
  capped: boolean;
  rounds: number;
  reps: number;
  splits: number[];
};

const STALE_AFTER_MS = 30 * 60_000;
const LONGEST_OPEN_WOD_MS = 3 * 3_600_000;

export const createRun = (
  { config, name, text }: { config: ClockConfig; name: string; text: string },
  now: number,
): WorkoutRun => ({
  config,
  name,
  text,
  startedAt: now,
  accMs: -PREP_MS,
  resumedAt: now,
  rounds: [],
  markId: null,
});

export const elapsedOf = (run: WorkoutRun, now: number): number =>
  run.accMs + (run.resumedAt === null ? 0 : now - run.resumedAt);

export const pauseRun = (run: WorkoutRun, now: number): WorkoutRun => ({
  ...run,
  accMs: elapsedOf(run, now),
  resumedAt: null,
});

export const resumeRun = (run: WorkoutRun, now: number): WorkoutRun =>
  run.resumedAt === null ? { ...run, resumedAt: now } : run;

/** Un WOD olvidado (se cerró la pestaña ayer) no debe reaparecer como terminado. */
export const isStale = (run: WorkoutRun, now: number): boolean => {
  const total = totalMs(run.config) ?? LONGEST_OPEN_WOD_MS;
  return now - run.startedAt > total + PREP_MS + STALE_AFTER_MS;
};

export const toMark = (run: WorkoutRun, now: number, id: string): Mark => {
  const total = totalMs(run.config);
  const elapsed = Math.max(0, elapsedOf(run, now));
  const timeMs = total === null ? elapsed : Math.min(elapsed, total);
  const byClock = run.config.kind === 'emom' || run.config.kind === 'tabata';

  return {
    id,
    name: run.name,
    text: run.text,
    config: run.config,
    finishedAt: now,
    timeMs,
    capped: run.config.kind === 'forTime' && total !== null && elapsed >= total,
    rounds:
      byClock && 'rounds' in run.config ? run.config.rounds : run.rounds.length,
    reps: 0,
    splits: run.rounds.map((at, index) => at - (run.rounds[index - 1] ?? 0)),
  };
};

const COMPARABLE: readonly ClockKind[] = ['forTime', 'amrap'];

const keyOf = (name: string): string => name.trim().toLowerCase();

/** ¿`a` es mejor marca que `b`? Terminar siempre le gana a llegar al tope. */
export const isBetter = (a: Mark, b: Mark): boolean => {
  if (a.config.kind === 'amrap') {
    return a.rounds !== b.rounds ? a.rounds > b.rounds : a.reps > b.reps;
  }
  if (a.capped !== b.capped) return !a.capped;
  return Math.floor(a.timeMs / 1000) < Math.floor(b.timeMs / 1000);
};

/** Mejor marca anterior del mismo WOD, buscándolo por nombre y tipo de reloj. */
export const previousBest = (
  mark: Mark,
  marks: readonly Mark[],
): Mark | null => {
  const key = keyOf(mark.name);
  if (!key || !COMPARABLE.includes(mark.config.kind)) return null;

  return marks
    .filter(
      (other) =>
        other.id !== mark.id &&
        other.finishedAt < mark.finishedAt &&
        other.config.kind === mark.config.kind &&
        keyOf(other.name) === key,
    )
    .reduce<Mark | null>(
      (best, other) => (best === null || isBetter(other, best) ? other : best),
      null,
    );
};
