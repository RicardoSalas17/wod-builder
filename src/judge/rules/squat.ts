import { type Look, type Movement, unseen } from './movement';
import {
  bend,
  canSee,
  flatDistance,
  leanOf,
  nearSide,
  type Pose,
  type Side,
  SIDES,
  turnOf,
} from './pose';

/*
  Estándar de CrossFit: la cadera baja del nivel de la rodilla y se termina de pie,
  con cadera y rodillas extendidas.

  La profundidad se mide en torsos, para que no importe la estatura ni la distancia
  a la cámara: 0 es la cadera a la altura de la rodilla y un torso son unos 50 cm.
*/

/** Beneficio de la duda: unos 2 cm, lo que el modelo falla viendo de lado. */
export const PARALLEL = -0.05;

/**
 * Menos girado que esto, la cadera queda detrás de la rodilla y una cámara alta la
 * ve más arriba de lo que está: cantaría "no rep" a sentadillas buenas.
 */
const LEAST_TURN = 30;

/** Alguien recto marca de 9 a 23 grados; quien se queda a medias pasa de 35. */
const STANDING = { knee: 32, hip: 38 };

/** Más inclinado que esto es una bisagra de cadera, no una sentadilla. */
const MOST_LEAN = 65;

/**
 * Una sentadilla dobla las dos rodillas, y parecido. En las cortas de verdad marcan de
 * 87 grados en adelante; en un swing, 53 o menos. Al correr, una se dobla 70 más que la
 * otra, y si el modelo confunde una por un instante, la otra lo delata.
 */
const KNEES = { least: 55, mostApart: 50 };

/** Parte de la imagen que debe ocupar el torso. Más lejos, los puntos bailan. */
const LEAST_TORSO = 0.08;

const kneeBend = ({ world }: Pose, side: Side): number => {
  const { hip, knee, ankle } = SIDES[side];
  return bend(world[hip], world[knee], world[ankle]);
};

const look = (pose: Pose): Look => {
  const side = nearSide(pose);
  const joints = SIDES[side];
  if (!canSee(pose, [joints.shoulder, joints.hip, joints.knee, joints.ankle])) {
    return unseen('cutOff');
  }

  const shoulder = pose.image[joints.shoulder];
  const hip = pose.image[joints.hip];
  const torso = flatDistance(shoulder, hip);
  if (torso < LEAST_TORSO * pose.height) return unseen('far');
  if (turnOf(pose) < LEAST_TURN) return unseen('turnSideways');

  const travel = (hip.y - pose.image[joints.knee].y) / torso;
  const hipBend = bend(
    pose.world[joints.shoulder],
    pose.world[joints.hip],
    pose.world[joints.knee],
  );
  const knees = [kneeBend(pose, 'left'), kneeBend(pose, 'right')];
  const squatting =
    Math.min(...knees) > KNEES.least &&
    Math.abs(knees[0] - knees[1]) < KNEES.mostApart;

  return {
    problem: null,
    reading: {
      travel,
      atStart: kneeBend(pose, side) < STANDING.knee && hipBend < STANDING.hip,
      atStandard: squatting && travel >= PARALLEL,
      fits: squatting && leanOf(shoulder, hip) < MOST_LEAN,
    },
  };
};

export const squat: Movement = {
  id: 'squat',
  look,
  // De pie se marca -0.8 y una media sentadilla llega a -0.5: también hay que cantarla.
  begins: -0.6,
  turns: 0.2,
  countsAt: 'start',
};
