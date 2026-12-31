'use client';

import { useEffect, useRef } from 'react';

import { fill } from '@/components/clock/copy';
import { formatClock } from '@/domain/clock';

import type { JudgeCopy } from '../copy';
import { type Call, countValid } from '../rules/judge';
import type { Movement } from '../rules/movement';
import styles from './judge.module.css';
import { saveJoints } from './save-joints';

export type Outcome = {
  movement: Movement;
  calls: readonly Call[];
  photos: readonly string[];
  seconds: number;
  toJson: () => string;
};

type ResultProps = {
  copy: JudgeCopy;
  outcome: Outcome;
  again: { label: string; onClick: () => void };
  onBack: () => void;
};

export const Result = ({ copy, outcome, again, onBack }: ResultProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // El foco pasa al resultado para que un lector de pantalla lo anuncie.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const { calls, photos, seconds, movement } = outcome;
  const { faults, name } = copy.movements[movement.id];
  const texts = copy.result;
  const seen = calls.length > 0;
  /** Como en la libreta del juez: las que valen llevan su número y las otras no. */
  const numbers = calls.map(({ fault }, index) =>
    fault ? null : countValid({ calls: calls.slice(0, index + 1) }),
  );

  return (
    <div className={styles.result}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.total}>
        {seen
          ? fill(texts.score, {
              valid: countValid(outcome),
              total: calls.length,
            })
          : texts.nothing}
      </h1>
      <p className={styles.lead}>
        {seen
          ? `${name}: ${fill(texts.scoreNote, { time: formatClock(seconds) })}`
          : texts.nothingNote}
      </p>

      <ol className={styles.photos}>
        {calls.map(({ fault }, index) => (
          <li key={index} data-fault={fault !== null || undefined}>
            {/* La foto nace en el navegador: next/image no tiene nada que optimizar. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[index]} alt="" width={480} height={600} />
            <p>
              <strong>{numbers[index] ?? copy.noRep}</strong>
              {fault ? faults[fault] : texts.valid}
            </p>
          </li>
        ))}
      </ol>

      <div className={styles.actions}>
        <button type="button" className={styles.main} onClick={again.onClick}>
          {again.label}
        </button>
        <button type="button" className={styles.other} onClick={onBack}>
          {texts.back}
        </button>
      </div>

      {seen ? (
        <p className={styles.mistake}>
          {texts.mistake}
          <button
            type="button"
            onClick={() => saveJoints(movement.id, outcome.toJson())}
          >
            {texts.download}
          </button>
        </p>
      ) : null}
    </div>
  );
};
