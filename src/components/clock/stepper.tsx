'use client';

import { Minus, Plus } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';

type StepperProps = {
  label: string;
  value: string;
  valueNow: number;
  decreaseLabel: string;
  increaseLabel: string;
  onStep: (direction: 1 | -1) => void;
};

const HOLD_DELAY_MS = 380;
const HOLD_EVERY_MS = 75;

/** Ajuste con botones grandes. Dejar presionado avanza rápido. */
export const Stepper = ({
  label,
  value,
  valueNow,
  decreaseLabel,
  increaseLabel,
  onStep,
}: StepperProps) => {
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const repeated = useRef(false);

  const release = (): void => clearTimeout(hold.current);
  useEffect(() => release, []);

  const press = (direction: 1 | -1): void => {
    repeated.current = false;
    release();
    const repeat = (): void => {
      repeated.current = true;
      onStep(direction);
      hold.current = setTimeout(repeat, HOLD_EVERY_MS);
    };
    hold.current = setTimeout(repeat, HOLD_DELAY_MS);
  };

  const click = (direction: 1 | -1): void => {
    // Al soltar tras mantener presionado llega un clic de más: no debe contar.
    if (!repeated.current) onStep(direction);
    repeated.current = false;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const up = event.key === 'ArrowUp' || event.key === 'ArrowRight';
    const down = event.key === 'ArrowDown' || event.key === 'ArrowLeft';
    if (!up && !down) return;
    event.preventDefault();
    onStep(up ? 1 : -1);
  };

  const button = (direction: 1 | -1) => (
    <button
      type="button"
      className="step-button"
      aria-label={direction === 1 ? increaseLabel : decreaseLabel}
      onPointerDown={() => press(direction)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => click(direction)}
    >
      {direction === 1 ? (
        <Plus aria-hidden="true" />
      ) : (
        <Minus aria-hidden="true" />
      )}
    </button>
  );

  return (
    <div className="stepper">
      <span className="stepper-label" aria-hidden="true">
        {label}
      </span>
      <div className="stepper-row">
        {button(-1)}
        <span
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuenow={valueNow}
          aria-valuetext={value}
          className="stepper-value"
          onKeyDown={onKeyDown}
        >
          {value}
        </span>
        {button(1)}
      </div>
    </div>
  );
};
