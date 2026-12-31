import { checkOf, gainOf } from './advice';
import type { Check, PointId, Review, Technique } from './technique';

/** Cómo salió un punto en toda la serie. */
export type PointReport = {
  point: PointId;
  good: number;
  /** En cuántas repeticiones se alcanzó a medir. */
  seen: number;
  /** Por repetición: si salió bien, o null si no se midió. */
  marks: readonly (boolean | null)[];
};

export type Report = {
  reps: number;
  points: readonly PointReport[];
  /** Lo que más conviene corregir, o null si no hubo nada. */
  main: {
    point: PointId;
    /** La que más se equivocó, y la que salió mejor para comparar. Desde 0. */
    worst: number;
    best: number | null;
  } | null;
};

const pick = (
  measured: readonly (readonly [number, Check])[],
  better: (one: Check, other: Check) => boolean,
): number | null =>
  measured.reduce<readonly [number, Check] | null>(
    (best, one) => (best === null || better(one[1], best[1]) ? one : best),
    null,
  )?.[0] ?? null;

export const reportOn = (
  { points }: Technique,
  reviews: readonly Review[],
): Report => {
  const reports = points
    .map((point): PointReport => {
      const marks = reviews.map((review) => checkOf(review, point)?.ok ?? null);
      return {
        point,
        marks,
        good: marks.filter((mark) => mark === true).length,
        seen: marks.filter((mark) => mark !== null).length,
      };
    })
    .filter(({ seen }) => seen > 0);

  const missed = ({ good, seen }: PointReport): number => (seen - good) / seen;
  // Con un empate gana el que va antes: la postura primero.
  const main = reports.reduce<PointReport | null>(
    (most, one) => (missed(one) > (most ? missed(most) : 0) ? one : most),
    null,
  );
  if (!main) return { reps: reviews.length, points: reports, main };

  const measured = reviews.flatMap((review, index) => {
    const check = checkOf(review, main.point);
    return check ? [[index, check] as const] : [];
  });
  const worst = pick(
    measured.filter(([, { ok }]) => !ok),
    (one, other) => gainOf(other, one) < 0,
  );
  const best = pick(
    measured.filter(([, { ok }]) => ok),
    (one, other) => gainOf(other, one) > 0,
  );
  return {
    reps: reviews.length,
    points: reports,
    main: worst === null ? null : { point: main.point, worst, best },
  };
};
