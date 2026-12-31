'use client';

import { Camera, Film } from 'lucide-react';
import type { ReactNode } from 'react';

import { MOVEMENT_IDS, type MovementId } from '../rules/movements';
import type { JudgeCopy } from '../copy';
import styles from './judge.module.css';
import type { Trouble } from './trouble';
import type { Flow } from './use-flow';

type SetupProps = {
  copy: JudgeCopy;
  flow: Pick<
    Flow<unknown>,
    'movement' | 'setMovement' | 'goal' | 'setGoal' | 'startCamera'
  >;
  trouble: Trouble | null;
  onVideo: () => void;
  demo: ReactNode;
  /** Otra forma de empezar que solo tiene esa página. */
  children?: ReactNode;
};

const GOALS = [3, 5, 10, 20];

/** Las dos posturas que valen: brazos arriba y cadera abajo de la rodilla. */
const POSTURES: Record<MovementId, { head: [number, number]; body: string }> = {
  press: {
    head: [24, 12.5],
    body: 'M11 3L13.5 14.5L24 23L34.5 14.5L37 3M24 23V35M15.5 45.5V35H32.5V45.5',
  },
  squat: {
    head: [29.7, 7.9],
    body: 'M9.9 12.8L20.2 14.9L32.3 12.8L38.1 33.1L23.9 26.2L29.9 42.5H24.5',
  },
};

export const Setup = ({
  copy,
  flow: { movement, setMovement, goal, setGoal, startCamera },
  trouble,
  onVideo,
  demo,
  children,
}: SetupProps) => {
  const chosen = copy.movements[movement];
  // Al coach se le puede pedir cualquier número en voz alta.
  const goals = [...new Set([...GOALS, goal])].sort((a, b) => a - b);

  return (
    <div className={styles.setup}>
      <div className={styles.intro}>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.lead}>{copy.lead}</p>
      </div>

      {demo}

      <div className={styles.form}>
        <fieldset className={styles.movements} aria-describedby="judge-how">
          <legend className="sr-only">{copy.movementLabel}</legend>
          {MOVEMENT_IDS.map((id) => (
            <label key={id} className={styles.movement}>
              <input
                type="radio"
                name="judge-movement"
                value={id}
                checked={id === movement}
                onChange={() => setMovement(id)}
                className="sr-only"
              />
              <span>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle
                    cx={POSTURES[id].head[0]}
                    cy={POSTURES[id].head[1]}
                    r="4.9"
                  />
                  <path d={POSTURES[id].body} />
                </svg>
                <span>
                  <strong>{copy.movements[id].name}</strong>
                  {copy.movements[id].where}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <p id="judge-how" className={styles.setUp}>
          {chosen.setUp} <strong>{chosen.counts}</strong>
        </p>

        <fieldset className={styles.goals}>
          <legend>{copy.goal}</legend>
          {goals.map((option) => (
            <label key={option} className={styles.goal}>
              <input
                type="radio"
                name="judge-goal"
                value={option}
                checked={option === goal}
                onChange={() => setGoal(option)}
                className="sr-only"
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>

        {trouble ? (
          <p className={styles.trouble} role="alert">
            {copy.troubles[trouble]}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button type="button" className={styles.main} onClick={startCamera}>
            <Camera aria-hidden="true" />
            {copy.camera}
          </button>
          <button type="button" className={styles.other} onClick={onVideo}>
            <Film aria-hidden="true" />
            {copy.video}
          </button>
        </div>
        {children}
        <p className={styles.note}>{copy.privacy}</p>
      </div>
    </div>
  );
};

export const HowItDecides = ({ copy }: { copy: JudgeCopy['how'] }) => (
  <section className={styles.how}>
    <h2>{copy.title}</h2>
    <ul>
      {copy.steps.map(({ title, text }) => (
        <li key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ul>
    <p className={styles.note}>{copy.limits}</p>
  </section>
);
