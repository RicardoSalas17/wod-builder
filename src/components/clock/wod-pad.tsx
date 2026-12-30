'use client';

import { BENCHMARKS } from '@/domain/benchmarks';
import { useClockStore } from '@/stores/use-clock-store';

import type { ClockCopy } from './copy';
import { explainWod } from './explain';
import { TurnsChoice } from './turns-choice';

type WodPadProps = {
  copy: ClockCopy;
  locale: 'es' | 'en';
};

/** El pizarrón: escribes el WOD como te salga o tomas un clásico. */
export const WodPad = ({ copy, locale }: WodPadProps) => {
  const name = useClockStore((state) => state.name);
  const text = useClockStore((state) => state.text);
  const config = useClockStore((state) => state.configs[state.kind]);
  const setName = useClockStore((state) => state.setName);
  const setText = useClockStore((state) => state.setText);
  const clearWod = useClockStore((state) => state.clearWod);
  const pickBenchmark = useClockStore((state) => state.pickBenchmark);

  return (
    <div className="pad">
      <div className="pad-board">
        <div className="pad-name-row">
          <input
            className="pad-name"
            aria-label={copy.nameLabel}
            placeholder={copy.namePlaceholder}
            value={name}
            maxLength={60}
            autoComplete="off"
            enterKeyHint="next"
            onChange={(event) => setName(event.target.value)}
          />
          {name || text ? (
            <button type="button" className="text-button" onClick={clearWod}>
              {copy.clear}
            </button>
          ) : null}
        </div>
        <textarea
          className="pad-text"
          aria-label={copy.wodLabel}
          placeholder={copy.wodPlaceholder}
          value={text}
          maxLength={1200}
          rows={4}
          spellCheck={false}
          onChange={(event) => setText(event.target.value)}
        />
      </div>

      <p id="wod-explained" className="explained" data-kind={config.kind}>
        <span className="mini-plate" aria-hidden="true" />
        <span>
          <strong>{copy.kinds[config.kind]}.</strong>{' '}
          {explainWod(config, text, copy, locale)}
        </span>
      </p>
      <TurnsChoice copy={copy} />

      <fieldset className="classics">
        <legend>{copy.classics}</legend>
        <div className="classics-row">
          {BENCHMARKS.map((benchmark) => (
            <button
              key={benchmark.id}
              type="button"
              className="classic"
              data-kind={benchmark.config.kind}
              aria-pressed={name === benchmark.name}
              onClick={() => pickBenchmark(benchmark, locale)}
            >
              <span className="mini-plate" aria-hidden="true" />
              {benchmark.name}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
};
