'use client';

import { Pause, Play } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { JudgeCopy } from '../copy';
import { type Call, countValid } from '../rules/judge';
import type { MovementId } from '../rules/movements';
import { createDemoPlayer, type DemoPlayer } from './demo-player';
import { CREDITS } from './demo-takes';
import styles from './judge.module.css';
import { Marks } from './marks';

const CALM = '(prefers-reduced-motion: reduce)';

const watchCalm = (listener: () => void): (() => void) => {
  const query = matchMedia(CALM);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

type DemoProps = { copy: JudgeCopy; movement: MovementId };

export const Demo = ({ copy, movement }: DemoProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<DemoPlayer | null>(null);
  const [calls, setCalls] = useState<readonly Call[]>([]);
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
    const player = createDemoPlayer(canvasRef.current, movement, setCalls);
    playerRef.current = player;
    return player.close;
  }, [movement]);
  useEffect(() => playerRef.current?.setPlaying(playing), [playing, movement]);

  const last = calls.at(-1);
  const label = playing ? copy.demo.pause : copy.demo.play;

  return (
    <section className={styles.demo} aria-label={copy.demo.label}>
      <div className={styles.stage}>
        <canvas ref={canvasRef} className={styles.figure} aria-hidden="true" />
        <div className={styles.tally} aria-hidden="true">
          <span className={styles.tallyCount}>{countValid({ calls })}</span>
          <Marks calls={calls} />
          <p className={styles.tallyFault}>
            {last?.fault ? (
              <>
                <strong>{copy.noRep}</strong>
                {copy.movements[movement].faults[last.fault]}
              </>
            ) : null}
          </p>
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
