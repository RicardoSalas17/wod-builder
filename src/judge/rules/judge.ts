import type { Look, Movement, Reading, ViewProblem } from './movement';

/*
  El juez: recibe lo que se ve en cada cuadro y decide qué repeticiones valen.
  Es una función pura, así que un entrenamiento grabado siempre da el mismo resultado
  y se puede probar sin cámara.
*/

/** `short`: no llegó al estándar. `unfinished`: no volvió a la posición inicial. */
export type Fault = 'short' | 'unfinished';

export type Call = {
  atMs: number;
  /** null cuando la repetición vale. */
  fault: Fault | null;
  /** Lo más lejos que llegó, en las unidades de cada movimiento. */
  farthest: number;
};

type Phase =
  /** Falta verlo quieto en la posición inicial. */
  | 'waiting'
  | 'ready'
  | 'going'
  | 'returning'
  /** Arrancó desde donde no debía: nada vale hasta que regrese al inicio. */
  | 'spoiled';

export type Judging = {
  phase: Phase;
  calls: readonly Call[];
  /** Solo si dura: un parpadeo del modelo no debe aparecer en pantalla. */
  problem: ViewProblem | null;
  farthest: number;
  /** De regreso, lo más cerca que ha estado del inicio. */
  nearest: number;
  /** Desde cuándo parece que cambió de sentido, sin darlo todavía por hecho. */
  turnedSince: number | null;
  reached: boolean;
  fits: boolean;
  steadySince: number | null;
  /** Última vez que se vio bien. */
  seenAt: number | null;
};

/** Lo que hay que quedarse en la posición inicial para que empiece a juzgar. */
const STEADY_MS = 300;

/** Más tiempo que esto sin verlo ya no es un parpadeo del modelo. */
const LOST_MS = 500;

/** Un cuadro con la rodilla mal puesta no es cambiar de sentido: tiene que durar esto. */
const TURN_MS = 150;

export const startJudging = (): Judging => ({
  phase: 'waiting',
  calls: [],
  problem: null,
  farthest: -Infinity,
  nearest: Infinity,
  turnedSince: null,
  reached: false,
  fits: true,
  steadySince: null,
  seenAt: null,
});

/**
 * Desde cuándo va en el otro sentido, y si ya duró lo suficiente para creerlo. Pudo
 * cambiar justo después del cuadro anterior: en un equipo lento basta con uno.
 */
const turning = (
  { turnedSince, seenAt }: Judging,
  turned: boolean,
  atMs: number,
): { turnedSince: number | null; lasted: boolean } => {
  const since = turned ? (turnedSince ?? seenAt) : null;
  return {
    turnedSince: since,
    lasted: since !== null && atMs - since >= TURN_MS,
  };
};

/** Anota una decisión sobre el intento en curso. */
const call = (state: Judging, fault: Fault | null, atMs: number): Judging => ({
  ...state,
  calls: [...state.calls, { atMs, fault, farthest: state.farthest }],
});

const wait = (state: Judging, { atStart }: Reading, atMs: number): Judging => {
  if (!atStart) return { ...state, steadySince: null };
  const steadySince = state.steadySince ?? atMs;
  const steady = atMs - steadySince >= STEADY_MS;
  return { ...state, steadySince, phase: steady ? 'ready' : 'waiting' };
};

/** De ida: hasta dónde llega y si alcanza el estándar. */
const go = (
  movement: Movement,
  state: Judging,
  reading: Reading,
  atMs: number,
): Judging => {
  const { travel, atStart, atStandard, fits } = reading;
  const farther = travel > state.farthest;
  const next: Judging = {
    ...state,
    phase: 'going',
    farthest: farther ? travel : state.farthest,
    fits: farther ? fits : state.fits,
    reached: state.reached || atStandard,
  };

  // Subir y bajar a media repetición es parte del mismo intento, o puntos que brincan:
  // no se decide hasta que casi termina de regresar. El press que ya contó no espera.
  const counted = next.reached && movement.countsAt === 'standard';
  const turned =
    travel <= next.farthest - movement.turns &&
    (counted || travel <= movement.begins);
  const { turnedSince, lasted } = turning(state, turned, atMs);

  // Quien apenas bajó puede quedar de pie sin haber regresado tanto.
  if (atStart || lasted) {
    const back: Judging = {
      ...next,
      phase: 'returning',
      nearest: travel,
      turnedSince: null,
    };
    const judged =
      next.reached || !next.fits ? back : call(back, 'short', atMs);
    return atStart ? comeBack(movement, judged, reading, atMs) : judged;
  }
  const arrived = counted && !state.reached;
  return arrived ? call(next, null, atMs) : { ...next, turnedSince };
};

const begin = (
  movement: Movement,
  state: Judging,
  reading: Reading,
  atMs: number,
): Judging =>
  go(
    movement,
    {
      ...state,
      farthest: -Infinity,
      turnedSince: null,
      reached: false,
      fits: true,
    },
    reading,
    atMs,
  );

/** De vuelta: si completa la repetición o vuelve a arrancar antes de tiempo. */
const comeBack = (
  movement: Movement,
  state: Judging,
  reading: Reading,
  atMs: number,
): Judging => {
  const pending = state.reached && movement.countsAt === 'start';

  if (reading.atStart) {
    const ready: Judging = { ...state, phase: 'ready' };
    return pending ? call(ready, null, atMs) : ready;
  }

  // Con los codos aún estirados no ha bajado: lo que brinca es la medida.
  if (state.reached && reading.atStandard && state.turnedSince === null) {
    return { ...state, nearest: Infinity };
  }

  const nearest = Math.min(state.nearest, reading.travel);
  const again = reading.travel >= nearest + movement.turns;
  const { turnedSince, lasted } = turning(state, again, atMs);
  if (!lasted) return { ...state, nearest, turnedSince };

  if (movement.countsAt === 'start') {
    const judged = pending ? call(state, 'unfinished', atMs) : state;
    return begin(movement, judged, reading, atMs);
  }
  // La que ya contó sigue contando; la que apenas empieza nace mal.
  return call({ ...state, phase: 'spoiled' }, 'unfinished', atMs);
};

const step = (
  movement: Movement,
  state: Judging,
  reading: Reading,
  atMs: number,
): Judging => {
  switch (state.phase) {
    case 'waiting':
      return wait(state, reading, atMs);
    case 'ready':
      return reading.travel < movement.begins
        ? state
        : begin(movement, state, reading, atMs);
    case 'going':
      return go(movement, state, reading, atMs);
    case 'returning':
      return comeBack(movement, state, reading, atMs);
    case 'spoiled':
      return reading.atStart ? { ...state, phase: 'ready' } : state;
  }
};

export const watch = (
  movement: Movement,
  previous: Judging,
  look: Look,
  atMs: number,
): Judging => {
  const seenAt = previous.seenAt ?? atMs;
  // Lo que pasó sin verlo no se juzga, ni a favor ni en contra. También cubre los
  // cuadros que nunca llegaron, como al cambiar de pestaña.
  const lost = atMs - seenAt >= LOST_MS;
  const known: Judging = lost
    ? { ...previous, seenAt, phase: 'waiting', steadySince: null }
    : { ...previous, seenAt };

  if (look.problem !== null) {
    const problem = lost ? look.problem : known.problem;
    return { ...known, problem, steadySince: null };
  }

  const state = step(movement, known, look.reading, atMs);
  return { ...state, problem: null, seenAt: atMs };
};

export const countValid = ({ calls }: Pick<Judging, 'calls'>): number =>
  calls.filter(({ fault }) => fault === null).length;
