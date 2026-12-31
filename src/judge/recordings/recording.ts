import type { Fault } from '../rules/judge';
import type { MovementId } from '../rules/movement';
import type { Point, Pose } from '../rules/pose';

/*
  Una grabación guarda dónde estaba cada articulación, nunca el video. Sirve para probar
  las reglas con gente real y para enseñar un ejemplo sin pedir la cámara.
*/
export type Recording = {
  title: string;
  author: string;
  license: string;
  source: string;
  movement: MovementId;
  /** Lo que debe cantar el juez, decidido viendo el video. */
  expected: ('rep' | Fault)[];
  width: number;
  height: number;
  /** Puntos guardados sobre la imagen: x, y, visibilidad de 0 a 100. */
  joints: number[];
  /** Puntos guardados en el espacio: x, y, z en milímetros. */
  body: number[];
  /** Por cuadro: milisegundos, `joints` y `body`. Si no había nadie, solo el tiempo. */
  frames: number[][];
};

/** Cabeza, brazos, tronco, piernas y puntas de los pies. */
const JOINTS = [
  0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32,
];
/** En el espacio, las reglas solo usan hombros, cadera, rodillas y tobillos. */
const BODY = [11, 12, 23, 24, 25, 26, 27, 28];

const LANDMARKS = 33;
const HIDDEN: Point = { x: 0, y: 0, z: 0, visibility: 0 };

export const timeOf = (frame: readonly number[]): number => frame[0];

export const poseOf = (
  { width, height, joints, body }: Recording,
  frame: readonly number[],
): Pose | null => {
  if (frame.length === 1) return null;

  const image = Array.from({ length: LANDMARKS }, () => HIDDEN);
  joints.forEach((joint, index) => {
    const [x, y, visibility] = frame.slice(1 + index * 3);
    image[joint] = { x, y, z: 0, visibility: visibility / 100 };
  });

  const world = Array.from({ length: LANDMARKS }, () => HIDDEN);
  const from = 1 + joints.length * 3;
  body.forEach((joint, index) => {
    const [x, y, z] = frame.slice(from + index * 3);
    world[joint] = { x: x / 1000, y: y / 1000, z: z / 1000, visibility: 1 };
  });

  return { image, world, width, height };
};

const toFrame = (atMs: number, pose: Pose | null): number[] => [
  Math.round(atMs),
  ...(pose === null
    ? []
    : [
        ...JOINTS.flatMap((joint) => {
          const { x, y, visibility } = pose.image[joint];
          return [x, y, visibility * 100].map(Math.round);
        }),
        ...BODY.flatMap((joint) => {
          const { x, y, z } = pose.world[joint];
          return [x, y, z].map((meters) => Math.round(meters * 1000));
        }),
      ]),
];

/** Quince cuadros por segundo bastan para volver a juzgar lo mismo. */
const EVERY_MS = 1000 / 15;

export type Recorder = {
  add: (atMs: number, pose: Pose | null) => void;
  /** El archivo listo para guardarse junto a las demás grabaciones. */
  toJson: (movement: MovementId, expected: Recording['expected']) => string;
};

export const createRecorder = (): Recorder => {
  const frames: number[][] = [];
  let size = { width: 0, height: 0 };
  let startedAt: number | null = null;

  return {
    add: (atMs, pose) => {
      startedAt ??= atMs;
      const time = atMs - startedAt;
      if (
        frames.length > 0 &&
        time - timeOf(frames[frames.length - 1]) < EVERY_MS
      )
        return;
      if (pose) size = { width: pose.width, height: pose.height };
      frames.push(toFrame(time, pose));
    },
    toJson: (movement, expected) => {
      const head: Recording = {
        title: '',
        author: '',
        license: '',
        source: '',
        movement,
        expected,
        ...size,
        joints: JOINTS,
        body: BODY,
        frames: [],
      };
      // Un cuadro por renglón: así un cambio se puede leer en git.
      const rows = frames.map((frame) => JSON.stringify(frame)).join(',\n');
      return `${JSON.stringify(head).slice(0, -2)}\n${rows}\n]}\n`;
    },
  };
};
