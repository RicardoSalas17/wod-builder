import { type ClockConfig, formatClock } from '@/domain/clock';
import { planForTime } from '@/domain/for-time-plan';
import { turnsOf } from '@/domain/turns-plan';
import { cleanLines, isNote } from '@/domain/wod-lines';

import { type ClockCopy, fill } from './copy';

/** 60 → "1 minuto"; 20 → "20 segundos"; 90 → "1:30 minutos". */
const spell = (seconds: number, copy: ClockCopy): string => {
  const { minutes, seconds: secs } = copy.explain;
  if (seconds < 60) {
    return fill(seconds === 1 ? secs.one : secs.other, { n: seconds });
  }
  if (seconds % 60 > 0) return fill(minutes.other, { n: formatClock(seconds) });
  return fill(seconds === 60 ? minutes.one : minutes.other, {
    n: seconds / 60,
  });
};

const explainForTime = (
  text: string,
  copy: ClockCopy,
  locale: string,
): string => {
  const plan = planForTime(text);
  if (!plan) return copy.explain.forTime;
  const n = plan.sets.length;

  if (plan.kind === 'rounds') return fill(copy.explain.rounds, { n });
  if (plan.kind === 'list') return copy.explain.list;
  if (!plan.uniform) return fill(copy.explain.schemeMixed, { n });

  const [first, ...rest] = plan.sets.map((set) => set.label);
  const template =
    plan.sets[0].lines.length > 1
      ? copy.explain.scheme
      : copy.explain.schemeOne;
  return fill(template, {
    first,
    rest: new Intl.ListFormat(locale).format(rest),
  });
};

/**
 * El WOD en una frase. Le explica el reloj a quien empieza y, de paso, confirma
 * antes de arrancar que lo escrito se entendió bien.
 */
export const explainWod = (
  config: ClockConfig,
  text: string,
  copy: ClockCopy,
  locale: string,
): string => {
  const { explain } = copy;

  switch (config.kind) {
    case 'forTime': {
      const work = explainForTime(text, copy, locale);
      return config.capSec === null
        ? work
        : `${work} ${fill(explain.cap, { time: spell(config.capSec, copy) })}`;
    }
    case 'amrap': {
      const moves = cleanLines(text).filter((line) => !isNote(line));
      return fill(moves.length > 1 ? explain.amrapList : explain.amrap, {
        time: spell(config.durationSec, copy),
      });
    }
    case 'emom':
      return fill(
        turnsOf(config, text)?.alternates ? explain.emomTurns : explain.emom,
        {
          every:
            config.everySec === 60
              ? explain.everyMinute
              : spell(config.everySec, copy),
          n: config.rounds,
        },
      );
    case 'tabata': {
      const work = fill(explain.tabata, {
        work: spell(config.workSec, copy),
        rest: spell(config.restSec, copy),
        n: config.rounds,
      });
      return turnsOf(config, text)?.alternates
        ? `${work} ${explain.tabataTurns}`
        : work;
    }
  }
};
