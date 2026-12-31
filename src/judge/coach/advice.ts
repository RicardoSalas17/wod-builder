import type { Check, PointId, Review, Technique } from './technique';

/*
  Lo que el coach dice después de cada repetición. Una sola cosa a la vez: quien está a
  media serie no puede corregir tres. Y si la medida no se movió más de lo que el modelo
  falla, no se presume una mejora.
*/
export type Advice =
  /** `told`: cuántas veces seguidas se lo ha dicho, para no repetir las palabras. */
  | { kind: 'fix'; point: PointId; told: number }
  | { kind: 'closer' | 'fixed'; point: PointId }
  | { kind: 'good' }
  /** No alcanzó a medir: cuenta la repetición y se calla. */
  | { kind: 'count' };

/** Lo que tiene que cambiar cada medida para creerle, con el signo de la mejora. */
const BETTER: Partial<Record<PointId, number>> = {
  chest: -6,
  depth: 5,
  together: -5,
  even: -5,
  lockout: -10,
};

export const checkOf = (
  { checks }: Review,
  point: PointId,
): Check | undefined => checks.find((check) => check.point === point);

/** Cuánto mejoró de una medida a otra. Negativo si empeoró. */
export const gainOf = (from: Check, to: Check): number =>
  (to.value - from.value) * Math.sign(BETTER[to.point] ?? 0);

const improved = (from: Check, to: Check): boolean =>
  gainOf(from, to) >= Math.abs(BETTER[to.point] ?? Infinity);

type Focus = { point: PointId; told: number; fixed: boolean; last: Check };

const next = (
  { points }: Technique,
  focus: Focus | null,
  review: Review,
): { focus: Focus | null; advice: Advice } => {
  const wrong = points
    .map((point) => checkOf(review, point))
    .find((check) => check?.ok === false);
  const current = focus && checkOf(review, focus.point);
  const start = (last: Check): { focus: Focus; advice: Advice } => ({
    focus: { point: last.point, told: 1, fixed: false, last },
    advice: { kind: 'fix', point: last.point, told: 1 },
  });

  if (!focus) {
    if (wrong) return start(wrong);
    return {
      focus,
      advice: { kind: review.checks.length > 0 ? 'good' : 'count' },
    };
  }
  // Una falla que va antes en la lista, como la postura, no espera a la siguiente serie.
  if (wrong && points.indexOf(wrong.point) < points.indexOf(focus.point)) {
    return start(wrong);
  }
  if (!current) return { focus, advice: { kind: 'count' } };

  const { point } = focus;
  if (!current.ok) {
    const told = focus.told + 1;
    return {
      focus: { point, told, fixed: false, last: current },
      advice: improved(focus.last, current)
        ? { kind: 'closer', point }
        : { kind: 'fix', point, told },
    };
  }
  // La primera buena se celebra. Con la segunda ya le salió: se puede pasar a otra cosa.
  if (!focus.fixed) {
    return {
      focus: { ...focus, fixed: true, last: current },
      advice: { kind: 'fixed', point },
    };
  }
  return wrong ? start(wrong) : { focus: null, advice: { kind: 'good' } };
};

/** Un consejo por repetición, en el mismo orden. */
export const adviseOn = (
  technique: Technique,
  reviews: readonly Review[],
): Advice[] => {
  let focus: Focus | null = null;
  return reviews.map((review) => {
    const step = next(technique, focus, review);
    focus = step.focus;
    return step.advice;
  });
};
