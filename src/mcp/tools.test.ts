import { describe, expect, it } from 'vitest';

import { readWodLink } from '@/domain/shared-wod';

import { readLink, readLinkInput, showClock, showClockInput } from './tools';

const ORIGIN = 'https://example.com';

const show = (input: Record<string, unknown>) =>
  showClock(showClockInput.parse({ language: 'es', ...input }), ORIGIN);

const textOf = (result: ReturnType<typeof showClock>): string => {
  const [first] = result.content;
  return first.type === 'text' ? first.text : '';
};

const linkOf = (result: ReturnType<typeof showClock>): string =>
  (result.structuredContent as { link: string }).link;

describe('show_workout_clock', () => {
  it('regresa un enlace con el mismo WOD', () => {
    const result = show({
      name: 'Mancuernas',
      workout: '1) 12 thrusters\n2) 10 burpees',
      clock: 'emom',
      rounds: 12,
    });
    const link = linkOf(result);

    expect(link.startsWith(`${ORIGIN}/es#`)).toBe(true);
    expect(readWodLink(link)).toEqual({
      name: 'Mancuernas',
      text: '1) 12 thrusters\n2) 10 burpees',
      config: { kind: 'emom', everySec: 60, rounds: 12 },
    });
  });

  it('le dice al asistente cómo se entendió, en el idioma de la persona', () => {
    const workout = '21-15-9\nThrusters\nPull-ups';
    expect(textOf(show({ workout, clock: 'forTime' }))).toContain(
      'Haz 21 de cada ejercicio, luego 15 y 9',
    );
    expect(
      textOf(show({ language: 'en', workout, clock: 'forTime' })),
    ).toContain('Do 21 of each movement');
  });

  it('pide la duración con el nombre que conoce el asistente', () => {
    const result = show({ workout: '10 burpees', clock: 'amrap' });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('duration_seconds is required');
  });

  it.each([
    { workout: '', clock: 'forTime' },
    { workout: 'a'.repeat(161), clock: 'forTime' },
    { workout: 'burpees', clock: 'chipper' },
    { workout: 'burpees', clock: 'forTime', language: 'fr' },
  ])('rechaza lo que no es un WOD: %o', (input) => {
    const parsed = showClockInput.safeParse({ language: 'es', ...input });
    expect(parsed.success).toBe(false);
  });
});

describe('read_workout_link', () => {
  it('lee lo que armó otro asistente', () => {
    const made = show({
      workout: '5 pull-ups',
      clock: 'amrap',
      duration_seconds: 600,
    });
    const read = readLink(
      readLinkInput.parse({
        language: 'en',
        link: linkOf(made),
      }),
    );
    expect(read.structuredContent).toEqual({
      name: '',
      workout: '5 pull-ups',
      clock: { kind: 'amrap', durationSec: 600 },
    });
  });

  it('avisa si el enlace no trae un WOD', () => {
    expect(readLink({ language: 'es', link: ORIGIN }).isError).toBe(true);
  });
});
