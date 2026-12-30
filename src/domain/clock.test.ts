import { describe, expect, it } from 'vitest';

import {
  type ClockConfig,
  formatClock,
  listCues,
  PREP_MS,
  readClock,
  totalMs,
} from './clock';

const amrap: ClockConfig = { kind: 'amrap', durationSec: 720 };
const emom: ClockConfig = { kind: 'emom', everySec: 60, rounds: 10 };
const tabata: ClockConfig = {
  kind: 'tabata',
  workSec: 20,
  restSec: 10,
  rounds: 8,
};
const forTime: ClockConfig = { kind: 'forTime', capSec: null };
const capped: ClockConfig = { kind: 'forTime', capSec: 900 };

describe('readClock', () => {
  it('cuenta 10 a 1 en la preparación', () => {
    expect(readClock(amrap, -PREP_MS)).toMatchObject({
      phase: 'prep',
      seconds: 10,
    });
    expect(readClock(amrap, -1).seconds).toBe(1);
  });

  it('AMRAP baja, sostiene el primer segundo y termina exacto en cero', () => {
    expect(readClock(amrap, 0).seconds).toBe(720);
    expect(readClock(amrap, 1).seconds).toBe(720);
    expect(readClock(amrap, 1000).seconds).toBe(719);
    expect(readClock(amrap, 719_999)).toMatchObject({
      phase: 'work',
      seconds: 1,
    });
    expect(readClock(amrap, 720_000)).toMatchObject({
      phase: 'done',
      seconds: 0,
    });
  });

  it('For Time sube y no termina solo si no hay tope', () => {
    expect(readClock(forTime, 999).seconds).toBe(0);
    expect(readClock(forTime, 272_500)).toMatchObject({
      phase: 'work',
      seconds: 272,
    });
    expect(readClock(forTime, 10 * 3_600_000).phase).toBe('work');
  });

  it('For Time se detiene en el tope', () => {
    expect(readClock(capped, 899_999)).toMatchObject({
      phase: 'work',
      seconds: 899,
    });
    expect(readClock(capped, 950_000)).toMatchObject({
      phase: 'done',
      seconds: 900,
    });
  });

  it('EMOM reinicia cada minuto y sube de ronda en el borde', () => {
    expect(readClock(emom, 59_999)).toMatchObject({ round: 1, seconds: 1 });
    expect(readClock(emom, 60_000)).toMatchObject({ round: 2, seconds: 60 });
    expect(readClock(emom, 599_999)).toMatchObject({ round: 10, seconds: 1 });
    expect(readClock(emom, 600_000).phase).toBe('done');
  });

  it('Tabata alterna 20 de trabajo y 10 de descanso', () => {
    expect(readClock(tabata, 0)).toMatchObject({
      phase: 'work',
      seconds: 20,
      round: 1,
    });
    expect(readClock(tabata, 20_000)).toMatchObject({
      phase: 'rest',
      seconds: 10,
      round: 1,
    });
    expect(readClock(tabata, 30_000)).toMatchObject({
      phase: 'work',
      seconds: 20,
      round: 2,
    });
    expect(readClock(tabata, 240_000).phase).toBe('done');
  });

  it('acepta saltos grandes de tiempo, como al despertar el celular', () => {
    expect(readClock(emom, 7 * 60_000 + 12_345)).toMatchObject({
      round: 8,
      seconds: 48,
    });
    expect(readClock(amrap, 99_999_999).phase).toBe('done');
  });

  it('la banda siempre queda entre 0 y 1', () => {
    for (const config of [amrap, emom, tabata, forTime, capped]) {
      for (let ms = -PREP_MS; ms <= 1_000_000; ms += 777) {
        const { fill } = readClock(config, ms);
        expect(fill).toBeGreaterThanOrEqual(0);
        expect(fill).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('totalMs', () => {
  it('suma lo que dura cada reloj', () => {
    expect(totalMs(tabata)).toBe(240_000);
    expect(totalMs(emom)).toBe(600_000);
    expect(totalMs(forTime)).toBeNull();
  });
});

describe('listCues', () => {
  it('avisa 3, 2, 1 y arranque', () => {
    expect(listCues(forTime)).toEqual([
      { atMs: -3000, kind: 'tick' },
      { atMs: -2000, kind: 'tick' },
      { atMs: -1000, kind: 'tick' },
      { atMs: 0, kind: 'go' },
    ]);
  });

  it('cada sonido cae justo donde cambia lo que marca el reloj', () => {
    for (const config of [emom, tabata]) {
      for (const cue of listCues(config)) {
        if (cue.kind === 'go' && cue.atMs > 0) {
          expect(readClock(config, cue.atMs - 1).seconds).toBe(1);
          expect(readClock(config, cue.atMs).phase).toBe('work');
        }
        if (cue.kind === 'rest') {
          expect(readClock(config, cue.atMs).phase).toBe('rest');
        }
        if (cue.kind === 'end') {
          expect(readClock(config, cue.atMs).phase).toBe('done');
        }
      }
    }
  });

  it('en EMOM hay un arranque por ronda y un solo final', () => {
    const kinds = listCues(emom).map((cue) => cue.kind);
    expect(kinds.filter((kind) => kind === 'go')).toHaveLength(10);
    expect(kinds.filter((kind) => kind === 'end')).toHaveLength(1);
  });

  it('con descansos muy cortos no encima avisos sobre el trabajo', () => {
    const short: ClockConfig = {
      kind: 'tabata',
      workSec: 20,
      restSec: 2,
      rounds: 3,
    };
    const ticks = listCues(short).filter(
      (cue) => cue.kind === 'tick' && cue.atMs > 0,
    );
    for (const tick of ticks) {
      expect(readClock(short, tick.atMs).phase).toBe('rest');
    }
  });
});

describe('formatClock', () => {
  it('escribe minutos y horas', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(272)).toBe('4:32');
    expect(formatClock(3725)).toBe('1:02:05');
  });
});
