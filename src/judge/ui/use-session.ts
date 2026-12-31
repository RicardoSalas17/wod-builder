'use client';

import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import type { Judging } from '../rules/judge';
import type { Movement } from '../rules/movement';
import type { Pose } from '../rules/pose';
import type { Role } from '../rules/role';
import {
  type Album,
  type Ending,
  firstView,
  runSession,
  type View,
} from '../session';
import type { Post } from '../station';

type UseSessionOptions<S extends Judging, A extends Album<S>> = {
  movement: Movement;
  role: Role<S>;
  goal: number;
  post: Post;
  openAlbum: () => A;
  /** El lienzo ya viene volteado si la cámara se muestra como espejo. */
  paint: (
    brush: CanvasRenderingContext2D,
    frame: ImageBitmap,
    pose: Pose | null,
    met: boolean,
    state: S,
  ) => void;
  onView: (before: View<S>, after: View<S>) => void;
  onEnd: (ending: Ending<S>, album: A) => void;
  onTrouble: (error: unknown) => void;
};

/** Corre la serie mientras la pantalla está abierta y la dibuja en el lienzo. */
export const useSession = <S extends Judging, A extends Album<S>>(
  options: UseSessionOptions<S, A>,
): { canvasRef: RefObject<HTMLCanvasElement | null>; view: View<S> } => {
  const { movement, role, goal, post } = options;
  const { source, reader } = post;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState(() => firstView(role));

  const openAlbum = useEffectEvent(options.openAlbum);
  const paint = useEffectEvent(options.paint);
  const tell = useEffectEvent(options.onView);
  const end = useEffectEvent(options.onEnd);
  const fail = useEffectEvent(options.onTrouble);

  useEffect(() => {
    const canvas = canvasRef.current;
    const brush = canvas?.getContext('2d');
    if (!canvas || !brush) return;

    const { signal, abort } = createStop();
    const album = openAlbum();
    let last = firstView(role);

    runSession({
      movement,
      role,
      album,
      goal,
      source,
      reader,
      signal,
      paint: (frame, pose, met) => {
        const { width, height } = frame;
        if (canvas.width !== width || canvas.height !== height) {
          Object.assign(canvas, { width, height });
        }
        if (source.isMirrored()) brush.setTransform(-1, 0, 0, 1, width, 0);
        else brush.resetTransform();
        paint(brush, frame, pose, met, last.state);
      },
      onView: (next) => {
        tell(last, next);
        last = next;
        setView(next);
      },
    })
      .then((ending) => {
        if (!signal.aborted) end(ending, album);
      })
      .catch((error: unknown) => {
        if (!signal.aborted) fail(error);
      });
    return abort;
  }, [movement, role, goal, source, reader]);

  return { canvasRef, view };
};

/** `abort` suelto pierde su `this`: así se puede devolver tal cual del efecto. */
const createStop = (): { signal: AbortSignal; abort: () => void } => {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
};
