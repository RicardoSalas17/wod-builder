import { type Look, type Movement, unseen } from './movement';
import {
  canSee,
  flatBend,
  flatDistance,
  NOSE,
  type Pose,
  SIDES,
  turnOf,
} from './pose';

/*
  Press de hombro: las manos salen de los hombros y terminan arriba de la cabeza con
  los codos estirados. Se puede hacer sentado frente a la computadora, por eso no usa
  la cadera: suele quedar tapada por el escritorio.

  Las alturas se miden en anchos de hombros.
*/

/**
 * El codo se mide sobre la imagen. En el espacio, el modelo da casi lo mismo para un
 * brazo recto que para uno doblado 30 grados. Al estirarlos, gente real marca hasta 25.
 */
const LOCKED = 30;

/** Manos a la altura de los hombros, o apenas arriba si es con barra. */
const RACK = 0.55;

/** De perfil, un brazo tapa al otro. */
const MOST_TURN = 50;

const LEAST_SHOULDERS = 0.08;

/** Espacio que ocupan los brazos estirados por encima de los hombros. */
const REACH = 1.7;

const look = (pose: Pose): Look => {
  const { left, right } = SIDES;
  const at = (joint: number) => pose.image[joint];

  if (!canSee(pose, [left.shoulder, right.shoulder])) return unseen('cutOff');
  if (turnOf(pose) > MOST_TURN) return unseen('faceCamera');

  const shoulders = flatDistance(at(left.shoulder), at(right.shoulder));
  if (shoulders < LEAST_SHOULDERS * pose.width) return unseen('far');

  // Se avisa antes de empezar: si los brazos no van a caber, no hay cómo juzgarlos.
  const highest = Math.min(at(left.shoulder).y, at(right.shoulder).y);
  if (highest < REACH * shoulders) return unseen('headroom');

  const arms = [left, right];
  if (
    !canSee(
      pose,
      arms.flatMap(({ elbow, wrist }) => [elbow, wrist]),
    )
  ) {
    return unseen('cutOff');
  }

  const average = (measure: (arm: (typeof arms)[number]) => number): number =>
    arms.reduce((sum, arm) => sum + measure(arm), 0) / arms.length;
  const travel = average(
    ({ shoulder, wrist }) => (at(shoulder).y - at(wrist).y) / shoulders,
  );
  const elbows = average(({ shoulder, elbow, wrist }) =>
    flatBend(at(shoulder), at(elbow), at(wrist)),
  );
  const overhead = arms.every(({ wrist }) => at(wrist).y < at(NOSE).y);

  return {
    problem: null,
    reading: {
      travel,
      atStart: travel < RACK,
      atStandard: overhead && elbows < LOCKED,
      fits: true,
    },
  };
};

export const press: Movement = {
  id: 'press',
  look,
  begins: 0.8,
  turns: 0.3,
  countsAt: 'standard',
};
