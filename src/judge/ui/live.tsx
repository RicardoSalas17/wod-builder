'use client';

import { useState } from 'react';

import type { JudgeCopy } from '../copy';
import { countValid } from '../rules/judge';
import type { Movement } from '../rules/movement';
import { judgeOf } from '../rules/role';
import type { Post } from '../station';
import { createAlbum } from './album';
import { announcementOf, useAnnouncer } from './announcer';
import { drawScene } from './figure';
import styles from './judge.module.css';
import { Marks } from './marks';
import type { Outcome } from './result';
import { Stage } from './stage';
import type { Flow } from './use-flow';
import { useSession } from './use-session';

type LiveProps = {
  copy: JudgeCopy;
  movement: Movement;
  post: Post;
  flow: Flow<Outcome>;
};

export const Live = ({ copy, movement, post, flow }: LiveProps) => {
  const [role] = useState(() => judgeOf(movement));
  const { heard, announce } = useAnnouncer(flow.sound, flow.voice);
  const { canvasRef, view } = useSession({
    movement,
    role,
    goal: flow.goal,
    post,
    openAlbum: () => createAlbum(movement, post.source.isMirrored),
    paint: (brush, frame, pose, met) =>
      drawScene(brush, frame, pose, movement.id, met ? 'met' : 'open'),
    onView: (before, after) =>
      announce(announcementOf(before, after, copy, movement.id)),
    onEnd: ({ state: { calls }, seconds, toJson }, { photos }) =>
      flow.finish({ movement, calls, photos, seconds, toJson }),
    onTrouble: flow.fail,
  });

  const { calls } = view.state;
  const last = calls.at(-1);
  const texts = copy.movements[movement.id];

  return (
    <Stage
      copy={copy}
      movement={movement.id}
      canvasRef={canvasRef}
      view={view}
      source={post.source}
      heard={heard}
      soundOn={flow.soundOn}
      onSound={() => flow.setSoundOn(!flow.soundOn)}
      onTrouble={flow.fail}
    >
      {last?.fault ? (
        <p key={calls.length} className={styles.fault} aria-hidden="true">
          <strong>{copy.noRep}</strong>
          {texts.faults[last.fault]}
        </p>
      ) : null}

      <div className={styles.score}>
        <div
          key={calls.length}
          className={styles.lamp}
          data-call={last ? (last.fault ? 'fault' : 'rep') : undefined}
        >
          <span className="sr-only">{texts.name}: </span>
          {countValid({ calls })}
        </div>
        <Marks marks={role.marks(view.state)} />
        {view.slow ? <p className={styles.slow}>{copy.slow}</p> : null}
      </div>
    </Stage>
  );
};
