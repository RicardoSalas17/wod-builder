import { describe, expect, it } from 'vitest';

import { JUDGE_COPY } from '../copy';
import { type Call, type Fault, startJudging } from '../rules/judge';
import type { View } from '../session';
import { announcementOf } from './announcer';

const call = (fault: Fault | null): Call => ({ atMs: 0, fault, farthest: 0 });

type Seen = Partial<Omit<View, 'state'>> & { calls?: Call[] };

const viewOf = ({ calls = [], ...view }: Seen): View => ({
  cue: 'start',
  slow: false,
  done: false,
  ...view,
  state: { ...startJudging(), calls },
});

const hear = (before: Seen, after: Seen) =>
  announcementOf(
    viewOf(before),
    viewOf({ ...before, ...after }),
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
