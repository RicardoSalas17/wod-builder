'use client';

import { planEmom } from '@/domain/emom-plan';
import { useClockStore } from '@/stores/use-clock-store';

import type { ClockCopy } from './copy';

/** Solo aparece si el EMOM trae varios ejercicios y el texto no dice cómo van. */
export const TurnsChoice = ({ copy }: { copy: ClockCopy }) => {
  const kind = useClockStore((state) => state.kind);
  const text = useClockStore((state) => state.text);
  const config = useClockStore((state) => state.configs.emom);
  const setAlternate = useClockStore((state) => state.setAlternate);

  if (kind !== 'emom' || config.kind !== 'emom') return null;
  const plan = planEmom(text, config);
  if (!plan.ambiguous) return null;

  return (
    <fieldset className="turns-choice" data-kind="emom">
      <legend>
        {config.everySec === 60 ? copy.turns.perMinute : copy.turns.perRound}
      </legend>
      <div className="turns-options">
        {[true, false].map((alternate) => (
          <label key={String(alternate)} className="kind">
            <input
              type="radio"
              name="emom-turns"
              className="sr-only"
              checked={plan.alternates === alternate}
              onChange={() => setAlternate(alternate)}
            />
            <span>{alternate ? copy.turns.one : copy.turns.all}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};
