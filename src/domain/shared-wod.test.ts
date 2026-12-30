import { describe, expect, it } from 'vitest';

import { type ClockConfig, LIMITS } from './clock';
import {
  buildClock,
  MAX_TEXT,
  readWodLink,
  type SharedWod,
  writeWodHash,
} from './shared-wod';

const wod = (
  config: ClockConfig,
  extra: Partial<SharedWod> = {},
): SharedWod => ({
  name: 'Fran',
  text: '21-15-9\nThrusters\nPull-ups',
  config,
  ...extra,
});

describe('enlace con el WOD', () => {
  it.each<ClockConfig>([
    { kind: 'forTime', capSec: null },
    { kind: 'forTime', capSec: 600 },
    { kind: 'amrap', durationSec: 1200 },
    { kind: 'emom', everySec: 60, rounds: 12 },
    { kind: 'emom', everySec: 90, rounds: 8, alternate: true },
    { kind: 'emom', everySec: 60, rounds: 10, alternate: false },
    { kind: 'tabata', workSec: 20, restSec: 10, rounds: 8 },
  ])('va y vuelve igual: $kind', (config) => {
    expect(readWodLink(writeWodHash(wod(config)))).toEqual(wod(config));
  });

  it('conserva acentos, símbolos y renglones', () => {
    const original = wod(
      { kind: 'amrap', durationSec: 600 },
      { name: 'Más & más #1', text: '10 cal + remo\n50% de tu máximo\n5 – 5' },
    );
    expect(readWodLink(writeWodHash(original))).toEqual(original);
  });

  it('acepta el enlace completo y no solo el "#"', () => {
    const hash = writeWodHash(wod({ kind: 'amrap', durationSec: 600 }));
    expect(readWodLink(`https://example.com/es${hash}`)?.name).toBe('Fran');
  });

  it.each([
    'https://example.com/es',
    '#main-content',
    '#clock=otro',
    '#clock=amrap',
    '#clock=amrap&duration=10',
    '#clock=amrap&duration=1e3',
    '#clock=emom&rounds=9999',
    '#clock=forTime&cap=-60',
    `#clock=forTime&wod=${'a'.repeat(MAX_TEXT + 1)}`,
  ])('ignora lo que no es un WOD válido: %s', (link) => {
    expect(readWodLink(link)).toBeNull();
  });
});

describe('buildClock', () => {
  it('no inventa la duración de un AMRAP ni las rondas de un EMOM', () => {
    expect(buildClock({ kind: 'amrap' })).toMatchObject({
      ok: false,
      problem: { field: 'duration', reason: 'missing' },
    });
    expect(buildClock({ kind: 'emom' })).toMatchObject({
      ok: false,
      problem: { field: 'rounds', reason: 'missing' },
    });
  });

  it('usa el Tabata clásico y el EMOM de un minuto si no se dice otra cosa', () => {
    expect(buildClock({ kind: 'tabata' })).toEqual({
      ok: true,
      config: { kind: 'tabata', workSec: 20, restSec: 10, rounds: 8 },
    });
    expect(buildClock({ kind: 'emom', rounds: 10 })).toEqual({
      ok: true,
      config: { kind: 'emom', everySec: 60, rounds: 10 },
    });
  });

  it('dice los límites cuando un valor se pasa', () => {
    const [min, max] = LIMITS.tabata.work;
    expect(buildClock({ kind: 'tabata', work: max + 1 })).toEqual({
      ok: false,
      problem: { field: 'work', reason: 'range', min, max },
    });
  });
});
