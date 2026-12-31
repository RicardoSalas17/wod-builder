import { beforeAll, describe, expect, it } from 'vitest';

import { RECORDINGS } from '../recordings';
import { poseOf, type Recording, timeOf } from '../recordings/recording';
import { type MovementId, unseen } from '../rules/movement';
import { MOVEMENTS } from '../rules/movements';
import { type Point, type Pose, SIDES } from '../rules/pose';
import { type Coaching, observe, startCoaching, wrapUp } from './coach';
import type { PointId, Review } from './technique';

type Frame = { atMs: number; pose: Pose | null };

const framesOf = (recording: Recording, every = 1, shift = 0): Frame[] =>
  recording.frames
    .filter((_, index) => index % every === shift)
    .map((frame) => ({ atMs: timeOf(frame), pose: poseOf(recording, frame) }));

const coach = (id: MovementId, frames: readonly Frame[]): Coaching => {
  const movement = MOVEMENTS[id];
  return wrapUp(
    movement,
    frames.reduce((state, { atMs, pose }) => {
      const look = pose ? movement.look(pose) : unseen('nobody');
      return observe(movement, state, look, pose, atMs);
    }, startCoaching()),
  );
};

/** Lo que estuvo mal en cada repetición. */
const faults = ({ reviews }: { reviews: readonly Review[] }): PointId[][] =>
  reviews.map(({ checks }) =>
    checks.filter(({ ok }) => !ok).map(({ point }) => point),
  );

describe('gente real', () => {
  it.each([
    ['squats', RECORDINGS.squats, []],
    ['halfSquats', RECORDINGS.halfSquats, ['depth']],
    ['seatedPress', RECORDINGS.seatedPress, []],
    ['machinePress', RECORDINGS.machinePress, []],
  ] as const)('%s: solo corrige lo que está mal', async (_, load, wrong) => {
    const recording = await load();
    const expected = recording.expected.map(() => [...wrong]);
    expect(faults(coach(recording.movement, framesOf(recording)))).toEqual(
      expected,
    );
    // En un equipo lento, a 5 cuadros por segundo, dice lo mismo.
    for (const shift of [0, 1, 2]) {
      const slow = framesOf(recording, 3, shift);
      expect(faults(coach(recording.movement, slow))).toEqual(expected);
    }
  });
});

/*
  Lo demás parte de una persona real que lo hace bien, y se le cambia una sola cosa. Así
  se sabe que el coach reacciona a eso y no a otra parte del cuerpo.
*/
const DEGREES = Math.PI / 180;

/** Las seis sentadillas están de perfil: inclinar es girar el torso sobre la imagen. */
const lean = (pose: Pose, degrees: number): Pose => {
  const turn = (points: readonly Point[], forward: number): Point[] => {
    const hip = SIDES.left.hip;
    const [cos, sin] = [
      Math.cos(degrees * DEGREES),
      Math.sin(degrees * DEGREES),
    ];
    return points.map((point, joint) => {
      if (joint >= hip) return point;
      const [x, y] = [
        (point.x - points[hip].x) * forward,
        point.y - points[hip].y,
      ];
      return {
        ...point,
        x: points[hip].x + (x * cos - y * sin) * forward,
        y: points[hip].y + y * cos + x * sin,
      };
    });
  };
  const { image, world } = pose;
  const forward = Math.sign(image[SIDES.left.knee].x - image[SIDES.left.hip].x);
  return { ...pose, image: turn(image, forward), world: turn(world, forward) };
};

const travelOf = (id: MovementId, pose: Pose | null): number =>
  (pose && MOVEMENTS[id].look(pose).reading?.travel) ?? -Infinity;

/** Los mismos cuadros, uno cada `everyMs`. */
const retime = (
  frames: readonly Frame[],
  everyMs: (index: number) => number,
) => {
  let atMs = 0;
  return frames.map((frame, index) => {
    atMs += everyMs(index);
    return { ...frame, atMs };
  });
};

const EVERY_MS = 1000 / 15;

describe('sentadilla', () => {
  let squats: Frame[];
  /** La primera, con un poco de pie antes y después. */
  let first: Frame[];
  let bottom: number;
  beforeAll(async () => {
    squats = framesOf(await RECORDINGS.squats()).filter(
      ({ atMs }) => atMs > 600,
    );
    first = squats.filter(({ atMs }) => atMs < 4200);
    const depths = first.map(({ pose }) => travelOf('squat', pose));
    bottom = depths.indexOf(Math.max(...depths));
  });

  const change = (by: (pose: Pose, index: number) => Pose): Frame[] =>
    first.map((frame, index) => ({
      ...frame,
      pose: frame.pose && by(frame.pose, index),
    }));
  /** De 0 de pie a 1 en el fondo. */
  const depthOf = (pose: Pose): number =>
    Math.min(1, Math.max(0, (travelOf('squat', pose) + 0.6) / 0.7));

  it('una buena no tiene nada que corregir', () => {
    expect(faults(coach('squat', first))).toEqual([[]]);
  });

  it('nota el torso muy inclinado', () => {
    const bent = change((pose) => lean(pose, 38 * depthOf(pose)));
    expect(faults(coach('squat', bent))).toEqual([['chest']]);
    // Inclinarse un poco es parte de bajar.
    const normal = change((pose) => lean(pose, 20 * depthOf(pose)));
    expect(faults(coach('squat', normal))).toEqual([[]]);
  });

  it('nota cuando la cadera sube antes que el pecho', () => {
    const tipping = change((pose, index) => {
      const travel = travelOf('squat', pose);
      const rising = index > bottom && travel < 0.22 && travel > -0.5;
      return rising ? lean(pose, 26) : pose;
    });
    expect(faults(coach('squat', tipping))).toEqual([['together']]);
  });

  it('nota si se deja caer', () => {
    // Los mismos cuadros, pero la bajada pasa cuatro veces más rápido.
    const top = first.findIndex(({ pose }) => travelOf('squat', pose) > -0.7);
    const dropped = retime(first, (index) =>
      index > top && index <= bottom ? EVERY_MS / 4 : EVERY_MS,
    );
    expect(faults(coach('squat', dropped))).toEqual([['descent']]);
  });

  it('nota si empieza la siguiente sin terminar de pararse', () => {
    // Entre la primera y la segunda se quitan los cuadros en que está de pie.
    const standing = ({ pose }: Frame) =>
      pose !== null && MOVEMENTS.squat.look(pose).reading?.atStart;
    const cut = squats.filter(
      (frame, index) =>
        index <= bottom || frame.atMs > 6000 || !standing(frame),
    );
    const two = retime(cut, () => EVERY_MS).slice(0, bottom * 5);
    expect(faults(coach('squat', two)).slice(0, 2)).toEqual([['finish'], []]);
  });

  it('si deja de verlo antes de terminar, no opina', () => {
    const gone = change((pose) => pose).map((frame, index) =>
      index > bottom + 9 ? { ...frame, pose: null } : frame,
    );
    expect(coach('squat', gone).reviews).toEqual([]);
  });
});

describe('press', () => {
  let press: Frame[];
  beforeAll(async () => {
    const all = framesOf(await RECORDINGS.seatedPress());
    press = all.filter(({ atMs }) => atMs > 23_000 && atMs < 30_000);
  });

  it('nota si una mano sube después que la otra', () => {
    const { left, right } = SIDES;
    const top = Math.max(...press.map(({ pose }) => travelOf('press', pose)));
    const uneven = press.map(({ atMs, pose }) => {
      const travel = travelOf('press', pose);
      const halfway = travel > 0.6 && travel < top - 0.25;
      if (!pose || !halfway) return { atMs, pose };
      const width = Math.abs(
        pose.image[left.shoulder].x - pose.image[right.shoulder].x,
      );
      const image = pose.image.map((point, joint) =>
        joint === left.wrist ? { ...point, y: point.y + 0.5 * width } : point,
      );
      return { atMs, pose: { ...pose, image } };
    });
    expect(faults(coach('press', press))).toEqual([[]]);
    expect(faults(coach('press', uneven))).toEqual([['even']]);
  });

  it('la última se revisa aunque la serie termine con los brazos arriba', () => {
    const peak = press.findIndex(
      ({ pose }) => pose && MOVEMENTS.press.look(pose).reading?.atStandard,
    );
    const { reviews } = coach('press', press.slice(0, peak + 6));
    expect(reviews).toHaveLength(1);
    // No bajó los brazos: de eso no se opina.
    expect(reviews[0].checks.map(({ point }) => point)).toEqual([
      'even',
      'lockout',
    ]);
  });
});
