import type { ClockConfig } from './clock';

/*
  Clásicos de CrossFit. Repeticiones y cargas de la lista publicada en
  CrossFit Journal ("The Girls", 2003 y 2004) y crossfit.com. Donde la fuente
  solo da la carga masculina, se escribe tal cual en vez de inventar la otra.
*/
export type Benchmark = {
  id: string;
  name: string;
  text: { es: string; en: string };
  config: ClockConfig;
};

const forTime: ClockConfig = { kind: 'forTime', capSec: null };

export const BENCHMARKS: readonly Benchmark[] = [
  {
    id: 'fran',
    name: 'Fran',
    text: {
      es: '21-15-9\nThrusters 95/65 lb\nPull-ups',
      en: '21-15-9\nThrusters 95/65 lb\nPull-ups',
    },
    config: forTime,
  },
  {
    id: 'cindy',
    name: 'Cindy',
    text: {
      es: '5 pull-ups\n10 push-ups\n15 sentadillas',
      en: '5 pull-ups\n10 push-ups\n15 air squats',
    },
    config: { kind: 'amrap', durationSec: 20 * 60 },
  },
  {
    id: 'grace',
    name: 'Grace',
    text: {
      es: '30 clean and jerks 135/95 lb',
      en: '30 clean and jerks 135/95 lb',
    },
    config: forTime,
  },
  {
    id: 'helen',
    name: 'Helen',
    text: {
      es: '3 rondas\nCorrer 400 m\n21 kettlebell swings 24 kg\n12 pull-ups',
      en: '3 rounds\n400 m run\n21 kettlebell swings 24 kg\n12 pull-ups',
    },
    config: forTime,
  },
  {
    id: 'chelsea',
    name: 'Chelsea',
    text: {
      es: 'Cada minuto:\n5 pull-ups\n10 push-ups\n15 sentadillas',
      en: 'Every minute:\n5 pull-ups\n10 push-ups\n15 air squats',
    },
    config: { kind: 'emom', everySec: 60, rounds: 30 },
  },
  {
    id: 'annie',
    name: 'Annie',
    text: {
      es: '50-40-30-20-10\nDouble-unders\nSit-ups',
      en: '50-40-30-20-10\nDouble-unders\nSit-ups',
    },
    config: forTime,
  },
  {
    id: 'karen',
    name: 'Karen',
    text: { es: '150 wall balls 20 lb', en: '150 wall balls 20 lb' },
    config: forTime,
  },
  {
    id: 'jackie',
    name: 'Jackie',
    text: {
      es: 'Remar 1,000 m\n50 thrusters 45 lb\n30 pull-ups',
      en: '1,000 m row\n50 thrusters 45 lb\n30 pull-ups',
    },
    config: forTime,
  },
];
