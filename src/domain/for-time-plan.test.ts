import { describe, expect, it } from 'vitest';

import { BENCHMARKS } from './benchmarks';
import { planForTime } from './for-time-plan';

const labels = (text: string) =>
  planForTime(text)?.sets.map(({ label }) => label);
const lines = (text: string, set: number) => planForTime(text)?.sets[set].lines;

describe('planForTime', () => {
  it('pone las repeticiones de cada serie', () => {
    const text = '21-15-9\nThrusters 95/65 lb\nPull-ups';
    expect(labels(text)).toEqual(['21', '15', '9']);
    expect(lines(text, 0)).toEqual(['21 thrusters 95/65 lb', '21 pull-ups']);
    expect(lines(text, 2)).toEqual(['9 thrusters 95/65 lb', '9 pull-ups']);
    expect(planForTime(text)).toMatchObject({ kind: 'scheme', uniform: true });
  });

  it.each([
    ['For time: 21-15-9\nThrusters\nPull-ups'],
    ['For time, tope 12\n21-15-9 reps de:\nThrusters\nPull-ups'],
    ['21 - 15 - 9 for time\nThrusters\nPull-ups'],
    ['21-15-9 thrusters\n21-15-9 pull-ups'],
    ['3 rondas\n21-15-9 thrusters\n21-15-9 pull-ups'],
  ])('entiende %j', (text) => {
    expect(labels(text)).toEqual(['21', '15', '9']);
    expect(lines(text, 1)).toEqual(['15 thrusters', '15 pull-ups']);
  });

  it('no multiplica distancias ni cantidades fijas', () => {
    const text = '21-15-9\nDB snatch\nCorrer 200 m\n5 burpees';
    expect(lines(text, 1)).toEqual([
      '15 DB snatch',
      'Correr 200 m',
      '5 burpees',
    ]);
    expect(planForTime(text)?.uniform).toBe(false);
  });

  it('acepta un esquema distinto por ejercicio', () => {
    const text = '21-15-9 thrusters\n15-12-9 pull-ups';
    expect(lines(text, 1)).toEqual(['15 thrusters', '12 pull-ups']);
    expect(labels(text)).toEqual(['', '', '']);
  });

  it.each([
    ['5 rondas\nCorrer 400 m\n15 swings', 5],
    ['5 rondas for time, tope 20\nCorrer 400 m\n15 swings', 5],
    ['3 RFT:\nCorrer 400 m\n15 swings', 3],
    ['For time: 4 rounds of:\nCorrer 400 m\n15 swings', 4],
  ])('cuenta las rondas de %j', (text, rounds) => {
    const plan = planForTime(text);
    expect(plan?.kind).toBe('rounds');
    expect(plan?.sets).toHaveLength(rounds);
    expect(plan?.sets[0].lines).toEqual(['Correr 400 m', '15 swings']);
  });

  it('recorre en orden una lista que se hace una vez', () => {
    const text = 'For time\nRemar 1,000 m\n50 thrusters 45 lb\n30 pull-ups';
    expect(planForTime(text)?.kind).toBe('list');
    expect(labels(text)).toEqual([
      'Remar 1,000 m',
      '50 thrusters 45 lb',
      '30 pull-ups',
    ]);
    expect(labels('1) 50 thrusters\n2) 30 pull-ups')).toEqual([
      '50 thrusters',
      '30 pull-ups',
    ]);
  });

  it.each([
    ['', 'texto vacío'],
    ['30 clean and jerks', 'un solo ejercicio'],
    ['Thrusters\nPull-ups', 'sin cantidades'],
    ['800 m run\n3 rondas\n10 burpees\n800 m run', 'bloques mezclados'],
    ['21-15-9\nThrusters\n15-12-9\nPull-ups', 'dos esquemas seguidos'],
    ['21-15-9 thrusters\n10-5-3-1 pull-ups', 'esquemas que no cuadran'],
    ['21-15-9', 'esquema sin ejercicios'],
  ])('no adivina con %j (%s)', (text) => {
    expect(planForTime(text)).toBeNull();
  });

  it('entiende los clásicos For Time', () => {
    const kinds = BENCHMARKS.filter(
      ({ config }) => config.kind === 'forTime',
    ).map(({ id, text }) =>
      [id, planForTime(text.es)?.kind, planForTime(text.en)?.kind].join(' '),
    );
    expect(kinds).toEqual([
      'fran scheme scheme',
      'grace  ',
      'helen rounds rounds',
      'annie scheme scheme',
      'karen  ',
      'jackie list list',
    ]);
  });
});
