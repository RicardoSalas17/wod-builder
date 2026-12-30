'use client';

import { Maximize, Undo2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import {
  type ClockConfig,
  type ClockPhase,
  formatClock,
  PREP_MS,
  totalMs,
} from '@/domain/clock';
import { planEmom, turnAt } from '@/domain/emom-plan';
import { elapsedOf, type WorkoutRun } from '@/domain/workout-run';
import {
  useClockCues,
  useClockTitle,
  useRunningClock,
  useWakeLock,
} from '@/hooks/use-running-clock';
import type { ClockSound } from '@/lib/clock-sound';
import { useClockStore } from '@/stores/use-clock-store';

import { type ClockCopy, fill, roundsText } from './copy';
import { Face } from './face';
import { RunWod } from './run-wod';

type RunScreenProps = {
  copy: ClockCopy;
  run: WorkoutRun;
  sound: ClockSound;
  soundButton: ReactNode;
  onExit: () => void;
};

/** Tabata va en segundos sueltos: con dos cifras el número crece casi al doble. */
const showsSeconds = (config: ClockConfig): boolean =>
  config.kind === 'tabata' && config.workSec < 100 && config.restSec < 100;

const longestValue = (config: ClockConfig): string => {
  if (showsSeconds(config)) return '00';
  if (config.kind === 'emom') return formatClock(config.everySec);
  return formatClock((totalMs(config) ?? 600_000) / 1000);
};

const phaseText = (phase: ClockPhase, copy: ClockCopy): string =>
  phase === 'prep' ? copy.prep : phase === 'rest' ? copy.rest : copy.work;

const toggleFullscreen = (): void => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
};

export const RunScreen = ({
  copy,
  run,
  sound,
  soundButton,
  onExit,
}: RunScreenProps) => {
  const faceRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const [askingExit, setAskingExit] = useState(false);

  const pause = useClockStore((state) => state.pause);
  const resume = useClockStore((state) => state.resume);
  const addRound = useClockStore((state) => state.addRound);
  const undoRound = useClockStore((state) => state.undoRound);
  const finish = useClockStore((state) => state.finish);

  const { config } = run;
  const paused = run.resumedAt === null;
  const reading = useRunningClock(run, faceRef, finish);
  const label = run.name || copy.kinds[config.kind];

  useClockCues(run, sound);
  useWakeLock(!paused);
  useClockTitle(reading, label);

  useEffect(() => pauseRef.current?.focus({ preventScroll: true }), []);

  const countsRounds = config.kind === 'forTime' || config.kind === 'amrap';
  const working = reading.phase === 'work' && !paused;
  const markRound = (): void => {
    if (countsRounds && working) addRound(elapsedOf(run, Date.now()));
  };
  const togglePause = paused ? resume : pause;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const onButton = event.target instanceof HTMLButtonElement;
      const key = event.key.toLowerCase();
      // Con un botón enfocado, Espacio ya lo presiona: aquí contaría doble.
      if (key === ' ' && !onButton) {
        event.preventDefault();
        togglePause();
      }
      if (key === 'r') markRound();
      if (key === 'f') toggleFullscreen();
      if (key === 'escape' && !document.fullscreenElement) setAskingExit(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const inPrep = reading.phase === 'prep';
  const plan = config.kind === 'emom' ? planEmom(run.text, config) : null;
  // En la preparación ya se resalta el primero, para llegar listo.
  const turn = plan ? turnAt(plan, reading.round) : null;
  // "Min 3: descanso" es descanso aunque el EMOM no tenga esa fase.
  const phase: ClockPhase =
    reading.phase === 'work' && turn?.rest ? 'rest' : reading.phase;
  const value =
    inPrep || showsSeconds(config)
      ? String(reading.seconds)
      : formatClock(reading.seconds);
  const lastSplit =
    run.rounds.length > 0
      ? (run.rounds.at(-1) ?? 0) - (run.rounds.at(-2) ?? 0)
      : null;

  const onPlate = inPrep
    ? copy.kinds[config.kind]
    : reading.rounds > 0
      ? fill(copy.roundShort, { round: reading.round, rounds: reading.rounds })
      : config.kind === 'amrap' || run.rounds.length > 0
        ? roundsText(copy, run.rounds.length)
        : copy.kinds[config.kind];
  const spokenRound =
    reading.round > 0
      ? fill(copy.roundOf, { round: reading.round, rounds: reading.rounds })
      : '';

  // En For Time se cuenta hacia arriba: solo el arranque lleva latido.
  const beat =
    !paused &&
    reading.seconds <= 3 &&
    (inPrep || (config.kind !== 'forTime' && reading.seconds > 0));

  return (
    <section
      className="run"
      data-kind={config.kind}
      data-phase={paused ? 'paused' : phase}
      aria-label={label}
    >
      <header className="run-top">
        <p className="run-name">{run.name || copy.untitled}</p>
        <div className="run-top-actions">
          {soundButton}
          <button
            type="button"
            className="icon-button run-fullscreen"
            aria-label={copy.fullscreen}
            onClick={toggleFullscreen}
          >
            <Maximize aria-hidden="true" />
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => (inPrep ? onExit() : setAskingExit(true))}
          >
            {copy.exit}
          </button>
        </div>
      </header>

      <Face
        kind={config.kind}
        top={onPlate}
        bottom={paused ? copy.paused : phaseText(phase, copy)}
        value={value}
        fit={inPrep ? String(PREP_MS / 1000) : longestValue(config)}
        beat={beat}
        faceRef={faceRef}
      />
      <p className="sr-only" role="timer">
        {value}
      </p>
      <p className="sr-only" aria-live="polite">
        {`${paused ? copy.paused : phaseText(phase, copy)}. ${spokenRound}. ${turn?.lines.join(', ') ?? ''}`}
      </p>

      {run.text ? (
        <RunWod
          label={copy.wodLabel}
          text={run.text}
          plan={plan?.alternates ? plan : null}
          current={turn}
        />
      ) : null}

      <div className="run-controls">
        {askingExit ? (
          <div
            className="exit-confirm"
            role="alertdialog"
            aria-label={copy.exitQuestion}
          >
            <p>{copy.exitQuestion}</p>
            <button type="button" className="big-button" onClick={onExit}>
              {copy.exitYes}
            </button>
            <button
              type="button"
              className="big-button big-button-main"
              autoFocus
              onClick={() => setAskingExit(false)}
            >
              {copy.exitNo}
            </button>
          </div>
        ) : (
          <>
            <button
              ref={pauseRef}
              type="button"
              className={`big-button ${paused ? 'big-button-main' : ''}`}
              onClick={togglePause}
            >
              {paused ? copy.resume : copy.pause}
            </button>
            {countsRounds ? (
              <div className="round-buttons">
                <button
                  type="button"
                  className={`big-button ${config.kind === 'amrap' && !paused ? 'big-button-main' : ''}`}
                  disabled={!working}
                  onClick={markRound}
                >
                  {copy.addRound}
                  {lastSplit !== null ? (
                    <small>
                      {fill(copy.lastRound, {
                        time: formatClock(lastSplit / 1000),
                      })}
                    </small>
                  ) : null}
                </button>
                {run.rounds.length > 0 ? (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={copy.undoRound}
                    onClick={undoRound}
                  >
                    <Undo2 aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
            {config.kind === 'forTime' ? (
              <button
                type="button"
                className={`big-button ${paused ? '' : 'big-button-main'}`}
                disabled={inPrep}
                onClick={finish}
              >
                {copy.finish}
              </button>
            ) : null}
          </>
        )}
      </div>
      <p className="run-shortcuts" aria-hidden="true">
        <span>{copy.shortcuts.pause}</span>
        {countsRounds ? <span>{copy.shortcuts.round}</span> : null}
        <span>{copy.shortcuts.fullscreen}</span>
      </p>
    </section>
  );
};
