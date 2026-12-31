'use client';

import type { JudgeCopy, JudgeLocale } from '../copy';
import { countValid } from '../rules/judge';
import { MOVEMENTS } from '../rules/movements';
import { judgeOf } from '../rules/role';
import { Demo } from './demo';
import type { Light } from './demo-player';
import { CHALK } from './figure';
import styles from './judge.module.css';
import { Live } from './live';
import { Marks } from './marks';
import { type Outcome, Result } from './result';
import { HowItDecides, Setup } from './setup';
import { Shell } from './shell';
import { useFlow } from './use-flow';

/** La misma luz roja que se ve en vivo. */
const RED_LIGHT: Light = { color: '217 45 38', ink: CHALK };

type JudgeAppProps = { copy: JudgeCopy; locale: JudgeLocale };

export const JudgeApp = ({ copy, locale }: JudgeAppProps) => {
  const flow = useFlow<Outcome>(locale);

  return (
    <Shell
      copy={copy}
      locale={locale}
      page="/judge"
      flow={flow}
      setup={(trouble, onVideo) => (
        <>
          <Setup
            copy={copy}
            flow={flow}
            trouble={trouble}
            onVideo={onVideo}
            demo={
              <Demo
                copy={copy}
                movement={flow.movement}
                roleOf={judgeOf}
                wrong={RED_LIGHT}
              >
                {({ calls }) => {
                  const fault = calls.at(-1)?.fault;
                  return (
                    <>
                      <span className={styles.tallyCount}>
                        {countValid({ calls })}
                      </span>
                      <Marks marks={calls.map((call) => call.fault === null)} />
                      <p className={styles.tallyFault}>
                        {fault ? (
                          <>
                            <strong>{copy.noRep}</strong>
                            {copy.movements[flow.movement].faults[fault]}
                          </>
                        ) : null}
                      </p>
                    </>
                  );
                }}
              </Demo>
            }
          />
          <HowItDecides copy={copy.how} />
        </>
      )}
      live={(post) => (
        <Live
          copy={copy}
          movement={MOVEMENTS[flow.movement]}
          post={post}
          flow={flow}
        />
      )}
      result={(outcome, again) => (
        <Result
          copy={copy}
          outcome={outcome}
          again={again}
          onBack={flow.back}
        />
      )}
    />
  );
};
