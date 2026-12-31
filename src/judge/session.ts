import type { Cue } from './copy';
import { createRecorder } from './recordings/recording';
import {
  type Call,
  countValid,
  type Judging,
  startJudging,
  watch,
} from './rules/judge';
import { type Movement, unseen } from './rules/movement';
import type { Pose } from './rules/pose';
import { createAlbum } from './ui/album';
import type { PoseReader } from './vision/pose-reader';
import type { Source } from './vision/source';

/** Lo que cambia en pantalla. Se avisa solo cuando algo es distinto, no por cuadro. */
export type View = {
  cue: Cue;
  calls: readonly Call[];
  slow: boolean;
  done: boolean;
};

export type Outcome = {
  movement: Movement;
  calls: readonly Call[];
  photos: readonly string[];
  seconds: number;
  /** Los puntos de la serie, para volverla una prueba. */
  toJson: () => string;
};

export const FIRST_VIEW: View = {
  cue: 'start',
  calls: [],
  slow: false,
  done: false,
};

/** Un aviso dura al menos esto, para que se alcance a leer. */
const CUE_MS = 800;
/** Con menos de 5 cuadros por segundo se le escapan repeticiones rápidas. */
const SLOW_MS = 200;
/** Volver de otra app deja un hueco enorme, y eso no es un equipo lento. */
const LONGEST_GAP_MS = 1000;
/** Tiempo para ver la última repetición antes de pasar al resultado. */
const FAREWELL_MS = 1600;

const cueOf = ({ problem, phase }: Judging, current: Cue): Cue => {
  if (problem) return problem;
  if (phase === 'waiting') return 'start';
  // Entre una repetición y otra no hace falta volver a decir que está listo.
  return phase === 'ready' && current !== 'moving' ? 'ready' : 'moving';
};

type SessionOptions = {
  movement: Movement;
  goal: number;
  source: Source;
  reader: PoseReader;
  signal: AbortSignal;
  paint: (frame: ImageBitmap, pose: Pose | null, met: boolean) => void;
  onView: (view: View) => void;
};

/** Juzga hasta llegar a la meta, hasta que se acabe el video o hasta que lo cierren. */
export const runSession = async ({
  movement,
  goal,
  source,
  reader,
  signal,
  paint,
  onView,
}: SessionOptions): Promise<Outcome> => {
  const album = createAlbum(movement, source.isMirrored);
  const recorder = createRecorder();
  let judging = startJudging();
  let view = FIRST_VIEW;
  let cueSince = -Infinity;
  let readyAt: number | null = null;
  let lastAt: number | null = null;
  let pace = 0;

  const show = (changes: Partial<View>): void => {
    view = { ...view, ...changes };
    onView(view);
  };

  for (;;) {
    const atMs = await source.next();
    if (atMs === null || signal.aborted) break;
    const taken = await source.grab().catch(() => null);
    if (!taken) break;
    const { frame, pose } = await reader.read(taken, atMs);
    const look = pose ? movement.look(pose) : unseen('nobody');
    paint(frame, pose, look.reading?.atStandard ?? false);

    const gap = lastAt === null ? 0 : Math.min(atMs - lastAt, LONGEST_GAP_MS);
    pace += (gap - pace) * 0.1;
    lastAt = atMs;
    if (pace > SLOW_MS !== view.slow) show({ slow: pace > SLOW_MS });

    if (view.done) {
      frame.close();
      continue;
    }

    const before = judging;
    judging = watch(movement, before, look, atMs);
    album.keep(frame, pose, before, judging);
    recorder.add(atMs, pose);
    if (judging.phase === 'ready') readyAt ??= atMs;

    const cue = cueOf(judging, view.cue);
    const urgent = cue === 'ready' || cue === 'moving';
    if (cue !== view.cue && (urgent || atMs - cueSince >= CUE_MS)) {
      cueSince = atMs;
      show({ cue });
    }
    if (judging.calls !== before.calls) {
      const done = countValid(judging) >= goal;
      show({ calls: judging.calls, done });
      if (done) setTimeout(source.close, FAREWELL_MS);
    }
  }

  album.close();
  const { calls } = judging;
  const endedAt = calls.at(-1)?.atMs ?? readyAt ?? 0;
  return {
    movement,
    calls,
    photos: album.photos,
    seconds: Math.round((endedAt - (readyAt ?? endedAt)) / 1000),
    toJson: () =>
      recorder.toJson(
        movement.id,
        calls.map(({ fault }) => fault ?? 'rep'),
      ),
  };
};
