'use client';

import { type CSSProperties } from 'react';

import {
  CLOCK_KINDS,
  type ClockConfig,
  type ClockField,
  FIELDS,
  fieldValue,
  formatClock,
  totalMs,
} from '@/domain/clock';
import { useClockStore } from '@/stores/use-clock-store';

import { type ClockCopy, fill } from './copy';
import { Digits } from './digits';
import { Plate } from './plate';
import { Stepper } from './stepper';
import { WodPad } from './wod-pad';

type ClockSetupProps = {
  copy: ClockCopy;
  locale: 'es' | 'en';
  onStart: () => void;
};

/** Lo que marcará el disco al arrancar. */
const openingValue = (config: ClockConfig): string => {
  switch (config.kind) {
    case 'forTime':
      return '0:00';
    case 'amrap':
      return formatClock(config.durationSec);
    case 'emom':
      return formatClock(config.everySec);
    case 'tabata':
      return formatClock(config.workSec);
  }
};

const summary = (config: ClockConfig, copy: ClockCopy): string => {
  if (config.kind === 'forTime') {
    return config.capSec === null
      ? copy.countsUp
      : fill(copy.capAt, { time: formatClock(config.capSec) });
  }
  if (config.kind === 'amrap') return '';
  return fill(copy.totalTime, {
    time: formatClock((totalMs(config) ?? 0) / 1000),
  });
};

export const ClockSetup = ({ copy, locale, onStart }: ClockSetupProps) => {
  const kind = useClockStore((state) => state.kind);
  const configs = useClockStore((state) => state.configs);
  const setKind = useClockStore((state) => state.setKind);
  const nudgeField = useClockStore((state) => state.nudgeField);

  const config = configs[kind];
  const selected = CLOCK_KINDS.indexOf(kind);

  const showField = (field: ClockField): string => {
    const value = fieldValue(config, field);
    if (value === null) return copy.noCap;
    return field === 'rounds' ? String(value) : formatClock(value);
  };

  return (
    <section className="setup" data-kind={kind} aria-labelledby="setup-title">
      <div className="setup-wod">
        <h1 id="setup-title" className="setup-title">
          {copy.title}
        </h1>
        <WodPad copy={copy} locale={locale} />
      </div>

      <div className="setup-clock">
        <fieldset className="kinds">
          <legend className="sr-only">{copy.clockLabel}</legend>
          {CLOCK_KINDS.map((option) => (
            <label key={option} className="kind" data-kind={option}>
              <input
                type="radio"
                name="clock-kind"
                value={option}
                checked={option === kind}
                onChange={() => setKind(option)}
                className="sr-only"
              />
              <span>{copy.kinds[option]}</span>
            </label>
          ))}
        </fieldset>

        <div className="rack">
          {CLOCK_KINDS.map((option, index) => (
            <div
              key={option}
              className="rack-slot"
              data-active={option === kind}
              data-near={Math.abs(index - selected) === 1}
              style={{ '--pos': index - selected } as CSSProperties}
              // Atajo para el mouse; con teclado o lector ya están las opciones de arriba.
              onClick={() => setKind(option)}
            >
              <Plate
                kind={option}
                top={copy.kinds[option]}
                bottom="WOD BUILDER"
                hub={option !== kind}
              />
            </div>
          ))}
          <div className="rack-reading" key={kind}>
            <p className="face-note">{copy.hints[kind]}</p>
            <Digits value={openingValue(config)} fit="00:00" />
            <p className="face-note face-note-strong">
              {summary(config, copy)}
            </p>
          </div>
        </div>

        <div className="steppers">
          {FIELDS[kind].map((field) => (
            <Stepper
              key={field}
              label={copy.fields[field]}
              value={showField(field)}
              valueNow={fieldValue(config, field) ?? 0}
              decreaseLabel={fill(copy.decrease, { field: copy.fields[field] })}
              increaseLabel={fill(copy.increase, { field: copy.fields[field] })}
              onStep={(direction) => nudgeField(field, direction)}
            />
          ))}
        </div>

        <div className="start-bar">
          <button type="button" className="start-button" onClick={onStart}>
            {copy.start}
          </button>
          <p className="start-note">{copy.startNote}</p>
        </div>
      </div>
    </section>
  );
};
