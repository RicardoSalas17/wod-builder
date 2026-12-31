import { bend, type Point, type Pose, SIDES } from '../rules/pose';
import { journeyOf, median, smooth } from './journey';
import type { Check, Moment, Technique } from './technique';

/*
  Los puntos salen del Back Squat Assessment, una evaluación publicada que usan
  entrenadores: https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933. Aquí están los que se
  distinguen con una sola cámara. Talones, rodillas y espalda baja quedan fuera porque
  el modelo se equivoca más de lo que mide la falla.
*/

/** Un torso mide cerca de 50 cm: así la profundidad se cuenta en centímetros. */
const TORSO_CM = 50;

/**
 * La evaluación pide el torso paralelo a la espinilla, pero la espinilla se lee con más
 * de 10 grados de error. Este límite es más de lo que una espinilla alcanza a
 * inclinarse; el torso se lee con unos 5 grados de error.
 */
const MOST_LEAN = 47;

/**
 * Al subir, hombros y cadera deben ir al mismo paso. Si la cadera se adelanta, el torso
 * se inclina y pierde altura: se piden las dos cosas porque cada una sola da falsas
 * alarmas, por ejemplo al levantar los brazos.
 */
const DROPPED = { degrees: 9, height: 0.06 };

/** Bajar en menos que esto es dejarse caer. */
const LEAST_DESCENT_MS = 450;

const middle = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
  visibility: Math.min(a.visibility, b.visibility),
});

const joint = (
  points: readonly Point[],
  name: 'shoulder' | 'hip' | 'ankle',
): Point => middle(points[SIDES.left[name]], points[SIDES.right[name]]);

/** Una dirección en el espacio, como punto a un metro del origen. */
const direction = (from: Point, to: Point): Point => {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length, visibility: 1 };
};

const ORIGIN: Point = { x: 0, y: 0, z: 0, visibility: 1 };
/** Hacia arriba en la imagen, donde `y` crece hacia abajo. */
const UP: Point = { ...ORIGIN, y: -1 };

/** La vertical según la persona de pie: el teléfono casi siempre está ladeado. */
const uprightOf = (moments: readonly Moment[]): Point => {
  const standing = moments
    .filter(({ atStart }) => atStart)
    .map(({ pose: { world } }) =>
      direction(joint(world, 'ankle'), joint(world, 'shoulder')),
    );
  if (standing.length === 0) return UP;
  const along = (axis: 'x' | 'y' | 'z'): number =>
    median(standing.map((point) => point[axis]));
  return { x: along('x'), y: along('y'), z: along('z'), visibility: 1 };
};

const leanFrom = (up: Point, { world }: Pose): number =>
  180 -
  bend(up, ORIGIN, direction(joint(world, 'hip'), joint(world, 'shoulder')));

/** Alto del torso en la imagen: no cambia si la persona está de lado o en diagonal. */
const heightOf = ({ image }: Pose): number =>
  joint(image, 'hip').y - joint(image, 'shoulder').y;

/** Cuánto se cayó el pecho al empezar a subir, comparado con el fondo. */
const dropOf = (
  far: readonly Moment[],
  leaving: readonly Moment[],
  standing: number,
): { degrees: number; height: number } => {
  const lean = median(far.map(({ pose }) => leanFrom(UP, pose)));
  const height = median(far.map(({ pose }) => heightOf(pose)));
  const leans = smooth(leaving.map(({ pose }) => leanFrom(UP, pose)));
  const heights = smooth(leaving.map(({ pose }) => heightOf(pose)));
  return {
    degrees: Math.max(0, ...leans.map((value) => value - lean)),
    height: Math.max(0, ...heights.map((value) => height - value)) / standing,
  };
};

export const squatTechnique: Technique = {
  points: ['chest', 'depth', 'together', 'finish', 'descent'],
  review: ({ moments, finished }) => {
    const journey = journeyOf(moments);
    if (!journey) return [];
    const { far, leaving, goingMs } = journey;

    const up = uprightOf(moments);
    const lean = median(far.map(({ pose }) => leanFrom(up, pose)));
    const deepest = Math.max(...far.map(({ travel }) => travel));
    const still = moments.filter(({ atStart }) => atStart);
    const drop = dropOf(
      far,
      leaving,
      median((still.length > 0 ? still : moments).map((m) => heightOf(m.pose))),
    );

    const checks: Check[] = [
      { point: 'chest', ok: lean < MOST_LEAN, value: Math.round(lean) },
      {
        point: 'depth',
        ok: moments.some(({ atStandard }) => atStandard),
        value: Math.round(deepest * TORSO_CM),
      },
      {
        point: 'together',
        ok: drop.degrees < DROPPED.degrees || drop.height < DROPPED.height,
        value: Math.round(drop.degrees),
      },
      {
        point: 'descent',
        ok: goingMs >= LEAST_DESCENT_MS,
        value: Math.round(goingMs / 100) / 10,
      },
    ];
    if (finished !== null) {
      checks.push({ point: 'finish', ok: finished, value: 0 });
    }
    return checks;
  },
  drift: { on: 'return', of: (pose) => leanFrom(UP, pose) },
};
