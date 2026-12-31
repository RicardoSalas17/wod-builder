'use client';

import { useEffect, useEffectEvent, useState } from 'react';

import type { JudgeLocale } from '../../copy';
import {
  MOVEMENT_IDS,
  type MovementId,
  MOVEMENTS,
} from '../../rules/movements';
import { Demo } from '../../ui/demo';
import type { Light } from '../../ui/demo-player';
import type { Take } from '../../ui/demo-takes';
import { FLOOR } from '../../ui/figure';
import styles from '../../ui/judge.module.css';
import { Marks } from '../../ui/marks';
import { HowItDecides, Setup } from '../../ui/setup';
import { Shell } from '../../ui/shell';
import { useFlow } from '../../ui/use-flow';
import type { Voice } from '../../ui/voice';
import { adviseOn } from '../advice';
import { coachOf, isGood, TECHNIQUES } from '../coach';
import type { CoachCopy } from '../copy';
import { type Report, reportOn } from '../report';
import type { ToolCall } from '../voice/events';
import {
  greetingMessage,
  sayMessage,
  setMessage,
  type SetFacts,
} from '../voice/messages';
import { MOST_REPS } from '../voice/signals';
import { useCall } from '../voice/use-call';
import { lineOf, summaryOf } from '../words';
import { CallBar, CallInvite } from './call';
import { CoachLive, type CoachSet } from './live';
import { type CoachOutcome, CoachResult } from './result';

/** El amarillo del coach. */
const TAPE_LIGHT: Light = { color: '255 200 61', ink: FLOOR };

/** Primero la toma que hay que corregir y luego la que sale bien. */
const wrongFirst = (takes: Take[]): Take[] => [...takes].reverse();

const factsOf = ({ movement, ...rest }: CoachOutcome): SetFacts => ({
  ...rest,
  movement: movement.id,
});

type CoachAppProps = { copy: CoachCopy; locale: JudgeLocale };

export const CoachApp = ({ copy, locale }: CoachAppProps) => {
  const flow = useFlow<CoachOutcome>(locale);
  const [past, setPast] = useState<Partial<Record<MovementId, Report>>>({});
  const [shown, setShown] = useState<number | null>(null);
  const { screen } = flow;
  const inSet = screen.name === 'live' || screen.name === 'loading';

  /** Lo que el coach pide hacer en la pantalla. */
  const obey = ({ name, input }: ToolCall): object => {
    if (name === 'start_set' && !inSet) {
      const movement = MOVEMENT_IDS.find((id) => id === input.movement);
      const reps = Math.round(Number(input.reps));
      if (movement && reps >= 1) {
        const chosen = copy.movements[movement];
        flow.setMovement(movement);
        flow.setGoal(Math.min(MOST_REPS, reps));
        flow.startCamera();
        return { ok: true, next: sayMessage(chosen.setUp, locale) };
      }
    }
    if (name === 'show_rep' && screen.name === 'result') {
      const index = Math.round(Number(input.rep)) - 1;
      if (screen.result.reviews[index]) {
        setShown(index);
        return { ok: true };
      }
    }
    return { ok: false, why: copy.call.notNow };
  };

  const call = useCall({
    locale,
    ears: !inSet,
    speaker: flow.soundOn || !inSet,
    greeting: () =>
      screen.name === 'result' && screen.result.reviews.length > 0
        ? setMessage(factsOf(screen.result), copy, locale)
        : greetingMessage(locale),
    onTool: obey,
  });
  // Aquí siempre se espera: el buzón de la llamada ya se encarga.
  const say = (words: string): void => call.tell(sayMessage(words, locale));
  const onCall = call.phase === 'on';
  /** En una llamada contesta el coach; si se corta, sigue la voz del equipo. */
  const voice: Voice = onCall ? { ...flow.voice, say } : flow.voice;

  const trouble = screen.name === 'setup' ? screen.trouble : null;
  const tellTrouble = useEffectEvent(() => {
    if (trouble && onCall) say(copy.troubles[trouble]);
  });
  useEffect(() => {
    if (trouble) tellTrouble();
  }, [trouble]);

  const finish = (set: CoachSet): void => {
    const { id } = set.movement;
    const report = reportOn(TECHNIQUES[id], set.reviews);
    const outcome = { ...set, report, previous: past[id] ?? null };
    setShown(null);
    flow.finish(outcome);

    // El teléfono está lejos: el resultado también se oye.
    if (set.reviews.length === 0) {
      voice.say(`${copy.result.nothing}. ${copy.result.nothingNote}`);
      return;
    }
    setPast({ ...past, [id]: report });
    if (onCall) {
      call.tell(setMessage(factsOf(outcome), copy, locale));
    } else {
      const { title, note } = summaryOf(report, set.reviews, copy);
      voice.say(`${title}. ${note}`, { wait: true });
    }
  };

  const invite = <CallInvite copy={copy.call} call={call} />;

  return (
    <Shell
      copy={copy}
      locale={locale}
      page="/coach"
      flow={flow}
      banner={<CallBar copy={copy.call} call={call} />}
      setup={(problem, onVideo) => (
        <>
          <Setup
            copy={copy}
            flow={flow}
            trouble={problem}
            onVideo={onVideo}
            demo={
              <Demo
                copy={copy}
                movement={flow.movement}
                roleOf={coachOf}
                wrong={TAPE_LIGHT}
                arrange={wrongFirst}
              >
                {({ reviews }) => {
                  const technique = TECHNIQUES[flow.movement];
                  const advice = adviseOn(technique, reviews).at(-1);
                  const line = advice && lineOf(advice, copy);
                  return (
                    <>
                      <span className={styles.tallyCount}>
                        {reviews.length}
                      </span>
                      <Marks open marks={reviews.map(isGood)} />
                      <p className={styles.tallyFault}>
                        <strong>{line?.text}</strong>
                      </p>
                    </>
                  );
                }}
              </Demo>
            }
          >
            {invite}
          </Setup>
          <HowItDecides copy={copy.how} />
        </>
      )}
      live={(post) => (
        <CoachLive
          copy={copy}
          movement={MOVEMENTS[flow.movement]}
          post={post}
          flow={{ ...flow, voice }}
          onEnd={finish}
        />
      )}
      result={(outcome, again) => (
        <CoachResult
          copy={copy}
          outcome={outcome}
          shown={shown}
          onShow={setShown}
          again={again}
          onBack={flow.back}
        >
          {invite}
        </CoachResult>
      )}
    />
  );
};
