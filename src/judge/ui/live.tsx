'use client';

import { SwitchCamera, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { useWakeLock } from '@/hooks/use-running-clock';
import type { ClockSound } from '@/lib/clock-sound';

import type { JudgeCopy } from '../copy';
import { countValid } from '../rules/judge';
import type { Movement } from '../rules/movement';
import { FIRST_VIEW, type Outcome, runSession } from '../session';
import type { Post } from '../station';
import { announce, announcementOf } from './announcer';
import { drawScene } from './figure';
import styles from './judge.module.css';
import { Marks } from './marks';
import type { Voice } from './voice';

type LiveProps = {
  copy: JudgeCopy;
  movement: Movement;
  goal: number;
  post: Post;
  sound: ClockSound;
  voice: Voice;
  soundOn: boolean;
  onSound: () => void;
  onFinish: (outcome: Outcome) => void;
  onTrouble: (error: unknown) => void;
};

export const Live = ({
  copy,
  movement,
  goal,
  post,
  sound,
  voice,
  soundOn,
  onSound,
  onFinish,
  onTrouble,
}: LiveProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState(FIRST_VIEW);
  const [heard, setHeard] = useState({ turn: 0, words: '' });
  const { source, reader } = post;
  const texts = copy.movements[movement.id];

  useWakeLock(true);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const finish = useEffectEvent(onFinish);
  const fail = useEffectEvent(onTrouble);
  const tell = useEffectEvent((before: typeof view, after: typeof view) => {
    const announcement = announcementOf(before, after, copy, movement.id);
    announce(announcement, sound, voice);
    if (!announcement) return;
    setHeard(({ turn }) => ({ turn: turn + 1, words: announcement.words }));
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const brush = canvas?.getContext('2d');
    if (!canvas || !brush) return;

    const { signal, abort } = createStop();
    let last = FIRST_VIEW;

    runSession({
      movement,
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
        drawScene(brush, frame, pose, movement.id, met ? 'met' : 'open');
      },
      onView: (next) => {
        tell(last, next);
        last = next;
        setView(next);
      },
    })
      .then((outcome) => {
        if (!signal.aborted) finish(outcome);
      })
      .catch((error: unknown) => {
        if (!signal.aborted) fail(error);
      });
    return abort;
  }, [movement, goal, source, reader]);

  const { calls, cue, slow } = view;
  const last = calls.at(-1);
  const soundLabel = soundOn ? copy.soundOn : copy.soundOff;

  return (
    <section className={styles.live}>
      <canvas
        ref={canvasRef}
        className={styles.view}
        role="img"
        aria-label={copy.view}
      />
      {last?.fault ? (
        <p key={calls.length} className={styles.fault} aria-hidden="true">
          <strong>{copy.noRep}</strong>
          {texts.faults[last.fault]}
        </p>
      ) : null}

      <header className={styles.liveTop}>
        <h1 ref={headingRef} tabIndex={-1}>
          {texts.name}
        </h1>
        <button
          type="button"
          className={styles.icon}
          aria-pressed={soundOn}
          aria-label={soundLabel}
          title={soundLabel}
          onClick={onSound}
        >
          {soundOn ? (
            <Volume2 aria-hidden="true" />
          ) : (
            <VolumeX aria-hidden="true" />
          )}
        </button>
        {source.switchCamera ? (
          <button
            type="button"
            className={styles.icon}
            aria-label={copy.switchCamera}
            title={copy.switchCamera}
            onClick={() => void source.switchCamera?.().catch(onTrouble)}
          >
            <SwitchCamera aria-hidden="true" />
          </button>
        ) : null}
        <button type="button" className={styles.finish} onClick={source.close}>
          {copy.finish}
        </button>
      </header>

      {cue === 'moving' ? null : (
        <p key={cue} className={styles.cue} aria-hidden="true">
          {texts.cues[cue]}
        </p>
      )}

      <div className={styles.score}>
        <div
          key={calls.length}
          className={styles.lamp}
          data-call={last ? (last.fault ? 'fault' : 'rep') : undefined}
        >
          <span className="sr-only">{texts.name}: </span>
          {countValid(view)}
        </div>
        <Marks calls={calls} />
        {slow ? <p className={styles.slow}>{copy.slow}</p> : null}
      </div>

      <p className="sr-only" aria-live="assertive">
        {/* Dos faltas iguales seguidas también se leen dos veces. */}
        <span key={heard.turn}>{heard.words}</span>
      </p>
    </section>
  );
};

/** `abort` suelto pierde su `this`: así se puede devolver tal cual del efecto. */
const createStop = (): { signal: AbortSignal; abort: () => void } => {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
};
