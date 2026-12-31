import { flatBend, flatDistance, type Pose, SIDES } from '../rules/pose';
import { journeyOf, median, smooth } from './journey';
import type { Check, Technique } from './technique';

/** De un hombro al otro hay cerca de 36 cm. */
const SHOULDERS_CM = 36;

/**
 * Diferencia de altura entre las manos, en anchos de hombros. Gente que sube parejo
 * marca hasta 0.15, y un codo 24 grados más doblado que el otro ya marca 0.3.
 */
const MOST_UNEVEN = 0.35;

/**
 * De brazos arriba a manos en los hombros. Gente real tarda más de 0.6 segundos y una
 * caída libre, 0.3.
 */
const LEAST_DESCENT_MS = 400;

/** Se mide desde los hombros: si la cámara está ladeada, los dos se ladean igual. */
const unevenOf = ({ image }: Pose): number => {
  const { left, right } = SIDES;
  const reach = ({ shoulder, wrist }: (typeof SIDES)['left' | 'right']) =>
    image[shoulder].y - image[wrist].y;
  return (
    Math.abs(reach(left) - reach(right)) /
    flatDistance(image[left.shoulder], image[right.shoulder])
  );
};

const elbowsOf = ({ image }: Pose): number =>
  [SIDES.left, SIDES.right].reduce(
    (sum, { shoulder, elbow, wrist }) =>
      sum + flatBend(image[shoulder], image[elbow], image[wrist]) / 2,
    0,
  );

export const pressTechnique: Technique = {
  points: ['even', 'lockout', 'rack', 'lowering'],
  review: ({ moments, finished }) => {
    const journey = journeyOf(moments);
    if (!journey) return [];
    const { far, going } = journey;
    const uneven = Math.max(...smooth(going.map(({ pose }) => unevenOf(pose))));

    const checks: Check[] = [
      {
        point: 'even',
        ok: uneven < MOST_UNEVEN,
        value: Math.round(uneven * SHOULDERS_CM),
      },
      {
        point: 'lockout',
        ok: moments.some(({ atStandard }) => atStandard),
        value: Math.round(median(far.map(({ pose }) => elbowsOf(pose)))),
      },
    ];
    if (finished !== null) {
      checks.push({ point: 'rack', ok: finished, value: 0 });
    }
    if (finished) {
      const loweringMs =
        moments[moments.length - 1].atMs - far[far.length - 1].atMs;
      checks.push({
        point: 'lowering',
        ok: loweringMs >= LEAST_DESCENT_MS,
        value: Math.round(loweringMs / 100) / 10,
      });
    }
    return checks;
  },
  drift: { on: 'way', of: unevenOf },
};
