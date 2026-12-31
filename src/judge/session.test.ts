import { describe, expect, it } from 'vitest';

import { RECORDINGS } from './recordings';
import { poseOf, type Recording, timeOf } from './recordings/recording';
import { coachOf } from './coach/coach';
import type { Judging } from './rules/judge';
import { MOVEMENTS } from './rules/movements';
import { judgeOf, type Role } from './rules/role';
import { type Album, firstView, runSession, type View } from './session';
import type { Source } from './vision/source';

/** El álbum de verdad dibuja en un canvas, y aquí no hay navegador. */
const album: Album = {
  keep: (frame) => frame.close(),
  close: () => undefined,
};

type PlayOptions<S extends Judging> = {
  role: Role<S>;
  goal?: number;
  /** Uno de cada tantos cuadros, como en un equipo lento. */
  skip?: number;
};

/** Pasa una grabación como si fuera la cámara. */
const playAs = async <S extends Judging>(
  recording: Recording,
  { role, goal = 50, skip = 1 }: PlayOptions<S>,
) => {
  const frames = recording.frames.filter((_, index) => index % skip === 0);
  const views: View<S>[] = [];
  let index = -1;
  let open = 0;
  let closed = false;

  const source: Source = {
    next: async () => {
      index += 1;
      return closed || index >= frames.length ? null : timeOf(frames[index]);
    },
    grab: async () => {
      open += 1;
      return { close: () => (open -= 1) } as unknown as ImageBitmap;
    },
    isMirrored: () => false,
    switchCamera: null,
    close: () => {
      closed = true;
    },
  };

  const ending = await runSession({
    movement: MOVEMENTS[recording.movement],
    role,
    album,
    goal,
    source,
    reader: {
      read: async (frame) => ({
        frame,
        pose: poseOf(recording, frames[index]),
      }),
      close: () => undefined,
    },
    signal: new AbortController().signal,
    paint: () => undefined,
    onView: (view) => views.push(view),
  });
  return { ending, views, open };
};

const play = (recording: Recording, goal?: number, skip?: number) => {
  const role = judgeOf(MOVEMENTS[recording.movement]);
  return playAs(recording, { role, goal, skip });
};

const calls = ({ state }: { state: Judging }): string[] =>
  state.calls.map(({ fault }) => fault ?? 'rep');

describe('una serie completa', () => {
  it('termina con las decisiones de la grabación y suelta cada cuadro', async () => {
    const recording = await RECORDINGS.squats();
    const { ending, open } = await play(recording);
    expect(calls(ending)).toEqual(recording.expected);
    expect(ending.seconds).toBeGreaterThan(20);
    expect(open).toBe(0);
  });

  it('avisa que está listo una sola vez, no entre repeticiones', async () => {
    const { views } = await play(await RECORDINGS.seatedPress());
    const first = firstView(judgeOf(MOVEMENTS.press));
    const cues = [first, ...views].map(({ cue }) => cue);
    const changes = cues.filter((cue, index) => cue !== cues[index - 1]);
    expect(changes).toEqual(['start', 'ready', 'moving']);
  });

  it('al llegar a la meta deja de juzgar', async () => {
    const { ending, views } = await play(await RECORDINGS.squats(), 2);
    expect(calls(ending)).toEqual(['rep', 'rep']);
    expect(views.at(-1)?.done).toBe(true);
  });

  it('no confunde volver de otra app con un equipo lento', async () => {
    const recording = await RECORDINGS.squats();
    const frames = recording.frames.map(([atMs, ...points], index) => [
      index < 100 ? atMs : atMs + 60_000,
      ...points,
    ]);
    const { views } = await play({ ...recording, frames });
    expect(views.some(({ slow }) => slow)).toBe(false);
  });

  it('avisa si el equipo va lento', async () => {
    const recording = await RECORDINGS.squats();
    expect((await play(recording)).views.some(({ slow }) => slow)).toBe(false);
    const late = await play(recording, 50, 4);
    expect(late.views.some(({ slow }) => slow)).toBe(true);
  });

  it('los puntos que se descargan se vuelven a juzgar igual', async () => {
    const recording = await RECORDINGS.halfSquats();
    const { ending } = await play(recording);
    const saved = JSON.parse(ending.toJson()) as Recording;
    expect(saved.expected).toEqual(recording.expected);
    expect(calls((await play(saved)).ending)).toEqual(recording.expected);
  });

  it('con el coach cuentan todas, también las que hay que corregir', async () => {
    const recording = await RECORDINGS.halfSquats();
    const { ending, views } = await playAs(recording, {
      role: coachOf(MOVEMENTS.squat),
      goal: 2,
    });
    expect(calls(ending)).toEqual(['short', 'short']);
    expect(ending.state.reviews).toHaveLength(2);
    expect(views.at(-1)?.done).toBe(true);
  });

  it('una repetición a medias se revisa al terminar la serie', async () => {
    const recording = await RECORDINGS.seatedPress();
    const { ending } = await playAs(recording, {
      role: coachOf(MOVEMENTS.press),
    });
    // La grabación se corta con los brazos arriba.
    expect(ending.state.reviews).toHaveLength(recording.expected.length);
  });
});
