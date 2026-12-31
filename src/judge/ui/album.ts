import type { Call, Judging } from '../rules/judge';
import type { Movement } from '../rules/movement';
import { canSee, type Pose } from '../rules/pose';
import { drawScene } from './figure';

/*
  La prueba de cada decisión: el cuadro en que se llegó más lejos, o el más cercano al
  inicio cuando la falta fue no volver. Se quedan en la memoria de la página.
*/

type Shot = { frame: ImageBitmap; pose: Pose };

export type Album = {
  /** Recibe cada cuadro y se queda con él si hace falta: quien lo da ya no lo toca. */
  keep: (
    frame: ImageBitmap,
    pose: Pose | null,
    before: Judging,
    after: Judging,
  ) => void;
  /** Una foto por decisión, en el mismo orden. */
  photos: readonly string[];
  close: () => void;
};

const PHOTO = { width: 480, height: 600 };
/** Aire alrededor del cuerpo. */
const MARGIN = 1.5;

/** El recorte más grande que quepa en la imagen, con la persona al centro. */
const cropAround = (pose: Pose): { x: number; y: number; height: number } => {
  const seen = pose.image.filter((_, joint) => canSee(pose, [joint]));
  const xs = seen.map(({ x }) => x);
  const ys = seen.map(({ y }) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const ratio = PHOTO.width / PHOTO.height;
  const height = Math.min(
    Math.max((bottom - top) * MARGIN, ((right - left) * MARGIN) / ratio),
    pose.height,
    pose.width / ratio,
  );
  const inside = (center: number, size: number, limit: number): number =>
    Math.min(Math.max(0, center - size / 2), limit - size);
  return {
    x: inside((left + right) / 2, height * ratio, pose.width),
    y: inside((top + bottom) / 2, height, pose.height),
    height,
  };
};

const develop = (
  { frame, pose }: Shot,
  movement: Movement,
  { fault }: Call,
  mirrored: boolean,
): string => {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, PHOTO);
  const brush = canvas.getContext('2d');
  if (!brush) return '';

  const { x, y, height } = cropAround(pose);
  const scale = PHOTO.height / height;
  if (mirrored) brush.setTransform(-1, 0, 0, 1, PHOTO.width, 0);
  brush.scale(scale, scale);
  brush.translate(-x, -y);
  drawScene(brush, frame, pose, movement.id, fault ?? 'met');
  return canvas.toDataURL('image/jpeg', 0.82);
};

export const createAlbum = (
  movement: Movement,
  isMirrored: () => boolean,
): Album => {
  let farthest: Shot | null = null;
  let nearest: Shot | null = null;
  const photos: string[] = [];

  const save = (call: Call, shot: Shot | null): void => {
    photos.push(shot ? develop(shot, movement, call, isMirrored()) : '');
  };

  return {
    photos,
    keep: (frame, pose, before, after) => {
      const calls = after.calls.slice(before.calls.length);
      const shot = pose && { frame, pose };

      for (const call of calls) {
        const now = call.fault === null && movement.countsAt === 'standard';
        save(
          call,
          now ? shot : call.fault === 'unfinished' ? nearest : farthest,
        );
      }

      if (
        shot &&
        after.phase === 'going' &&
        after.farthest !== before.farthest
      ) {
        farthest?.frame.close();
        farthest = shot;
      } else if (
        shot &&
        after.phase === 'returning' &&
        after.nearest !== before.nearest
      ) {
        nearest?.frame.close();
        nearest = shot;
      } else {
        frame.close();
      }
    },
    close: () => {
      farthest?.frame.close();
      nearest?.frame.close();
    },
  };
};
