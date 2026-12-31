import { type Judging, startJudging, watch } from '../rules/judge';
import type { Look, Movement, MovementId } from '../rules/movement';
import type { Pose } from '../rules/pose';
import type { Role } from '../rules/role';
import { pressTechnique } from './press';
import { squatTechnique } from './squat';
import type { Moment, Review, Technique } from './technique';

/*
  El coach mira junto al juez: el juez parte la serie en repeticiones y el coach revisa
  cada una completa, de ida y de vuelta. También es una función pura.
*/

export const TECHNIQUES: Record<MovementId, Technique> = {
  squat: squatTechnique,
  press: pressTechnique,
};

export type Coaching = Judging & {
  /** Los cuadros de la repetición en curso, o los últimos antes de empezar. */
  moments: readonly Moment[];
  /** El juez ya dijo que esto es un intento. Lo demás, como un swing, no se revisa. */
  counted: boolean;
  reviews: readonly Review[];
};

/** Lo que se guarda de la espera: de ahí sale cómo se para la persona. */
const BEFORE_MS = 1500;

/** Quien se queda abajo no debe llenar la memoria. */
const MOST_MOMENTS = 900;

export const startCoaching = (): Coaching => ({
  ...startJudging(),
  moments: [],
  counted: false,
  reviews: [],
});

const close = (
  movement: Movement,
  state: Coaching,
  finished: boolean | null,
  atMs: number,
): Coaching => {
  const { moments, counted, reviews } = state;
  if (!counted) return state;
  const checks = TECHNIQUES[movement.id].review({ moments, finished });
  return {
    ...state,
    counted: false,
    reviews: [...reviews, { atMs, checks }],
  };
};

/** La siguiente empezó sin terminar esta: arranca en lo más cerca que estuvo del inicio. */
const restOf = (moments: readonly Moment[]): readonly Moment[] => {
  const travels = moments.map(({ travel }) => travel);
  const peak = travels.indexOf(Math.max(...travels));
  const lowest = Math.min(...travels.slice(peak));
  return moments.slice(travels.lastIndexOf(lowest));
};

const inRep = ({ phase }: Coaching): boolean =>
  phase === 'going' || phase === 'returning' || phase === 'spoiled';

export const observe = (
  movement: Movement,
  previous: Coaching,
  look: Look,
  pose: Pose | null,
  atMs: number,
): Coaching => {
  const state: Coaching = {
    ...previous,
    ...watch(movement, previous, look, atMs),
  };

  if (look.problem !== null || !pose) {
    // Lo perdió de vista: lo que ya estaba decidido se revisa con lo que se vio.
    return state.phase === 'waiting' && inRep(previous)
      ? { ...close(movement, state, null, atMs), moments: [] }
      : state;
  }

  const { travel, atStart, atStandard } = look.reading;
  const moment: Moment = { atMs, travel, atStart, atStandard, pose };
  const moments = [...previous.moments, moment].slice(-MOST_MOMENTS);
  const decided = state.calls !== previous.calls;

  if (!inRep(state)) {
    const recent = moments.filter((past) => atMs - past.atMs <= BEFORE_MS);
    if (!inRep(previous)) return { ...state, moments: recent };
    // Si estuvo sin verse, la repetición no se sabe cómo acabó.
    const finished = state.phase === 'ready' ? true : null;
    const counted = previous.counted || decided;
    return {
      ...close(movement, { ...state, moments, counted }, finished, atMs),
      moments: [moment],
    };
  }

  const restarted =
    previous.phase === 'returning' && state.phase !== 'returning';
  if (!restarted) {
    return { ...state, moments, counted: previous.counted || decided };
  }
  // En el press, la falta por no volver es de la que empieza; en la sentadilla, de esta.
  const ofNext = decided && movement.countsAt === 'standard';
  const counted = previous.counted || (decided && !ofNext);
  return {
    ...close(movement, { ...state, moments, counted }, false, atMs),
    moments: restOf(moments),
    counted: ofNext,
  };
};

/** Al terminar la serie, una repetición decidida que no alcanzó a cerrar también cuenta. */
export const wrapUp = (movement: Movement, state: Coaching): Coaching =>
  close(movement, state, null, state.seenAt ?? 0);

export const isGood = ({ checks }: Review): boolean =>
  checks.every(({ ok }) => ok);

export const coachOf = (movement: Movement): Role<Coaching> => ({
  start: startCoaching(),
  see: (state, look, pose, atMs) => observe(movement, state, look, pose, atMs),
  end: (state) => wrapUp(movement, state),
  marks: ({ reviews }) => reviews.map(isGood),
  // Aquí nadie descuenta: una repetición por corregir también es trabajo hecho.
  count: ({ reviews }) => reviews.length,
});
