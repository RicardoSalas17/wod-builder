import { describe, expect, it, vi } from 'vitest';

import { RECORDINGS } from './recordings';
import { poseOf, type Recording, timeOf } from './recordings/recording';
import { MOVEMENTS } from './rules/movements';
import { FIRST_VIEW, runSession, type View } from './session';
import type { Source } from './vision/source';

// El álbum dibuja en un canvas, y aquí no hay navegador.
vi.mock('./ui/album', () => ({
  createAlbum: () => ({
    photos: [],
    keep: (frame: ImageBitmap) => frame.close(),
    close: () => undefined,
  }),
}));

/** Pasa una grabación como si fuera la cámara. `skip` simula un equipo lento. */
const play = async (recording: Recording, goal = 50, skip = 1) => {
  const frames = recording.frames.filter((_, index) => index % skip === 0);
  const views: View[] = [];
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

  const outcome = await runSession({
    movement: MOVEMENTS[recording.movement],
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
  return { outcome, views, open };
};

const calls = (view: Pick<View, 'calls'>): string[] =>
  view.calls.map(({ fault }) => fault ?? 'rep');

describe('una serie completa', () => {
  it('termina con las decisiones de la grabación y suelta cada cuadro', async () => {
    const recording = await RECORDINGS.squats();
    const { outcome, open } = await play(recording);
    expect(calls(outcome)).toEqual(recording.expected);
    expect(outcome.seconds).toBeGreaterThan(20);
    expect(open).toBe(0);
  });

  it('avisa que está listo una sola vez, no entre repeticiones', async () => {
    const { views } = await play(await RECORDINGS.seatedPress());
    const cues = [FIRST_VIEW, ...views].map(({ cue }) => cue);
    const changes = cues.filter((cue, index) => cue !== cues[index - 1]);
    expect(changes).toEqual(['start', 'ready', 'moving']);
  });

  it('al llegar a la meta deja de juzgar', async () => {
    const { outcome, views } = await play(await RECORDINGS.squats(), 2);
    expect(calls(outcome)).toEqual(['rep', 'rep']);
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
    const { outcome } = await play(recording);
    const saved = JSON.parse(outcome.toJson()) as Recording;
    expect(saved.expected).toEqual(recording.expected);
    expect(calls((await play(saved)).outcome)).toEqual(recording.expected);
  });
});
