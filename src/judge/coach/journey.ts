import type { Moment } from './technique';

/*
  Una repetición partida en ida, extremo y vuelta. Todo se mide contra su propio
  recorrido, así una sentadilla corta y una profunda se revisan igual.
*/
export type Journey = {
  /** Los cuadros del extremo: el fondo de la sentadilla o los brazos arriba. */
  far: readonly Moment[];
  going: readonly Moment[];
  /** De regreso, hasta poco después de la mitad. */
  leaving: readonly Moment[];
  goingMs: number;
};

/** Partes del recorrido. Las puntas no cuentan: ahí la persona casi no se mueve. */
const LEFT = 0.1;
const ARRIVED = 0.95;
const HALF = 0.4;

/** Con menos cuadros que esto en la ida, no hay con qué medir. */
const LEAST_MOMENTS = 3;

export const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/** Quita los brincos de un solo cuadro. */
export const smooth = (values: readonly number[]): number[] =>
  values.map((_, index) =>
    median(values.slice(Math.max(0, index - 1), index + 2)),
  );

/** A qué hora pasó por esa altura. A 5 cuadros por segundo, redondear sería mentir. */
const crossing = (from: Moment, to: Moment, travel: number): number => {
  const length = to.travel - from.travel;
  const share = length === 0 ? 1 : (travel - from.travel) / length;
  return from.atMs + (to.atMs - from.atMs) * Math.min(1, Math.max(0, share));
};

export const journeyOf = (moments: readonly Moment[]): Journey | null => {
  if (moments.length === 0) return null;
  const travels = moments.map(({ travel }) => travel);
  const peak = travels.indexOf(Math.max(...travels));
  const start = Math.min(...travels.slice(0, peak + 1));
  const range = travels[peak] - start;
  const level = (share: number): number => start + range * share;

  const left = travels.slice(0, peak).findLastIndex((t) => t < level(LEFT));
  const first = travels.findIndex((t, i) => i > left && t >= level(ARRIVED));
  const last = travels.findLastIndex((t) => t >= level(ARRIVED));
  if (left < 0 || first - left < LEAST_MOMENTS) return null;

  const leftMs = crossing(moments[left], moments[left + 1], level(LEFT));
  const arrivedMs = crossing(
    moments[first - 1],
    moments[first],
    level(ARRIVED),
  );

  return {
    far: moments.slice(first, last + 1),
    going: moments.slice(left, first),
    leaving: moments
      .slice(last + 1)
      .filter(({ travel }) => travel > level(HALF)),
    goingMs: arrivedMs - leftMs,
  };
};
