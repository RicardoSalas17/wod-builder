import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

/** Lo que viaja entre la página y el worker que mira el video. */
export type ToWorker = { frame: ImageBitmap; atMs: number };

export type FromWorker =
  | { type: 'progress'; done: number }
  | { type: 'ready' }
  | { type: 'failed'; reason: string }
  | {
      type: 'seen';
      /** El mismo cuadro, de vuelta: se dibuja justo lo que el juez vio. */
      frame: ImageBitmap;
      image: NormalizedLandmark[] | null;
      world: NormalizedLandmark[] | null;
    };
