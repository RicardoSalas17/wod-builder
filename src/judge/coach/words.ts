import { fill } from '@/components/clock/copy';

import type { Announcement } from '../ui/announcer';
import type { View } from '../session';
import { type Advice, adviseOn, checkOf } from './advice';
import type { Coaching } from './coach';
import type { CoachCopy } from './copy';
import type { Report } from './report';
import type { Check, PointId, Review, Technique } from './technique';

/*
  De lo que se midió a lo que se lee y se oye. Aquí no se decide nada: solo se escogen
  las palabras.
*/

/** Lo que se ve en grande, y arriba en chico qué tipo de aviso es. */
export type Line = { label: string | null; text: string };

export const lineOf = (advice: Advice, { points, live }: CoachCopy): Line => {
  switch (advice.kind) {
    case 'fix':
      return {
        label: live.fix,
        text: points[advice.point].cues[(advice.told - 1) % 2],
      };
    case 'closer':
      return { label: live.closer, text: points[advice.point].cues[0] };
    case 'fixed':
      return { label: null, text: points[advice.point].praise };
    case 'good':
      return { label: null, text: live.good };
    case 'count':
      return { label: live.count, text: '' };
  }
};

/** Lo que se oye al cerrar una repetición: el número y una sola cosa. */
export const announcementOf = (
  technique: Technique,
  before: View<Coaching>,
  after: View<Coaching>,
  copy: CoachCopy,
): Announcement | null => {
  const { reviews } = after.state;
  if (reviews.length === before.state.reviews.length) return null;

  const advice = adviseOn(technique, reviews)[reviews.length - 1];
  const { text } = lineOf(advice, copy);
  const better = advice.kind === 'closer' ? copy.live.closer : null;
  const words = [reviews.length, better, text];
  return {
    tone: after.done ? 'end' : 'tick',
    words: words.filter(Boolean).join('. '),
  };
};

/** La medida como se le cuenta a la persona: a la profundidad le importa lo que faltó. */
export const valueOf = (review: Review | undefined, point: PointId): number => {
  const value = (review && checkOf(review, point)?.value) ?? 0;
  return point === 'depth' ? Math.max(0, -value) : value;
};

/** El modelo falla unos 2 cm: menos que eso es estar a la misma altura. */
const LEVEL_CM = 2;

/** "cadera 6 cm arriba de la rodilla". Vacío si el punto no tiene medida. */
export const measureOf = (
  { point, value }: Check,
  { points }: CoachCopy,
): string => {
  const { measure } = points[point];
  if (typeof measure === 'string') return fill(measure, { value });
  const [above, level, below] = measure;
  if (Math.abs(value) <= LEVEL_CM) return level;
  return fill(value < 0 ? above : below, { value: Math.abs(value) });
};

export type Summary = { title: string; note: string };

/** El resultado en dos frases: qué corregir y qué pasó. */
export const summaryOf = (
  { points, main }: Report,
  reviews: readonly Review[],
  copy: CoachCopy,
): Summary => {
  const tally = points.find(({ point }) => point === main?.point);
  if (!main || !tally) {
    return { title: copy.report.fine, note: copy.report.fineNote };
  }
  const { title, finding } = copy.points[main.point];
  return {
    title,
    note: fill(finding, {
      missed: tally.seen - tally.good,
      seen: tally.seen,
      value: valueOf(reviews[main.worst], main.point),
    }),
  };
};

/** Cómo va lo mismo que se corrigió la serie pasada, o null si no se puede comparar. */
export const progressOf = (
  now: Report,
  before: Report | null,
  { report }: CoachCopy,
): string | null => {
  const point = before?.main?.point;
  const old = before?.points.find((one) => one.point === point);
  const current = now.points.find((one) => one.point === point);
  if (!old || !current) return null;
  return fill(report.progress, {
    before: old.good,
    beforeSeen: old.seen,
    now: current.good,
    nowSeen: current.seen,
  });
};
