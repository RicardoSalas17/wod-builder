import { describe, expect, it } from 'vitest';

import { detectClock } from './detect-clock';

const amrap = (minutes: number) => ({
  kind: 'amrap',
  durationSec: minutes * 60,
});
const emom = (everySec: number, rounds: number) => ({
  kind: 'emom',
  everySec,
  rounds,
});

describe('detectClock', () => {
  it('reconoce escaleras de repeticiones como For Time', () => {
    const forTime = { kind: 'forTime', capSec: null };
    expect(detectClock('50-40-30-20-10\nSit-ups')).toEqual(forTime);
    expect(detectClock('1-2-3-4-5\nBurpees')).toEqual(forTime);
    expect(detectClock('Back squat\n5-5-5-5-5')).toBeNull();
  });

  it('no toma una lista numerada como duración del EMOM', () => {
    expect(detectClock('EMOM\n1. burpees\n2. remo')).toEqual(emom(60, 10));
    expect(detectClock('EMOM\n1: burpees\n2: remo')).toEqual(emom(60, 10));
  });

  it.each([
    ['AMRAP 12', amrap(12)],
    ['AMRAP 20 min\n5 pull-ups\n10 push-ups', amrap(20)],
    ["20' AMRAP", amrap(20)],
    ['12 min AMRAP:\n6 burpees', amrap(12)],
    ['AMRAP de 7 minutos', amrap(7)],
    ['20-minute AMRAP', amrap(20)],
    ['amrap 12:00', amrap(12)],
  ])('AMRAP: %s', (text, expected) => {
    expect(detectClock(text)).toEqual(expected);
  });

  it('no confunde repeticiones con minutos', () => {
    expect(detectClock('AMRAP\n5 pull-ups\n10 push-ups')).toEqual(amrap(12));
    expect(detectClock('AMRAP 5 pull-ups')).toEqual(amrap(12));
  });

  it.each([
    ['EMOM 10', emom(60, 10)],
    ['EMOM 10 min\n5 power cleans', emom(60, 10)],
    ['10 min EMOM', emom(60, 10)],
    ['E2MOM 10', emom(120, 5)],
    ['E2MOM x 5', emom(120, 5)],
    ['Cada 2:00 x 5\n3 back squats', emom(120, 5)],
    ['every 90 s x 8', emom(90, 8)],
    ['cada 3 min x 4', emom(180, 4)],
  ])('EMOM: %s', (text, expected) => {
    expect(detectClock(text)).toEqual(expected);
  });

  it.each([
    ['For time:\n50 burpees', null],
    ['21-15-9\nThrusters 95/65 lb', null],
    ['3 RFT, tope 15', 900],
    ['Por tiempo\nTope: 12 min', 720],
    ['For time, time cap 8:30', 510],
    ['15 min cap', 900],
  ])('For Time: %s', (text, capSec) => {
    expect(detectClock(text)).toEqual({ kind: 'forTime', capSec });
  });

  it('Tabata usa 20/10 y respeta las rondas escritas', () => {
    expect(detectClock('Tabata sentadillas')).toMatchObject({ rounds: 8 });
    expect(detectClock('Tabata 6 rondas')).toMatchObject({ rounds: 6 });
  });

  it('si no hay pista clara, no propone nada', () => {
    expect(detectClock('')).toBeNull();
    expect(detectClock('Back squat 5x5')).toBeNull();
    expect(detectClock('Thrusters 95/65 lb')).toBeNull();
  });
});
