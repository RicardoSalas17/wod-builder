'use client';

import { useEffect, useRef } from 'react';

import type { EmomPlan, Turn } from '@/domain/emom-plan';

type RunWodProps = {
  label: string;
  text: string;
  /** Solo en EMOM por turnos: qué ejercicio toca ahora. */
  plan: EmomPlan | null;
  current: Turn | null;
};

/** El WOD durante el reloj. En un EMOM por turnos resalta el que toca. */
export const RunWod = ({ label, text, plan, current }: RunWodProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const position = plan && current ? plan.turns.indexOf(current) : -1;

  // En listas largas el que toca puede quedar fuera de la vista.
  useEffect(() => {
    const box = boxRef.current;
    const now = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !now) return;
    box.scrollTo({ top: now.offsetTop - box.clientHeight / 4 });
  }, [position]);

  return (
    <div
      ref={boxRef}
      className="run-wod"
      data-turns={plan ? true : undefined}
      tabIndex={0}
      aria-label={label}
      role="region"
    >
      {plan ? (
        <>
          <ol className="turns">
            {plan.turns.map((turn, index) => (
              <li
                key={index}
                className="turn"
                aria-current={index === position ? 'step' : undefined}
              >
                {turn.lines.map((line, lineIndex) => (
                  <span key={lineIndex}>{line}</span>
                ))}
              </li>
            ))}
          </ol>
          {plan.notes.length > 0 ? (
            <p className="turns-notes">{plan.notes.join('\n')}</p>
          ) : null}
        </>
      ) : (
        <p>{text}</p>
      )}
    </div>
  );
};
