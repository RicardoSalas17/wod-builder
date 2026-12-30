import type { ClockPhase, ClockReading } from '@/domain/clock';
import type { ForTimePlan } from '@/domain/for-time-plan';
import { type Turn, turnAt, type TurnsPlan } from '@/domain/turns-plan';

import type { ClockCopy } from './copy';
import type { WodSteps } from './run-wod';

/** El turno que se resalta. En el descanso de un Tabata ya es el siguiente. */
export const visibleTurn = (
  plan: TurnsPlan | null,
  reading: ClockReading,
): Turn | null => {
  if (!plan) return null;
  if (reading.phase !== 'rest') return turnAt(plan, reading.round);
  return reading.round < reading.rounds
    ? turnAt(plan, reading.round + 1)
    : null;
};

const tagFor = (phase: ClockPhase, copy: ClockCopy): string | null =>
  phase === 'prep'
    ? copy.steps.first
    : phase === 'rest'
      ? copy.steps.next
      : null;

export const stepsFromTurns = (
  plan: TurnsPlan | null,
  reading: ClockReading,
  copy: ClockCopy,
): WodSteps | null => {
  if (!plan?.alternates) return null;
  const turn = visibleTurn(plan, reading);
  return {
    rows: plan.turns.map(({ lines }) => lines),
    current: turn ? plan.turns.indexOf(turn) : -1,
    tag: tagFor(reading.phase, copy),
    doneBefore: 0,
    ladder: null,
    notes: plan.notes,
  };
};

export const stepsFromSets = (
  plan: ForTimePlan | null,
  position: number,
  phase: ClockPhase,
  copy: ClockCopy,
): WodSteps | null => {
  // En rondas iguales todo toca siempre: basta con el número en el disco.
  if (!plan || plan.kind === 'rounds') return null;
  const isList = plan.kind === 'list';
  const labels = plan.sets.map(({ label }) => label);
  return {
    rows: isList
      ? plan.sets.map(({ lines }) => lines)
      : [plan.sets[position].lines],
    current: isList ? position : 0,
    tag: tagFor(phase, copy),
    doneBefore: isList ? position : 0,
    ladder: isList || !labels[0] ? null : { labels, current: position },
    notes: plan.notes.filter((note) => isList || !/^\d+\s*[-–]/.test(note)),
  };
};
