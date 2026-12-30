'use client';

import { useEffect, useRef } from 'react';

export type WodSteps = {
  /** Bloques que se listan; solo uno va resaltado. */
  rows: string[][];
  current: number;
  /** "Sigue" o "Primero" cuando lo resaltado todavía no empieza. */
  tag: string | null;
  /** Ya se hicieron y no vuelven: se tachan, como en el pizarrón. */
  doneBefore: number;
  /** El esquema de repeticiones, "21 15 9", con el actual marcado. */
  ladder: { labels: string[]; current: number } | null;
  notes: string[];
};

type RunWodProps = {
  label: string;
  text: string;
  /** null cuando no hay un "ahora toca esto": se muestra el texto tal cual. */
  steps: WodSteps | null;
};

export const RunWod = ({ label, text, steps }: RunWodProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const current = steps?.current ?? -1;

  // En listas largas el que toca puede quedar fuera de la vista.
  useEffect(() => {
    const box = boxRef.current;
    const now = box?.querySelector<HTMLElement>('.turn[aria-current]');
    if (!box || !now) return;
    box.scrollTo({ top: now.offsetTop - box.clientHeight / 4 });
  }, [current]);

  return (
    <div
      ref={boxRef}
      className="run-wod"
      data-turns={steps ? true : undefined}
      tabIndex={0}
      aria-label={label}
      role="region"
    >
      {steps ? (
        <>
          {steps.ladder ? (
            <ol className="ladder">
              {steps.ladder.labels.map((reps, index) => (
                <li
                  key={index}
                  data-done={index < (steps.ladder?.current ?? 0) || undefined}
                  aria-current={
                    index === steps.ladder?.current ? 'step' : undefined
                  }
                >
                  {reps}
                </li>
              ))}
            </ol>
          ) : null}
          <ol className="turns">
            {steps.rows.map((lines, index) => (
              <li
                // Con el esquema la fila es la misma pero cambia lo que dice:
                // la llave la rehace para que se note el cambio.
                key={steps.ladder ? steps.ladder.current : index}
                className="turn"
                data-done={index < steps.doneBefore || undefined}
                aria-current={index === current ? 'step' : undefined}
              >
                {index === current && steps.tag ? (
                  <small className="turn-tag">{steps.tag}</small>
                ) : null}
                {lines.map((line, lineIndex) => (
                  <span key={lineIndex}>{line}</span>
                ))}
              </li>
            ))}
          </ol>
          {steps.notes.length > 0 ? (
            <p className="turns-notes">{steps.notes.join('\n')}</p>
          ) : null}
        </>
      ) : (
        <p>{text}</p>
      )}
    </div>
  );
};
