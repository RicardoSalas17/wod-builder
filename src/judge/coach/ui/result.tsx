'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { fill } from '@/components/clock/copy';

import type { MovementId } from '../../rules/movement';
import styles from '../../ui/judge.module.css';
import { Marks } from '../../ui/marks';
import { saveJoints } from '../../ui/save-joints';
import { checkOf } from '../advice';
import { isGood, TECHNIQUES } from '../coach';
import { type CoachCopy, DRILL_SOURCES } from '../copy';
import type { Report } from '../report';
import type { PointId, Review } from '../technique';
import { measureOf, progressOf, summaryOf } from '../words';
import { photoOf } from './album';
import coach from './coach.module.css';
import type { CoachSet } from './live';
import { RepPhoto } from './rep-photo';

export type CoachOutcome = CoachSet & {
  report: Report;
  /** La serie anterior del mismo movimiento. */
  previous: Report | null;
};

type CoachResultProps = {
  copy: CoachCopy;
  outcome: CoachOutcome;
  /** La repetición que se está viendo, o null para la que más enseña. */
  shown: number | null;
  onShow: (rep: number) => void;
  again: { label: string; onClick: () => void };
  onBack: () => void;
  /** La invitación a preguntarle al coach. */
  children?: ReactNode;
};

/** Lo que mejor explica un movimiento cuando no hay nada que corregir. */
const TYPICAL: Record<MovementId, PointId> = {
  squat: 'depth',
  press: 'lockout',
};

/** De todo lo que tuvo una repetición, lo que conviene enseñar en su foto. */
const pointOf = (
  review: Review,
  movement: MovementId,
  main: PointId | null,
): PointId => {
  const wrong = TECHNIQUES[movement].points.filter(
    (point) => checkOf(review, point)?.ok === false,
  );
  if (main && wrong.includes(main)) return main;
  return wrong[0] ?? main ?? TYPICAL[movement];
};

export const CoachResult = ({
  copy,
  outcome,
  shown,
  onShow,
  again,
  onBack,
  children,
}: CoachResultProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // El foco pasa al resultado para que un lector de pantalla lo anuncie.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const { movement, reviews, photos, report, previous, toJson } = outcome;
  const { main } = report;
  const texts = copy.report;
  const seen = reviews.length > 0;
  const summary = seen
    ? summaryOf(report, reviews, copy)
    : { title: copy.result.nothing, note: copy.result.nothingNote };
  const progress = progressOf(report, previous, copy);
  const drill = main && copy.points[main.point].drill;
  const source = main && DRILL_SOURCES[main.point];

  const rep = shown ?? main?.worst ?? reviews.length - 1;
  const frames = [
    ...(seen ? [rep] : []),
    ...(main && main.best !== null && main.best !== rep ? [main.best] : []),
  ].flatMap((index) => {
    const point = pointOf(reviews[index], movement.id, main?.point ?? null);
    const photo = photoOf(photos[index], point);
    const check = checkOf(reviews[index], point);
    const ok = check?.ok ?? true;
    const measure = check ? measureOf(check, copy) : '';
    return photo ? [{ index, point, photo, ok, measure }] : [];
  });

  return (
    <div className={styles.result}>
      <h1 ref={headingRef} tabIndex={-1} className={coach.verdict}>
        {summary.title}
      </h1>
      <p className={styles.lead}>{summary.note}</p>
      {progress ? <p className={coach.progress}>{progress}</p> : null}

      <div className={coach.layout}>
        {frames.length > 0 ? (
          <section className={coach.compare} aria-label={texts.reps}>
            <div className={coach.frames}>
              {frames.map(({ index, point, photo, ok, measure }) => {
                const name = fill(texts.rep, { n: index + 1 });
                const verdict = ok ? texts.best : copy.points[point].cues[0];
                const note = [verdict, measure].filter(Boolean).join(': ');
                return (
                  <figure key={index}>
                    <RepPhoto
                      photo={photo}
                      point={point}
                      ok={ok}
                      before={photos[index]?.far}
                      label={`${name}: ${note}`}
                    />
                    <figcaption>
                      <strong>{name}</strong>
                      {note}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
            <div className={coach.reps} role="group" aria-label={texts.reps}>
              {reviews.map((review, index) => (
                <button
                  key={index}
                  type="button"
                  aria-pressed={index === rep}
                  aria-label={fill(texts.rep, { n: index + 1 })}
                  data-wrong={!isGood(review) || undefined}
                  onClick={() => onShow(index)}
                >
                  {index + 1}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {seen ? (
          <div className={coach.sheet}>
            {drill ? (
              <section>
                <h2>{texts.practice}</h2>
                <h3>{drill.name}</h3>
                <p>{drill.text}</p>
                {source ? (
                  <p className={styles.note}>
                    <a href={source}>{texts.source}</a>
                  </p>
                ) : null}
              </section>
            ) : null}
            <section>
              <h2>{texts.checked}</h2>
              <ul className={coach.points}>
                {report.points.map(({ point, marks, good, seen: measured }) => (
                  <li key={point}>
                    <span>{copy.points[point].name}</span>
                    <Marks open marks={marks} />
                    <strong>
                      {fill(texts.tally, { good, seen: measured })}
                    </strong>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>{texts.blind[movement.id]}</p>
            </section>
          </div>
        ) : null}

        <div className={styles.actions}>
          <button type="button" className={styles.main} onClick={again.onClick}>
            {again.label}
          </button>
          <button type="button" className={styles.other} onClick={onBack}>
            {copy.result.back}
          </button>
        </div>
      </div>

      {children}

      {seen ? (
        <p className={styles.mistake}>
          {copy.result.mistake}
          <button
            type="button"
            onClick={() => saveJoints(movement.id, toJson())}
          >
            {copy.result.download}
          </button>
        </p>
      ) : null}
    </div>
  );
};
