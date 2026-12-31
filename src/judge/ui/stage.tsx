'use client';

import { SwitchCamera, Volume2, VolumeX } from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';

import { useWakeLock } from '@/hooks/use-running-clock';

import type { JudgeCopy } from '../copy';
import type { MovementId } from '../rules/movement';
import type { View } from '../session';
import type { Source } from '../vision/source';
import type { Heard } from './announcer';
import styles from './judge.module.css';

type StageProps = {
  copy: JudgeCopy;
  movement: MovementId;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  view: View;
  source: Source;
  heard: Heard;
  soundOn: boolean;
  onSound: () => void;
  onTrouble: (error: unknown) => void;
  /** Lo que se decide de cada repetición, encima de la imagen. */
  children: ReactNode;
};

/** La cámara a pantalla completa, con lo que se necesita para terminar o acomodarse. */
export const Stage = ({
  copy,
  movement,
  canvasRef,
  view,
  source,
  heard,
  soundOn,
  onSound,
  onTrouble,
  children,
}: StageProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const texts = copy.movements[movement];
  const soundLabel = soundOn ? copy.soundOn : copy.soundOff;

  useWakeLock(true);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <section className={styles.live}>
      <canvas
        ref={canvasRef}
        className={styles.view}
        role="img"
        aria-label={copy.view}
      />
      {children}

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

      {view.cue === 'moving' ? null : (
        <p key={view.cue} className={styles.cue} aria-hidden="true">
          {texts.cues[view.cue]}
        </p>
      )}

      <p className="sr-only" aria-live="assertive">
        {/* Dos avisos iguales seguidos también se leen dos veces. */}
        <span key={heard.turn}>{heard.words}</span>
      </p>
    </section>
  );
};
