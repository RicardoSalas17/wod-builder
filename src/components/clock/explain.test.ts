import { describe, expect, it } from 'vitest';

import { type ClockConfig, DEFAULT_CONFIGS } from '@/domain/clock';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { explainWod } from './explain';

const inSpanish = (config: ClockConfig, text = ''): string =>
  explainWod(config, text, es.clock, 'es');

describe('explainWod', () => {
  it.each([
    [
      '21-15-9\nThrusters\nPull-ups',
      'Haz 21 de cada ejercicio, luego 15 y 9, lo más rápido que puedas.',
    ],
    [
      '50-40-30-20-10\nSit-ups',
      'Haz 50 repeticiones, luego 40, 30, 20 y 10, lo más rápido que puedas.',
    ],
    [
      '5 rondas\nCorrer 400 m\n15 swings',
      'Haz la lista completa 5 veces, lo más rápido que puedas.',
    ],
    [
      'Remar 1,000 m\n30 pull-ups',
      'Haz la lista en orden, una sola vez, lo más rápido que puedas.',
    ],
    ['', 'Haz todo lo más rápido que puedas.'],
  ])('For Time: %j', (text, expected) => {
    expect(inSpanish(DEFAULT_CONFIGS.forTime, text)).toBe(expected);
  });

  it('avisa del tope', () => {
    expect(inSpanish({ kind: 'forTime', capSec: 720 })).toBe(
      'Haz todo lo más rápido que puedas. Tienes 12 minutos como máximo.',
    );
  });

  it('cuenta cómo van AMRAP, EMOM y Tabata', () => {
    expect(
      inSpanish(DEFAULT_CONFIGS.amrap, 'AMRAP 12\n6 burpees\n10 swings'),
    ).toBe('Repite la lista todas las veces que alcances en 12 minutos.');
    expect(
      inSpanish(DEFAULT_CONFIGS.emom, 'EMOM 10\n6 burpees\n10 swings'),
    ).toBe(
      'Cada minuto toca un ejercicio distinto: hazlo y descansa lo que sobre. Son 10 rondas.',
    );
    expect(inSpanish({ kind: 'emom', everySec: 90, rounds: 5 })).toBe(
      'Cada 1:30 minutos empieza una ronda: haz todo y descansa lo que sobre. Son 5 rondas.',
    );
    expect(inSpanish(DEFAULT_CONFIGS.tabata, 'Sentadillas\nPush-ups')).toBe(
      '20 segundos a tope y 10 segundos de descanso, 8 veces. Cambias de ejercicio en cada ronda.',
    );
  });

  it('funciona igual en inglés', () => {
    expect(
      explainWod(
        DEFAULT_CONFIGS.forTime,
        '21-15-9\nThrusters\nPull-ups',
        en.clock,
        'en',
      ),
    ).toBe('Do 21 of each movement, then 15 and 9, as fast as you can.');
  });
});
