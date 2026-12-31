import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

import type { Point, Pose } from '../rules/pose';
import type { FromWorker, ToWorker } from './messages';

export type Seen = { frame: ImageBitmap; pose: Pose | null };

export type PoseReader = {
  /**
   * Busca un cuerpo en el cuadro. El cuadro va al worker y regresa, para dibujar justo
   * el que se juzgó y no uno más nuevo con los puntos atrasados.
   */
  read: (frame: ImageBitmap, atMs: number) => Promise<Seen>;
  close: () => void;
};

const toPose = (
  { width, height }: ImageBitmap,
  image: NormalizedLandmark[],
  world: NormalizedLandmark[],
): Pose => {
  const scaled = (points: NormalizedLandmark[], x: number, y: number) =>
    points.map(
      (point): Point => ({
        x: point.x * x,
        y: point.y * y,
        z: point.z * x,
        visibility: point.visibility ?? 1,
      }),
    );
  return {
    image: scaled(image, width, height),
    world: scaled(world, 1, 1),
    width,
    height,
  };
};

/** Carga el modelo. `onProgress` va de 0 a 1 conforme se descarga. */
export const openPoseReader = (
  onProgress: (done: number) => void,
): Promise<PoseReader> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pose-worker.ts', import.meta.url));
    let answer: ((seen: Seen) => void) | null = null;
    let fail: (error: Error) => void = reject;

    const giveUp = (reason: string): void => {
      worker.terminate();
      fail(new Error(reason));
    };

    const reader: PoseReader = {
      read: (frame, atMs) =>
        new Promise((resolveRead, rejectRead) => {
          answer = resolveRead;
          fail = rejectRead;
          const message: ToWorker = { frame, atMs };
          worker.postMessage(message, [frame]);
        }),
      close: () => worker.terminate(),
    };

    worker.onerror = (event) => giveUp(event.message);
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      switch (data.type) {
        case 'progress':
          onProgress(data.done);
          return;
        case 'ready':
          resolve(reader);
          return;
        case 'failed':
          giveUp(data.reason);
          return;
        case 'seen': {
          const { frame, image, world } = data;
          const pose = image && world ? toPose(frame, image, world) : null;
          answer?.({ frame, pose });
        }
      }
    };
  });
