'use client';

import { useEffect, useRef } from 'react';

import { formatClock } from '@/domain/clock';
import { planForTime } from '@/domain/for-time-plan';
import { isBetter, type Mark, previousBest } from '@/domain/workout-run';
import { useClockStore } from '@/stores/use-clock-store';

import { type ClockCopy, fill, markResult, roundsText } from './copy';
import { Face } from './face';
import { Stepper } from './stepper';

type ResultScreenProps = {
  copy: ClockCopy;
  mark: Mark;
  onClose: () => void;
  onRepeat: () => void;
};

const compare = (mark: Mark, best: Mark | null, copy: ClockCopy): string => {
  if (!best) {
    const comparable =
      mark.config.kind === 'forTime' || mark.config.kind === 'amrap';
    return mark.name && comparable
      ? fill(copy.firstMark, { name: mark.name })
      : '';
  }
  if (isBetter(mark, best)) {
    const saved =
      Math.floor(best.timeMs / 1000) - Math.floor(mark.timeMs / 1000);
    return mark.config.kind === 'forTime' && saved > 0
      ? fill(copy.faster, { time: formatClock(saved) })
      : fill(copy.better, { result: markResult(best) });
  }
  return isBetter(best, mark)
    ? fill(copy.notBest, { result: markResult(best) })
    : copy.tied;
};

export const ResultScreen = ({
  copy,
  mark,
  onClose,
  onRepeat,
}: ResultScreenProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const marks = useClockStore((state) => state.marks);
  const nudgeReps = useClockStore((state) => state.nudgeReps);
  const { kind } = mark.config;

  // El foco pasa al resultado para que un lector de pantalla lo anuncie.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const plan = kind === 'forTime' ? planForTime(mark.text) : null;
  const isList = plan?.kind === 'list';
  const isRounds = kind === 'amrap';
  const rounds = roundsText(copy, mark.rounds);
  // En AMRAP el número grande ya son las rondas: abajo va solo la palabra.
  const bottom = isRounds
    ? `${rounds.replace(/^\d+ /, '')}${mark.reps > 0 ? ` + ${mark.reps}` : ''}`
    : mark.rounds > 0 && !isList
      ? rounds
      : copy.kinds[kind];

  return (
    <section className="run result" data-kind={kind} data-phase="done">
      <header className="run-top">
        <h1 ref={headingRef} tabIndex={-1} className="run-name">
          {mark.name || copy.untitled}
          <span className="sr-only">: {markResult(mark)}</span>
        </h1>
      </header>

      <Face
        kind={kind}
        top={mark.capped ? copy.fields.cap : copy.done}
        bottom={bottom}
        value={isRounds ? String(mark.rounds) : formatClock(mark.timeMs / 1000)}
        fit={isRounds ? '00' : '00:00'}
      />

      <div className="result-side">
        <p className="result-compare" aria-live="polite">
          {compare(mark, previousBest(mark, marks), copy)}
        </p>
        {isRounds ? (
          <Stepper
            label={copy.extraReps}
            value={String(mark.reps)}
            valueNow={mark.reps}
            decreaseLabel={fill(copy.decrease, { field: copy.extraReps })}
            increaseLabel={fill(copy.increase, { field: copy.extraReps })}
            onStep={nudgeReps}
          />
        ) : null}
        {mark.splits.length > 1 ? (
          <div className="splits">
            <h2>{isList ? copy.splitsMoves : copy.splits}</h2>
            <ol data-named={isList || undefined}>
              {mark.splits.map((split, index) => (
                <li key={index}>
                  {plan?.sets[index]?.label ? (
                    <span>{plan.sets[index].label}</span>
                  ) : null}
                  {formatClock(split / 1000)}
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>

      <div className="run-controls">
        <button type="button" className="big-button" onClick={onRepeat}>
          {copy.repeat}
        </button>
        <button
          type="button"
          className="big-button"
          data-main
          onClick={onClose}
        >
          {copy.close}
        </button>
      </div>
    </section>
  );
};
