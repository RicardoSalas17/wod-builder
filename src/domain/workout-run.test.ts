import { describe, expect, it } from 'vitest';

import { type ClockConfig, nudge, PREP_MS } from './clock';
import {
  createRun,
  elapsedOf,
  isStale,
  type Mark,
  pauseRun,
  previousBest,
  resumeRun,
  toMark,
} from './workout-run';

const T0 = 1_800_000_000_000;
const forTime: ClockConfig = { kind: 'forTime', capSec: 600 };
const start = (config: ClockConfig) =>
  createRun({ config, name: 'Fran', text: '21-15-9' }, T0);

describe('tiempo de un WOD', () => {
  it('arranca en la preparación', () => {
    expect(elapsedOf(start(forTime), T0)).toBe(-PREP_MS);
    expect(elapsedOf(start(forTime), T0 + PREP_MS)).toBe(0);
  });

  it('la pausa no cuenta, por larga que sea', () => {
    const paused = pauseRun(start(forTime), T0 + PREP_MS + 5_000);
    expect(elapsedOf(paused, T0 + 999_999)).toBe(5_000);
    const resumed = resumeRun(paused, T0 + 1_000_000);
    expect(elapsedOf(resumed, T0 + 1_002_000)).toBe(7_000);
  });

  it('reiniciar empieza de cero con el mismo WOD', () => {
    const later = T0 + 60_000;
    const used = {
      ...pauseRun(start(forTime), later),
      rounds: [30_000],
      markId: 'mark',
    };
    expect(createRun(used, later)).toEqual({
      ...start(forTime),
      startedAt: later,
      resumedAt: later,
    });
  });

  it('descarta un WOD olvidado, pero no uno que sigue', () => {
    expect(isStale(start(forTime), T0 + 12 * 60_000)).toBe(false);
    expect(isStale(start(forTime), T0 + 24 * 3_600_000)).toBe(true);
  });
});

describe('toMark', () => {
  it('guarda el tiempo y los parciales por ronda', () => {
    const run = { ...start(forTime), rounds: [60_000, 130_000] };
    const mark = toMark(run, T0 + PREP_MS + 200_000, 'a');
    expect(mark).toMatchObject({
      timeMs: 200_000,
      capped: false,
      rounds: 2,
      splits: [60_000, 70_000],
    });
  });

  it('al pasar el tope queda en el tope', () => {
    expect(toMark(start(forTime), T0 + 9_999_999, 'a')).toMatchObject({
      timeMs: 600_000,
      capped: true,
    });
  });
});

describe('previousBest', () => {
  const mark = (
    id: string,
    timeMs: number,
    extra: Partial<Mark> = {},
  ): Mark => ({
    ...toMark(start(forTime), T0 + PREP_MS + timeMs, id),
    finishedAt: T0 + Number(id),
    ...extra,
  });

  it('toma la más rápida del mismo WOD, sin importar mayúsculas', () => {
    const marks = [mark('1', 300_000), mark('2', 250_000, { name: 'FRAN ' })];
    expect(previousBest(mark('3', 240_000), marks)?.id).toBe('2');
  });

  it('terminar le gana a llegar al tope', () => {
    const marks = [mark('1', 600_000), mark('2', 599_000)];
    expect(previousBest(mark('3', 1_000), marks)?.id).toBe('2');
  });

  it('sin nombre no compara', () => {
    expect(
      previousBest(mark('3', 1_000, { name: '' }), [mark('1', 5)]),
    ).toBeNull();
  });
});

describe('nudge', () => {
  it('el tope entra en 10:00 y regresa a "sin tope"', () => {
    const open: ClockConfig = { kind: 'forTime', capSec: null };
    expect(nudge(open, 'cap', 1)).toEqual({ kind: 'forTime', capSec: 600 });
    expect(nudge(open, 'cap', -1)).toEqual(open);
    expect(nudge({ kind: 'forTime', capSec: 60 }, 'cap', -1)).toEqual(open);
  });

  it('respeta los límites', () => {
    expect(nudge({ kind: 'amrap', durationSec: 60 }, 'duration', -1)).toEqual({
      kind: 'amrap',
      durationSec: 60,
    });
    expect(
      nudge({ kind: 'emom', everySec: 60, rounds: 60 }, 'rounds', 1),
    ).toMatchObject({ rounds: 60 });
  });
});
