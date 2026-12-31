import { describe, expect, it } from 'vitest';

import { type Advice, adviseOn } from './advice';
import { reportOn } from './report';
import { squatTechnique } from './squat';
import type { Check, PointId, Review } from './technique';

const check = (point: PointId, ok: boolean, value = 0): Check => ({
  point,
  ok,
  value,
});
const rep = (...checks: Check[]): Review => ({ atMs: 0, checks });

const deep = (value = 5): Check => check('depth', true, value);
const shallow = (value = -15): Check => check('depth', false, value);
const upright = (value = 30): Check => check('chest', true, value);
const folded = (value = 60): Check => check('chest', false, value);

const hear = (...reviews: Review[]): string[] =>
  adviseOn(squatTechnique, reviews).map(
    (advice: Advice) =>
      `${advice.kind}${'point' in advice ? ` ${advice.point}` : ''}`,
  );

describe('una sola cosa a la vez', () => {
  it('sin nada que corregir, lo dice', () => {
    expect(hear(rep(upright(), deep()))).toEqual(['good']);
  });

  it('si no pudo medir, cuenta y se calla', () => {
    expect(hear(rep())).toEqual(['count']);
    expect(hear(rep(shallow()), rep())).toEqual(['fix depth', 'count']);
  });

  it('de dos fallas, primero la postura', () => {
    expect(hear(rep(shallow(), folded()))).toEqual(['fix chest']);
  });

  it('se queda en lo mismo hasta que sale dos veces seguidas', () => {
    expect(
      hear(
        rep(folded(), shallow()),
        rep(upright(), shallow()),
        rep(upright(), shallow()),
        rep(upright(), deep()),
        rep(upright(), deep()),
        rep(upright(), deep()),
      ),
    ).toEqual([
      'fix chest',
      'fixed chest',
      'fix depth',
      'fixed depth',
      'good',
      'good',
    ]);
  });

  it('si aparece una falla de postura, no la deja para después', () => {
    expect(hear(rep(upright(), shallow()), rep(folded(), deep()))).toEqual([
      'fix depth',
      'fix chest',
    ]);
  });

  it('dice que va mejor solo si el cambio es más grande que el error', () => {
    const [far, near, same] = [-20, -12, -10].map((cm) => rep(shallow(cm)));
    expect(hear(far, near, same)).toEqual([
      'fix depth',
      'closer depth',
      'fix depth',
    ]);
  });

  it('cuenta cuántas veces lo ha dicho, para decirlo de otra forma', () => {
    const told = adviseOn(squatTechnique, [rep(shallow()), rep(shallow())]);
    expect(told).toEqual([
      { kind: 'fix', point: 'depth', told: 1 },
      { kind: 'fix', point: 'depth', told: 2 },
    ]);
  });
});

describe('al terminar la serie', () => {
  it('elige lo que más falló y las dos repeticiones para comparar', () => {
    const report = reportOn(squatTechnique, [
      rep(folded(52), shallow(-10)),
      rep(upright(), shallow(-18)),
      rep(upright(), deep(2)),
      rep(upright(), deep(6)),
    ]);
    expect(report.main).toEqual({ point: 'depth', worst: 1, best: 3 });
    expect(report.points).toEqual([
      { point: 'chest', good: 3, seen: 4, marks: [false, true, true, true] },
      { point: 'depth', good: 2, seen: 4, marks: [false, false, true, true] },
    ]);
  });

  it('con un empate gana la postura', () => {
    const { main } = reportOn(squatTechnique, [rep(folded(), shallow())]);
    expect(main).toEqual({ point: 'chest', worst: 0, best: null });
  });

  it('si todo salió bien no inventa nada', () => {
    const { main, reps } = reportOn(squatTechnique, [rep(upright(), deep())]);
    expect(main).toBeNull();
    expect(reps).toBe(1);
  });

  it('lo que no se midió no aparece', () => {
    const { points } = reportOn(squatTechnique, [rep(deep()), rep()]);
    expect(points).toEqual([
      { point: 'depth', good: 1, seen: 1, marks: [true, null] },
    ]);
  });
});
