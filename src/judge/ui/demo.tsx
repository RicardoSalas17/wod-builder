'use client';

import { Pause, Play } from 'lucide-react';
import {
  Fragment,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { JudgeCopy } from '../copy';
import type { Judging } from '../rules/judge';
import { type Movement, MOVEMENTS, type MovementId } from '../rules/movements';
import type { Role } from '../rules/role';
import { createDemoPlayer, type DemoPlayer, type Light } from './demo-player';
import { CREDITS, type Take } from './demo-takes';
import styles from './judge.module.css';

const CALM = '(prefers-reduced-motion: reduce)';

const watchCalm = (listener: () => void): (() => void) => {
  const query = matchMedia(CALM);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

type DemoProps<S extends Judging> = {
  copy: JudgeCopy;
  movement: MovementId;
  roleOf: (movement: Movement) => Role<S>;
  wrong: Light;
  arrange?: (takes: Take[]) => Take[];
  /** Lo que se cuenta a un lado de la persona. */
  children: (state: S) => ReactNode;
};

/** `roleOf`, `wrong` y `arrange` se declaran fuera del componente: si cambian, vuelve a empezar. */
export const Demo = <S extends Judging>({
  copy,
  movement,
  roleOf,
  wrong,
  arrange,
  children,
}: DemoProps<S>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<DemoPlayer | null>(null);
  const [state, setState] = useState(() => roleOf(MOVEMENTS[movement]).start);
  const [choice, setChoice] = useState<boolean | null>(null);
  const calm = useSyncExternalStore(
    watchCalm,
    () => matchMedia(CALM).matches,
    () => false,
  );
  // Mientras la persona no toque el botón, manda el ajuste de su equipo.
  const playing = choice ?? !calm;

  useEffect(() => {
    if (!canvasRef.current) return;
    const player = createDemoPlayer(canvasRef.current, {
      movementId: movement,
      role: roleOf(MOVEMENTS[movement]),
      wrong,
      arrange,
      onState: setState,
    });
    playerRef.current = player;
    return player.close;
  }, [movement, roleOf, wrong, arrange]);
  useEffect(() => playerRef.current?.setPlaying(playing), [playing, movement]);

  const label = playing ? copy.demo.pause : copy.demo.play;

  return (
    <section className={styles.demo} aria-label={copy.demo.label}>
      <div className={styles.stage}>
        <canvas ref={canvasRef} className={styles.figure} aria-hidden="true" />
        <div className={styles.tally} aria-hidden="true">
          {children(state)}
        </div>
        <button
          type="button"
          className={styles.play}
          aria-label={label}
          title={label}
          onClick={() => setChoice(!playing)}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
      </div>
      <p className={styles.note}>
        {copy.demo.note[movement]} {copy.demo.source}:{' '}
        {CREDITS[movement].map(({ author, video, license }, index) => (
          <Fragment key={video}>
            {index > 0 ? ', ' : null}
            <a href={video}>{author}</a>
            {license ? (
              <>
                {' ('}
                <a href={license.url}>{license.name}</a>)
              </>
            ) : null}
          </Fragment>
        ))}
        .
      </p>
    </section>
  );
};
