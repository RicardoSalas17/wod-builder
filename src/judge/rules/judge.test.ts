import { describe, expect, it } from 'vitest';

import { RECORDINGS } from '../recordings';
import { poseOf, type Recording, timeOf } from '../recordings/recording';
import { countValid, type Judging, startJudging, watch } from './judge';
import { type Look, type Movement, type Reading, unseen } from './movement';
import { press } from './press';
import { squat } from './squat';

const calls = ({ calls }: Judging): string[] =>
  calls.map(({ fault }) => fault ?? 'rep');

const judge = (recording: Recording, frames = recording.frames): string[] => {
  const movement = recording.movement === 'squat' ? squat : press;
  return calls(
    frames.reduce((state, frame) => {
      const pose = poseOf(recording, frame);
      const look = pose ? movement.look(pose) : unseen('nobody');
      return watch(movement, state, look, timeOf(frame));
    }, startJudging()),
  );
};

describe.each(Object.entries(RECORDINGS))('gente real: %s', (_, load) => {
  it('canta lo que cantaría un juez viendo el video', async () => {
    const recording = await load();
    expect(judge(recording)).toEqual(recording.expected);
  });

  it('decide lo mismo en un equipo lento, a 5 cuadros por segundo', async () => {
    const recording = await load();
    // Desde cada posible primer cuadro: no debe depender de la suerte del muestreo.
    for (const shift of [0, 1, 2]) {
      const some = recording.frames.filter((_, i) => i % 3 === shift);
      expect(judge(recording, some)).toEqual(recording.expected);
    }
  });
});

/** Un movimiento inventado que va de 0 a 1, para probar al juez sin cuerpos. */
const LIFT: Movement = {
  id: 'squat',
  look: () => unseen('nobody'),
  begins: 0.3,
  turns: 0.2,
  countsAt: 'start',
};

const at = (travel: number, more: Partial<Reading> = {}): Look => ({
  problem: null,
  reading: {
    travel,
    atStart: travel < 0.1,
    atStandard: travel >= 0.9,
    fits: true,
    ...more,
  },
});

const EVERY_MS = 100;

const run = (looks: Look[], movement: Movement = LIFT): Judging =>
  looks.reduce(
    (state, look, index) => watch(movement, state, look, index * EVERY_MS),
    startJudging(),
  );

const still = (count = 5): Look[] => Array.from({ length: count }, () => at(0));
const path = (...travels: number[]): Look[] => travels.map((t) => at(t));

const FULL = path(0.4, 0.8, 1, 0.8, 0.4, 0);
const SHORT = path(0.4, 0.7, 0.6, 0.4, 0);

describe('una repetición', () => {
  it('vale al volver al inicio', () => {
    expect(calls(run([...still(), ...FULL.slice(0, -1)]))).toEqual([]);
    expect(calls(run([...still(), ...FULL]))).toEqual(['rep']);
  });

  it('en un press vale al llegar arriba, sin esperar la bajada', () => {
    const lift: Movement = { ...LIFT, countsAt: 'standard' };
    expect(calls(run([...still(), ...path(0.4, 0.8, 1)], lift))).toEqual([
      'rep',
    ]);
    expect(calls(run([...still(), ...FULL], lift))).toEqual(['rep']);
  });

  it('no vale si se regresa antes de llegar, y se canta al ir terminando', () => {
    const early = path(0.4, 0.7, 0.45);
    expect(calls(run([...still(), ...early]))).toEqual([]);
    expect(calls(run([...still(), ...early, ...path(0.25, 0.2)]))).toEqual([
      'short',
    ]);
    expect(calls(run([...still(), ...SHORT]))).toEqual(['short']);
  });

  it('una bajada, una decisión, aunque los puntos brinquen en el fondo', () => {
    // El 0.2 suelto es una rodilla mal puesta: parece que ya subió, pero dura un cuadro.
    const shallow = path(0.4, 0.8, 0.45, 0.8, 0.2, 0.75, 0.5, 0.2, 0);
    expect(calls(run([...still(), ...shallow]))).toEqual(['short']);
    const deep = path(0.4, 1, 0.5, 0.9, 0.2, 1, 0.6, 0.2, 0);
    expect(calls(run([...still(), ...deep]))).toEqual(['rep']);
  });

  it('un brinco al ir terminando no es volver a empezar', () => {
    // El 0.45 suelto: la cadera mal puesta en un cuadro, ya casi de pie.
    const deep = path(0.4, 1, 0.5, 0.2, 0.15, 0.45, 0.15, 0);
    expect(calls(run([...still(), ...deep]))).toEqual(['rep']);
    const shallow = path(0.4, 0.7, 0.5, 0.2, 0.15, 0.45, 0.15, 0);
    expect(calls(run([...still(), ...shallow]))).toEqual(['short']);
  });

  it('no vale si empieza la siguiente sin terminar esta', () => {
    const twice = path(0.4, 1, 0.5, 0.3, 0.2, 0.6, 1, 0.5, 0);
    expect(calls(run([...still(), ...twice]))).toEqual(['unfinished', 'rep']);
  });

  it('en un press sin bajar del todo, la siguiente nace mal', () => {
    const lift: Movement = { ...LIFT, countsAt: 'standard' };
    const twice = [...path(0.4, 1, 0.6, 0.4, 0.7, 1, 0.5, 0), ...FULL];
    expect(calls(run([...still(), ...twice], lift))).toEqual([
      'rep',
      'unfinished',
      'rep',
    ]);
  });

  it('si la medida tiembla mientras cumple el estándar, no volvió a empezar', () => {
    const lift: Movement = { ...LIFT, countsAt: 'standard' };
    const shaky = path(0.4, 1.4, 1, 1.4, 1.1, 1.5, 0.5, 0);
    expect(calls(run([...still(), ...shaky], lift))).toEqual(['rep']);
    expect(calls(run([...still(), ...shaky]))).toEqual(['rep']);
  });

  it('dudar o rebotar a medio camino no la parte en dos', () => {
    const hesitant = path(0.4, 0.6, 0.5, 0.8, 1, 0.9, 1, 0.5, 0);
    expect(calls(run([...still(), ...hesitant]))).toEqual(['rep']);
  });
});

describe('lo que no se juzga', () => {
  it('otro movimiento se ignora en vez de cantarse mal', () => {
    const swing = path(0.4, 0.7, 0.4, 0).map((look) =>
      look.reading ? at(look.reading.travel, { fits: false }) : look,
    );
    expect(calls(run([...still(), ...swing]))).toEqual([]);
  });

  it('nada cuenta hasta verlo quieto en la posición inicial', () => {
    expect(calls(run([at(0), ...FULL]))).toEqual([]);
    expect(run(still()).phase).toBe('ready');
  });

  it('un parpadeo del modelo no arruina la repetición', () => {
    const blink = [...FULL];
    blink.splice(2, 0, unseen('nobody'), unseen('nobody'));
    const state = run([...still(), ...blink]);
    expect(calls(state)).toEqual(['rep']);
    expect(state.problem).toBeNull();
  });

  it('si deja de verlo, avisa y esa repetición no se decide', () => {
    const gone = Array.from({ length: 7 }, () => unseen('cutOff'));
    const half = [...still(), ...path(0.4, 0.7), ...gone];
    expect(run(half)).toMatchObject({ phase: 'waiting', problem: 'cutOff' });
    expect(calls(run([...half, ...path(0.4, 0)]))).toEqual([]);
  });

  it('tampoco decide lo que pasó mientras no llegaron cuadros', () => {
    const before = run([...still(), ...path(0.4, 0.7)]);
    const after = watch(LIFT, before, at(0.4), 60_000);
    expect(after).toMatchObject({ phase: 'waiting', calls: [] });
  });
});

it('cuenta solo las válidas', () => {
  expect(countValid(run([...still(), ...FULL, ...SHORT, ...FULL]))).toBe(2);
});
