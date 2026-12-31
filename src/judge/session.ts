import type { Cue } from './copy';
import { createRecorder } from './recordings/recording';
import type { Judging } from './rules/judge';
import { type Movement, unseen } from './rules/movement';
import type { Pose } from './rules/pose';
import type { Role } from './rules/role';
import type { PoseReader } from './vision/pose-reader';
import type { Source } from './vision/source';

/** Lo que cambia en pantalla. Se avisa solo cuando algo es distinto, no por cuadro. */
export type View<S extends Judging = Judging> = {
  cue: Cue;
  slow: boolean;
  done: boolean;
  /** Lo decidido hasta la última repetición. */
  state: S;
};

/** Se queda con los cuadros que prueban cada decisión. */
export type Album<S extends Judging = Judging> = {
  /** Recibe cada cuadro y lo guarda si hace falta: quien lo da ya no lo toca. */
  keep: (frame: ImageBitmap, pose: Pose | null, before: S, after: S) => void;
  close: (before: S, after: S) => void;
};

export type Ending<S extends Judging = Judging> = {
  state: S;
  seconds: number;
  /** Los puntos de la serie, para volverla una prueba. */
  toJson: () => string;
};

/** Un aviso dura al menos esto, para que se alcance a leer. */
const CUE_MS = 800;
/** Con menos de 5 cuadros por segundo se le escapan repeticiones rápidas. */
const SLOW_MS = 200;
/** Volver de otra app deja un hueco enorme, y eso no es un equipo lento. */
const LONGEST_GAP_MS = 1000;
/** Tiempo para ver la última repetición antes de pasar al resultado. */
const FAREWELL_MS = 1600;

export const firstView = <S extends Judging>({ start }: Role<S>): View<S> => ({
  cue: 'start',
  slow: false,
  done: false,
  state: start,
});

const cueOf = ({ problem, phase }: Judging, current: Cue): Cue => {
  if (problem) return problem;
  if (phase === 'waiting') return 'start';
  // Entre una repetición y otra no hace falta volver a decir que está listo.
  return phase === 'ready' && current !== 'moving' ? 'ready' : 'moving';
};

export type SessionOptions<S extends Judging> = {
  movement: Movement;
  role: Role<S>;
  album: Album<S>;
  goal: number;
  source: Source;
  reader: PoseReader;
  signal: AbortSignal;
  paint: (frame: ImageBitmap, pose: Pose | null, met: boolean) => void;
  onView: (view: View<S>) => void;
};

/** Mira hasta llegar a la meta, hasta que se acabe el video o hasta que lo cierren. */
export const runSession = async <S extends Judging>({
  movement,
  role,
  album,
  goal,
  source,
  reader,
  signal,
  paint,
  onView,
}: SessionOptions<S>): Promise<Ending<S>> => {
  const recorder = createRecorder();
  let state = role.start;
  let view = firstView(role);
  let decided = 0;
  let cueSince = -Infinity;
  let readyAt: number | null = null;
  let lastAt: number | null = null;
  let pace = 0;

  const show = (changes: Partial<View<S>>): void => {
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

    const before = state;
    state = role.see(before, look, pose, atMs);
    album.keep(frame, pose, before, state);
    recorder.add(atMs, pose);
    if (state.phase === 'ready') readyAt ??= atMs;

    const cue = cueOf(state, view.cue);
    const urgent = cue === 'ready' || cue === 'moving';
    if (cue !== view.cue && (urgent || atMs - cueSince >= CUE_MS)) {
      cueSince = atMs;
      show({ cue });
    }
    if (role.marks(state).length !== decided) {
      decided = role.marks(state).length;
      const done = role.count(state) >= goal;
      show({ state, done });
      if (done) setTimeout(source.close, FAREWELL_MS);
    }
  }

  const last = state;
  state = role.end(last);
  album.close(last, state);
  const { calls } = state;
  const endedAt = calls.at(-1)?.atMs ?? readyAt ?? 0;
  return {
    state,
    seconds: Math.round((endedAt - (readyAt ?? endedAt)) / 1000),
    toJson: () =>
      recorder.toJson(
        movement.id,
        calls.map(({ fault }) => fault ?? 'rep'),
      ),
  };
};
