import { beforeAll, describe, expect, it } from 'vitest';

import { RECORDINGS } from '../recordings';
import { poseOf, type Recording, timeOf } from '../recordings/recording';
import type { Movement } from './movement';
import type { Point, Pose } from './pose';
import { press } from './press';
import { squat } from './squat';

/*
  Partiendo de una persona real bien colocada, se cambia una sola cosa y se revisa que
  el juez diga qué está mal en vez de adivinar.
*/

const poseAt = (recording: Recording, seconds: number): Pose => {
  const frame = recording.frames.find((one) => timeOf(one) >= seconds * 1000);
  const pose = frame && poseOf(recording, frame);
  if (!pose) throw new Error(`No hay nadie en el segundo ${seconds}`);
  return pose;
};

const mapImage = (pose: Pose, change: (point: Point) => Point): Pose => ({
  ...pose,
  image: pose.image.map(change),
});

const fartherAway = (pose: Pose, scale: number): Pose =>
  mapImage(pose, (point) => ({
    ...point,
    x: pose.width / 2 + (point.x - pose.width / 2) * scale,
    y: pose.height / 2 + (point.y - pose.height / 2) * scale,
  }));

const raise = (pose: Pose, pixels: number): Pose =>
  mapImage(pose, (point) => ({ ...point, y: point.y - pixels }));

const hide = (pose: Pose, joints: number[]): Pose => ({
  ...pose,
  image: pose.image.map((point, joint) =>
    joints.includes(joint) ? { ...point, visibility: 0.1 } : point,
  ),
});

/** Gira a la persona sobre sus pies. */
const turn = (pose: Pose, degrees: number): Pose => {
  const angle = (degrees * Math.PI) / 180;
  return {
    ...pose,
    world: pose.world.map((point) => ({
      ...point,
      x: point.x * Math.cos(angle) + point.z * Math.sin(angle),
      z: point.z * Math.cos(angle) - point.x * Math.sin(angle),
    })),
  };
};

const problemOf = (movement: Movement, pose: Pose) =>
  movement.look(pose).problem;

describe('sentadilla', () => {
  let standing: Pose;
  beforeAll(async () => {
    standing = poseAt(await RECORDINGS.squats(), 4);
  });

  it('de lado y completo, puede juzgar', () => {
    expect(squat.look(standing)).toMatchObject({
      problem: null,
      reading: { atStart: true, atStandard: false },
    });
  });

  it('de frente pide ponerse de lado', () => {
    const turned = [60, 75, 90, -60, -75, -90].map((degrees) =>
      problemOf(squat, turn(standing, degrees)),
    );
    expect(turned).toContain('turnSideways');
  });

  it('sin ver los pies, avisa', () => {
    expect(problemOf(squat, hide(standing, [27, 28]))).toBe('cutOff');
  });

  it('muy lejos, avisa', () => {
    expect(problemOf(squat, fartherAway(standing, 0.25))).toBe('far');
  });
});

describe('press de hombro', () => {
  let seated: Pose;
  beforeAll(async () => {
    seated = poseAt(await RECORDINGS.seatedPress(), 18);
  });

  it('de frente y con espacio arriba, puede juzgar', () => {
    expect(press.look(seated)).toMatchObject({
      problem: null,
      reading: { atStart: true, atStandard: false },
    });
  });

  it('de perfil pide ponerse de frente', () => {
    const turned = [60, 90, -60, -90].map((degrees) =>
      problemOf(press, turn(seated, degrees)),
    );
    expect(turned).toContain('faceCamera');
  });

  it('avisa antes de empezar si los brazos no van a caber', () => {
    expect(problemOf(press, raise(seated, 90))).toBe('headroom');
  });

  it('sin ver las manos, avisa', () => {
    expect(problemOf(press, hide(seated, [15, 16]))).toBe('cutOff');
  });

  it('muy lejos, avisa', () => {
    expect(problemOf(press, fartherAway(seated, 0.3))).toBe('far');
  });
});
