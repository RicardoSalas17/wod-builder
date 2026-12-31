import { describe, expect, it } from 'vitest';

import type { View } from '../session';
import { type Coaching, startCoaching, TECHNIQUES } from './coach';
import { COACH_COPY } from './copy';
import { reportOn } from './report';
import type { Check, Review } from './technique';
import { setMessage } from './voice/messages';
import { announcementOf, measureOf, progressOf, summaryOf } from './words';

const copy = COACH_COPY.es;

const squat = (depth: number, chest = 20): Review => ({
  atMs: 0,
  checks: [
    { point: 'chest', ok: chest < 47, value: chest },
    { point: 'depth', ok: depth >= -2, value: depth },
  ],
});

const viewOf = (reviews: Review[], done = false): View<Coaching> => ({
  cue: 'moving',
  slow: false,
  done,
  state: { ...startCoaching(), reviews },
});

const heard = (reviews: Review[], done = false) =>
  announcementOf(
    TECHNIQUES.squat,
    viewOf(reviews.slice(0, -1)),
    viewOf(reviews, done),
    copy,
  );

describe('lo que se oye', () => {
  it('dice el número y una sola cosa', () => {
    expect(heard([squat(12)])?.words).toBe('1. Bien');
    expect(heard([squat(-20)])?.words).toBe('1. Baja más');
  });

  it('cambia las palabras si no bastó, y lo celebra cuando sale', () => {
    const tries = [squat(-20), squat(-20), squat(4)];
    expect(heard(tries.slice(0, 2))?.words).toBe('2. Siéntate más abajo');
    expect(heard(tries)?.words).toBe('3. Eso, así de abajo');
  });

  it('dice si va mejor', () => {
    expect(heard([squat(-20), squat(-10)])?.words).toBe(
      '2. Vas mejor. Baja más',
    );
  });

  it('el final suena distinto', () => {
    expect(heard([squat(12)])?.tone).toBe('tick');
    expect(heard([squat(12)], true)?.tone).toBe('end');
  });

  it('se calla si no hay repetición nueva', () => {
    const same = viewOf([squat(12)]);
    expect(announcementOf(TECHNIQUES.squat, same, same, copy)).toBeNull();
  });
});

describe('las medidas en palabras', () => {
  const depth = (value: number): Check => ({
    point: 'depth',
    ok: value >= -2,
    value,
  });

  it('cuenta la profundidad desde la rodilla', () => {
    expect(measureOf(depth(-24), copy)).toBe(
      'cadera 24 cm arriba de la rodilla',
    );
    expect(measureOf(depth(12), copy)).toBe('cadera 12 cm abajo de la rodilla');
  });

  it('no presume una precisión que no tiene', () => {
    for (const value of [-2, 0, 2]) {
      expect(measureOf(depth(value), copy)).toBe(
        'cadera a la altura de la rodilla',
      );
    }
  });
});

describe('el resumen', () => {
  const reviews = [squat(-20), squat(-6), squat(10)];
  const report = reportOn(TECHNIQUES.squat, reviews);

  it('nombra lo que corregir y en cuántas', () => {
    expect(summaryOf(report, reviews, copy)).toEqual({
      title: 'Baja un poco más',
      note: 'En 2 de 3 la cadera no bajó de la rodilla. En la más corta faltaron 20 cm.',
    });
  });

  it('compara con la serie anterior lo que se corrigió en ella', () => {
    const now = reportOn(TECHNIQUES.squat, [squat(5), squat(8)]);
    expect(progressOf(now, report, copy)).toBe(
      'En la serie pasada te salió en 1 de 3; en esta, en 2 de 2.',
    );
    expect(progressOf(now, null, copy)).toBeNull();
  });

  it('al coach le llegan las mismas palabras y medidas que a la pantalla', () => {
    const message = setMessage(
      { movement: 'squat', reviews, report, previous: null },
      copy,
      'es',
    );
    const { title, note } = summaryOf(report, reviews, copy);
    expect(message).toContain(`[serie] Sentadilla. ${title}. ${note}`);
    expect(message).toContain('Cómo practicarlo: Siéntate en una caja.');
    expect(message).toContain(
      'Repetición 1. Torso: Bien, 20° de inclinación. ' +
        'Profundidad: Corrige, cadera 20 cm arriba de la rodilla.',
    );
  });

  it('una que no se midió no se inventa', () => {
    const unseen: Review = { atMs: 0, checks: [] };
    const message = setMessage(
      {
        movement: 'squat',
        reviews: [unseen],
        report: reportOn(TECHNIQUES.squat, [unseen]),
        previous: null,
      },
      copy,
      'es',
    );
    expect(message).toContain('Repetición 1. No la alcancé a medir.');
  });
});

describe('los dos idiomas', () => {
  it('tienen los mismos textos', () => {
    const shape = (value: unknown): unknown =>
      value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value).map(([key, inner]) => [key, shape(inner)]),
          )
        : typeof value;
    expect(shape(COACH_COPY.en)).toEqual(shape(COACH_COPY.es));
  });
});
