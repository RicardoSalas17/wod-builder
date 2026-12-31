import { describe, expect, it } from 'vitest';

import { JUDGE_COPY } from '../copy';
import type { Call, Fault } from '../rules/judge';
import { FIRST_VIEW, type View } from '../session';
import { announcementOf } from './announcer';

const call = (fault: Fault | null): Call => ({ atMs: 0, fault, farthest: 0 });

const hear = (before: Partial<View>, after: Partial<View>) =>
  announcementOf(
    { ...FIRST_VIEW, ...before },
    { ...FIRST_VIEW, ...before, ...after },
    JUDGE_COPY.es,
    'squat',
  );

describe('lo que se oye', () => {
  it('cuenta solo las válidas', () => {
    const before = [call(null), call('short')];
    expect(hear({ calls: before }, { calls: [...before, call(null)] })).toEqual(
      {
        tone: 'tick',
        words: '2',
      },
    );
  });

  it('canta la falta y dice qué corregir', () => {
    expect(hear({}, { calls: [call('short')] })).toEqual({
      tone: 'rest',
      words: 'No rep. Baja más',
    });
  });

  it('en la última avisa que terminó', () => {
    const calls = [call(null)];
    expect(hear({}, { calls, done: true })).toEqual({
      tone: 'end',
      words: '1. Terminaste',
    });
  });

  it('dice cómo acomodarse, pero no habla durante el movimiento', () => {
    expect(hear({}, { cue: 'turnSideways' })?.words).toBe('Ponte de lado');
    expect(hear({ cue: 'ready' }, { cue: 'moving' })).toBeNull();
    expect(hear({}, { slow: true })).toBeNull();
  });
});
