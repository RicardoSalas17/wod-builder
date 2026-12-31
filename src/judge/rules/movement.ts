import type { Pose } from './pose';

/** Por qué el juez no puede opinar. Prefiere decirlo a adivinar. */
export type ViewProblem =
  | 'nobody'
  | 'cutOff'
  | 'far'
  | 'turnSideways'
  | 'faceCamera'
  | 'headroom';

export type Reading = {
  /** Avance hacia el estándar. Crece de ida y baja de vuelta. */
  travel: number;
  /** Está en la posición inicial, completa. */
  atStart: boolean;
  /** Cumple el estándar. */
  atStandard: boolean;
  /** Falso si el cuerpo hace otra cosa, como un swing: eso se ignora, no se canta. */
  fits: boolean;
};

export type Look =
  | { problem: ViewProblem; reading: null }
  | { problem: null; reading: Reading };

export type MovementId = 'squat' | 'press';

export type Movement = {
  id: MovementId;
  look: (pose: Pose) => Look;
  /** Avance a partir del cual ya es un intento. */
  begins: number;
  /** Cuánto hay que regresarse para dar por terminada la ida. */
  turns: number;
  /** La sentadilla vale al volver a quedar de pie; el press, al estirar los brazos. */
  countsAt: 'start' | 'standard';
};

export const unseen = (problem: ViewProblem): Look => ({
  problem,
  reading: null,
});
