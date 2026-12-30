import { describe, expect, it } from 'vitest';

import { BENCHMARKS } from './benchmarks';
import { DEFAULT_CONFIGS } from './clock';
import { planTurns, turnAt, turnsOf } from './turns-plan';

const minute = { everySec: 60 };

const sequence = (
  text: string,
  rounds: number,
  options: { everySec: number; alternate?: boolean } = minute,
): (string | null)[] => {
  const plan = planTurns(text, options);
  return Array.from(
    { length: rounds },
    (_, index) => turnAt(plan, index + 1)?.lines.join(' + ') ?? null,
  );
};

describe('planTurns', () => {
  it('va por turnos cuando hay un ejercicio por renglón', () => {
    expect(sequence('EMOM 12\n10 burpees\n15 swings\nCorrer 200 m', 5)).toEqual(
      ['10 burpees', '15 swings', 'Correr 200 m', '10 burpees', '15 swings'],
    );
  });

  it.each([
    ['Min 1: 10 burpees\nMin 2: 15 swings'],
    ['Minuto 1 - 10 burpees\nMinuto 2 - 15 swings'],
    ['Minute 1 10 burpees\nMinute 2 15 swings'],
    ['EMOM 10\nMin. 1.- 10 burpees\nMin. 2.- 15 swings'],
    ['1) 10 burpees\n2) 15 swings'],
    ['1.- 10 burpees\n2.- 15 swings'],
    ['A. 10 burpees\nB. 15 swings'],
    ['Impar: 10 burpees\nPar: 15 swings'],
    ['Minutos impares: 10 burpees\nMinutos pares: 15 swings'],
    ['Odd: 10 burpees\nEven: 15 swings'],
    ['- 10 burpees\n- 15 swings'],
    ['EMOM 10: 10 burpees\n15 swings'],
  ])('entiende %j', (text) => {
    expect(sequence(text, 4)).toEqual([
      '10 burpees',
      '15 swings',
      '10 burpees',
      '15 swings',
    ]);
  });

  it('respeta el minuto escrito aunque venga en desorden', () => {
    expect(sequence('Par: remo\nImpar: burpees', 3)).toEqual([
      'burpees',
      'remo',
      'burpees',
    ]);
  });

  it('entiende rangos y listas de minutos', () => {
    expect(sequence('Min 1-2: remo\nMin 3: burpees', 6)).toEqual([
      'remo',
      'remo',
      'burpees',
      'remo',
      'remo',
      'burpees',
    ]);
    expect(sequence('Min 1 y 3: remo\nMin 2, 4: burpees', 4)).toEqual([
      'remo',
      'burpees',
      'remo',
      'burpees',
    ]);
  });

  it('junta los renglones que van bajo la misma etiqueta', () => {
    expect(sequence('Min 1:\n5 pull-ups\n5 push-ups\nMin 2: 200 m', 2)).toEqual(
      ['5 pull-ups + 5 push-ups', '200 m'],
    );
  });

  it('no resalta nada en un minuto que el WOD deja libre', () => {
    expect(sequence('Min 1: remo\nMin 3: burpees', 4)).toEqual([
      'remo',
      null,
      'burpees',
      'remo',
    ]);
  });

  it('reconoce los minutos de descanso', () => {
    const plan = planTurns('Min 1: remo\nMin 2: descanso', minute);
    expect(plan.turns.map((turn) => turn.rest)).toEqual([false, true]);
    expect(turnAt(planTurns('Remo\nRest', minute), 2)?.rest).toBe(true);
  });

  it('deja todo junto en Chelsea', () => {
    const chelsea = BENCHMARKS.find(({ id }) => id === 'chelsea');
    for (const text of Object.values(chelsea?.text ?? {})) {
      expect(planTurns(text, minute).alternates).toBe(false);
    }
  });

  it('en intervalos largos propone la serie completa', () => {
    const text = 'E2MOM x 5\n3 cleans\n5 burpees';
    expect(planTurns(text, { everySec: 120 }).alternates).toBe(false);
    expect(planTurns(`${text}\nAlternando`, { everySec: 120 }).alternates).toBe(
      true,
    );
  });

  it('lo que se elige a mano manda sobre lo que se dedujo', () => {
    const text = 'EMOM 10\n3 cleans\n5 burpees';
    expect(planTurns(text, { ...minute, alternate: false }).alternates).toBe(
      false,
    );
    expect(
      sequence('Cada minuto:\na\nb', 2, { ...minute, alternate: true }),
    ).toEqual(['a', 'b']);
  });

  it('solo pregunta cuando el texto no lo aclara', () => {
    expect(planTurns('EMOM 10\n3 cleans\n5 burpees', minute).ambiguous).toBe(
      true,
    );
    expect(planTurns('Min 1: a\nMin 2: b', minute).ambiguous).toBe(false);
    expect(planTurns('EMOM 10\n3 cleans', minute).ambiguous).toBe(false);
    expect(planTurns('', minute)).toMatchObject({
      alternates: false,
      ambiguous: false,
    });
  });

  it('no toma encabezados ni notas como ejercicio', () => {
    const plan = planTurns(
      'EMOM 12 min\nAlternando:\n10 burpees\n15 swings\nNota: escalar peso',
      minute,
    );
    expect(plan.turns).toHaveLength(2);
    expect(plan.notes).toEqual([
      'EMOM 12 min',
      'Alternando:',
      'Nota: escalar peso',
    ]);
  });

  it.each([
    ['Tabata\nSentadillas\nPush-ups'],
    ['Tabata: Sentadillas\nPush-ups'],
    ['Tabata 8 rondas\n20/10\nSentadillas\nPush-ups'],
    ['Tabata sentadillas\nTabata push-ups'],
  ])('en Tabata cambia de ejercicio cada ronda: %j', (text) => {
    const plan = turnsOf(DEFAULT_CONFIGS.tabata, text);
    expect(
      [1, 2, 3].map((round) =>
        plan ? turnAt(plan, round)?.lines[0].toLowerCase() : null,
      ),
    ).toEqual(['sentadillas', 'push-ups', 'sentadillas']);
  });

  it('un Tabata de un solo ejercicio no tiene turnos', () => {
    const plan = turnsOf(DEFAULT_CONFIGS.tabata, 'Tabata\nHollow rocks');
    expect(plan?.alternates).toBe(false);
    expect(turnsOf(DEFAULT_CONFIGS.amrap, 'a\nb')).toBeNull();
  });

  it('no confunde medidas con numeración', () => {
    expect(sequence('1.5 pood swings\n2 rope climbs', 2)).toEqual([
      '1.5 pood swings',
      '2 rope climbs',
    ]);
  });
});
