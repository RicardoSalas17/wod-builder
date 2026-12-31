import { fill } from '@/components/clock/copy';

import type { JudgeLocale } from '../../copy';
import type { MovementId } from '../../rules/movement';
import type { CoachCopy } from '../copy';
import type { Report } from '../report';
import type { Review } from '../technique';
import { measureOf, progressOf, summaryOf } from '../words';
import { SIGNALS } from './signals';

/*
  Lo que la app le cuenta al coach. Son las mismas palabras y medidas que se ven en la
  pantalla, así la voz no puede decir otra cosa.
*/

export const greetingMessage = (locale: JudgeLocale): string =>
  SIGNALS[locale].start;

/** Algo que la persona tiene que oír ya. Entre comillas, Gemini lo lee sin adornarlo. */
export const sayMessage = (words: string, locale: JudgeLocale): string =>
  `${SIGNALS[locale].say} "${words}"`;

export type SetFacts = {
  movement: MovementId;
  reviews: readonly Review[];
  report: Report;
  previous: Report | null;
};

/** Todo lo medido en la serie, para el resumen y para las preguntas que vengan. */
export const setMessage = (
  { movement, reviews, report, previous }: SetFacts,
  copy: CoachCopy,
  locale: JudgeLocale,
): string => {
  const { title, note } = summaryOf(report, reviews, copy);
  const drill = report.main && copy.points[report.main.point].drill;

  const reps = reviews.map(({ checks }, index) => {
    const found = checks.map((check) => {
      const verdict = check.ok ? copy.live.good : copy.live.fix;
      const parts = [verdict, measureOf(check, copy)].filter(Boolean);
      return `${copy.points[check.point].name}: ${parts.join(', ')}`;
    });
    const name = fill(copy.report.rep, { n: index + 1 });
    return `${name}. ${found.join('. ') || copy.live.count}.`;
  });

  return [
    `${SIGNALS[locale].set} ${copy.movements[movement].name}. ${title}. ${note}`,
    drill && `${copy.report.practice}: ${drill.name}. ${drill.text}`,
    progressOf(report, previous, copy),
    ...reps,
  ]
    .filter(Boolean)
    .join('\n');
};
