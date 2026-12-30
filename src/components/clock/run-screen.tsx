'use client';

import { Maximize, Pause, Play, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  type ClockConfig,
  type ClockPhase,
  formatClock,
  PREP_MS,
  totalMs,
} from '@/domain/clock';
import { planForTime } from '@/domain/for-time-plan';
import { turnsOf } from '@/domain/turns-plan';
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
import { SoundButton } from './sound-button';
import { stepsFromSets, stepsFromTurns, visibleTurn } from './wod-steps';

type RunScreenProps = {
  copy: ClockCopy;
  run: WorkoutRun;
  sound: ClockSound;
  onExit: () => void;
  /** Dentro de un chat, la pantalla completa la da el chat y no el navegador. */
  onFullscreen?: () => void;
};

/** Nadie hace una ronda en un segundo: un doble toque no debe avanzar dos ni terminar el WOD. */
const MIN_SET_MS = 1000;
/** Reiniciar aparece donde estaba Pausa: el segundo toque de un doble no cuenta. */
const DOUBLE_TAP_MS = 500;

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
  onExit,
  onFullscreen = toggleFullscreen,
}: RunScreenProps) => {
  const faceRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const pausedAtRef = useRef(0);
  const [askingExit, setAskingExit] = useState(false);

  const pause = useClockStore((state) => state.pause);
  const resume = useClockStore((state) => state.resume);
  const restart = useClockStore((state) => state.restart);
  const addRound = useClockStore((state) => state.addRound);
  const undoRound = useClockStore((state) => state.undoRound);
  const finish = useClockStore((state) => state.finish);
  const completeSet = useClockStore((state) => state.completeSet);

  const { config } = run;
  const paused = run.resumedAt === null;
  const reading = useRunningClock(run, faceRef, finish);
  const label = run.name || copy.kinds[config.kind];

  const soundWaiting = useClockCues(run, sound);
  useWakeLock(!paused);
  useClockTitle(reading, label);

  useEffect(() => pauseRef.current?.focus({ preventScroll: true }), []);

  const inPrep = reading.phase === 'prep';
  const countsRounds = config.kind === 'forTime' || config.kind === 'amrap';
  const working = reading.phase === 'work' && !paused;

  const turnsPlan = turnsOf(config, run.text);
  const turn = visibleTurn(turnsPlan, reading);
  // "Min 3: descanso" es descanso aunque el EMOM no tenga esa fase.
  const phase: ClockPhase =
    reading.phase === 'work' && turn?.rest ? 'rest' : reading.phase;

  const setsPlan = config.kind === 'forTime' ? planForTime(run.text) : null;
  const total = setsPlan?.sets.length ?? 0;
  const position = Math.min(run.rounds.length, Math.max(0, total - 1));
  const isLastSet = total > 0 && position === total - 1;

  const steps =
    stepsFromTurns(turnsPlan, reading, copy) ??
    stepsFromSets(setsPlan, position, reading.phase, copy);

  const advance = (): void => {
    if (!countsRounds || !working) return;
    const elapsed = elapsedOf(run, Date.now());
    if (elapsed - (run.rounds.at(-1) ?? 0) < MIN_SET_MS) return;
    if (isLastSet) completeSet();
    else addRound(elapsed);
  };
  const canUndo = countsRounds && !paused && run.rounds.length > 0;
  const togglePause = (): void => {
    if (paused) {
      resume();
      return;
    }
    pausedAtRef.current = Date.now();
    pause();
  };
  const startOver = (): void => {
    if (Date.now() - pausedAtRef.current < DOUBLE_TAP_MS) return;
    // El permiso para sonar solo se da dentro del toque, no después.
    void sound.unlock();
    restart();
  };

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
      // Flechas y no letras: una letra suelta choca con el dictado por voz y con
      // los atajos de los lectores de pantalla (WCAG 2.1.4).
      if (key === 'arrowright' && !askingExit) advance();
      if (key === 'arrowleft' && !askingExit && canUndo) undoRound();
      if (key === 'escape' && !document.fullscreenElement) setAskingExit(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const value =
    inPrep || showsSeconds(config)
      ? String(reading.seconds)
      : formatClock(reading.seconds);
  const lastSplit =
    run.rounds.length > 0
      ? (run.rounds.at(-1) ?? 0) - (run.rounds.at(-2) ?? 0)
      : null;

  const setText = fill(
    setsPlan?.kind === 'list' ? copy.steps.move : copy.roundShort,
    { n: position + 1, round: position + 1, total, rounds: total },
  );
  const onPlate = inPrep
    ? copy.kinds[config.kind]
    : reading.rounds > 0
      ? fill(copy.roundShort, { round: reading.round, rounds: reading.rounds })
      : setsPlan
        ? setText
        : config.kind === 'amrap' || run.rounds.length > 0
          ? roundsText(copy, run.rounds.length)
          : copy.kinds[config.kind];

  const advanceText = !setsPlan
    ? copy.addRound
    : isLastSet
      ? copy.finish
      : setsPlan.kind === 'list'
        ? copy.steps.nextMove
        : setsPlan.sets[position + 1].label
          ? fill(copy.steps.nextSet, {
              reps: setsPlan.sets[position + 1].label,
            })
          : copy.steps.nextRound;
  const lastText =
    lastSplit === null
      ? null
      : fill(copy.lastRound, { time: formatClock(lastSplit / 1000) });

  // Todo lo que cambia en pantalla también se dice, para quien no la ve.
  const spoken = [
    paused ? copy.paused : phaseText(phase, copy),
    inPrep ? null : onPlate.replace('/', ` ${copy.of} `),
    steps?.tag,
    steps && steps.current >= 0 ? steps.rows[steps.current].join(', ') : null,
    lastText,
  ]
    .filter(Boolean)
    .join('. ');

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
        <h1 className="run-name">{run.name || copy.untitled}</h1>
        <div className="run-top-actions">
          <SoundButton copy={copy} waiting={soundWaiting} />
          <button
            type="button"
            className="icon-button run-fullscreen"
            aria-label={copy.fullscreen}
            onClick={onFullscreen}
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
        {spoken}
      </p>

      {run.text ? (
        <RunWod label={copy.wodLabel} text={run.text} steps={steps} />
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
              className="big-button"
              data-main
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
              className="big-button"
              data-main={paused || undefined}
              // Con cuatro botones no cabe la palabra en un celular.
              data-compact={
                (config.kind === 'forTime' && !setsPlan && !paused) || undefined
              }
              onClick={togglePause}
            >
              {paused ? (
                <Play aria-hidden="true" />
              ) : (
                <Pause aria-hidden="true" />
              )}
              <span>{paused ? copy.resume : copy.pause}</span>
            </button>
            {paused ? (
              <button type="button" className="big-button" onClick={startOver}>
                <span>{copy.restart}</span>
              </button>
            ) : null}
            {countsRounds && !paused ? (
              <div className="round-buttons">
                <button
                  type="button"
                  className="big-button"
                  data-main={
                    config.kind === 'amrap' || setsPlan ? true : undefined
                  }
                  disabled={!working}
                  aria-keyshortcuts="ArrowRight"
                  onClick={advance}
                >
                  <span>{advanceText}</span>
                  {lastText ? <small>{lastText}</small> : null}
                </button>
                {canUndo ? (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={copy.undoRound}
                    aria-keyshortcuts="ArrowLeft"
                    onClick={undoRound}
                  >
                    <Undo2 aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
            {/* Quien no fue marcando sus series termina desde la pausa. */}
            {config.kind === 'forTime' && (!setsPlan || paused) ? (
              <button
                type="button"
                className="big-button"
                data-main={!paused || undefined}
                disabled={reading.phase === 'prep'}
                onClick={finish}
              >
                <span>{copy.finish}</span>
              </button>
            ) : null}
          </>
        )}
      </div>
      <p className="run-shortcuts" aria-hidden="true">
        <span>{copy.shortcuts.pause}</span>
        {countsRounds ? (
          <>
            <span>{copy.shortcuts.round}</span>
            <span>{copy.shortcuts.undo}</span>
          </>
        ) : null}
      </p>
    </section>
  );
};
