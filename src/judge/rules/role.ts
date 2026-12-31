import { countValid, type Judging, startJudging, watch } from './judge';
import type { Look, Movement } from './movement';
import type { Pose } from './pose';

/**
 * Quién mira la serie. El juez y el coach comparten la cámara, la pantalla y la forma de
 * partir la serie en repeticiones: solo cambia lo que opinan de cada una.
 */
export type Role<S extends Judging = Judging> = {
  start: S;
  see: (state: S, look: Look, pose: Pose | null, atMs: number) => S;
  /** Lo que quedó pendiente cuando se acaba el video o tocan «Terminar». */
  end: (state: S) => S;
  /** Cómo salió cada repetición, en orden. */
  marks: (state: S) => readonly boolean[];
  /** Cuántas llevan para la meta. */
  count: (state: S) => number;
};

export const judgeOf = (movement: Movement): Role => ({
  start: startJudging(),
  see: (state, look, _pose, atMs) => watch(movement, state, look, atMs),
  end: (state) => state,
  marks: ({ calls }) => calls.map(({ fault }) => fault === null),
  count: countValid,
});
