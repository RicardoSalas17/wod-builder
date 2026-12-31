import type { Pose } from '../rules/pose';

/** Lo que el coach revisa. Cada movimiento usa los que se alcanzan a ver en él. */
export type PointId =
  | 'chest'
  | 'depth'
  | 'together'
  | 'finish'
  | 'descent'
  | 'even'
  | 'lockout'
  | 'rack'
  | 'lowering';

/** Un cuadro en que se vio bien a la persona. */
export type Moment = {
  atMs: number;
  /** Avance hacia el estándar, como lo mide el juez. */
  travel: number;
  atStart: boolean;
  atStandard: boolean;
  pose: Pose;
};

export type Rep = {
  /** Desde un instante antes de empezar hasta que terminó. */
  moments: readonly Moment[];
  /** Falso si empezó la siguiente sin completar esta; null si no se alcanzó a ver. */
  finished: boolean | null;
};

export type Check = {
  point: PointId;
  ok: boolean;
  /** Lo que midió, en la unidad en que se le cuenta a la persona. */
  value: number;
};

/** Lo que se encontró en una repetición. */
export type Review = { atMs: number; checks: readonly Check[] };

export type Technique = {
  /** En orden: primero la postura, luego el recorrido y al final el ritmo. */
  points: readonly PointId[];
  /** Un punto que no se alcanzó a medir no aparece: callar es mejor que inventar. */
  review: (rep: Rep) => Check[];
  /**
   * Lo que puede salir mal a medio camino, y en qué parte. Con esto se escoge la foto,
   * porque ahí la persona no está en su punto más lejano.
   */
  drift: { on: 'way' | 'return'; of: (pose: Pose) => number };
};
