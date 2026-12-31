import { RECORDINGS } from '../recordings';
import { poseOf, type Recording, timeOf } from '../recordings/recording';
import type { MovementId } from '../rules/movement';
import type { Pose } from '../rules/pose';

export type Moment = {
  /** Cuándo se dibuja. */
  playMs: number;
  /** Cuándo pasó: con este tiempo juzga el juez. */
  judgeMs: number;
  pose: Pose;
};

export type Take = { moments: readonly Moment[]; lengthMs: number };

type Cut = {
  load: () => Promise<Recording>;
  /** De qué segundo a qué segundo. Si va hacia atrás, se reproduce al revés. */
  spans: readonly (readonly [number, number])[];
  speed: number;
  flipped?: boolean;
};

const CUTS: Record<MovementId, readonly Cut[]> = {
  squat: [
    { load: RECORDINGS.squats, spans: [[0.9, 9.3]], speed: 1.25 },
    { load: RECORDINGS.halfSquats, spans: [[18, 30.4]], speed: 2 },
  ],
  press: [
    {
      load: RECORDINGS.seatedPress,
      // La tercera sube a la mitad y se regresa por donde vino.
      spans: [
        [18.6, 31.9],
        [31.9, 30.9],
        [34.7, 38],
      ],
      speed: 1.8,
    },
  ],
};

type Credit = {
  author: string;
  video: string;
  license?: { name: string; url: string };
};

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';

/** De quién son los videos de donde salieron los puntos. */
export const CREDITS: Record<MovementId, readonly Credit[]> = {
  squat: [
    {
      author: 'Taco fleur',
      video: `${COMMONS}Squat_and_Frontal_Raise.webm`,
      license: {
        name: 'CC BY-SA 4.0',
        url: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    },
    {
      author: 'CDC',
      video: `${COMMONS}Muscle_Strengthening_at_Home_-_Half_squat.webm`,
    },
  ],
  press: [
    {
      author: 'CDC',
      video: `${COMMONS}Muscle_Strengthening_at_Home_-_Overhead_Press.webm`,
    },
  ],
};

const flip = (pose: Pose): Pose => ({
  ...pose,
  image: pose.image.map((point) => ({ ...point, x: pose.width - point.x })),
});

const cutTake = async ({ load, spans, speed, flipped }: Cut): Promise<Take> => {
  const recording = await load();
  const moments: Moment[] = [];
  let judgeMs = 0;

  for (const [from, to] of spans) {
    const [first, last] = [
      Math.min(from, to) * 1000,
      Math.max(from, to) * 1000,
    ];
    const frames = recording.frames.filter(
      (frame) => timeOf(frame) >= first && timeOf(frame) <= last,
    );
    if (from > to) frames.reverse();
    const startedAt = judgeMs;
    for (const frame of frames) {
      const pose = poseOf(recording, frame);
      if (!pose) continue;
      judgeMs = startedAt + Math.abs(timeOf(frame) - from * 1000);
      moments.push({
        judgeMs,
        playMs: judgeMs / speed,
        pose: flipped ? flip(pose) : pose,
      });
    }
  }
  return { moments, lengthMs: judgeMs / speed };
};

export const loadTakes = async (movement: MovementId): Promise<Take[]> => {
  const takes = await Promise.all(CUTS[movement].map(cutTake));
  // La página promete seguir sin internet: los demás ejemplos se bajan de una vez.
  for (const { load } of Object.values(CUTS).flat()) {
    load().catch(() => undefined);
  }
  return takes;
};
