'use client';

import { useState } from 'react';

import type { Movement } from '../../rules/movement';
import type { Post } from '../../station';
import { cueOf, useAnnouncer } from '../../ui/announcer';
import { drawScene } from '../../ui/figure';
import styles from '../../ui/judge.module.css';
import { Marks } from '../../ui/marks';
import { Stage } from '../../ui/stage';
import type { Flow } from '../../ui/use-flow';
import { useSession } from '../../ui/use-session';
import { type Advice, adviseOn } from '../advice';
import { type Coaching, coachOf, TECHNIQUES } from '../coach';
import type { CoachCopy } from '../copy';
import { announcementOf, lineOf } from '../words';
import { createCoachAlbum, type RepPhotos } from './album';
import coach from './coach.module.css';
import { drawPoint } from './figure';

/** Una serie terminada, todavía sin interpretar. */
export type CoachSet = {
  movement: Movement;
  reviews: Coaching['reviews'];
  photos: readonly RepPhotos[];
  toJson: () => string;
};

type CoachLiveProps = {
  copy: CoachCopy;
  movement: Movement;
  post: Post;
  flow: Pick<
    Flow<unknown>,
    'goal' | 'sound' | 'voice' | 'soundOn' | 'setSoundOn' | 'fail'
  >;
  onEnd: (set: CoachSet) => void;
};

/** Lo que se está corrigiendo ahora, para resaltarlo sobre el cuerpo. */
const focusOf = (advice: Advice | undefined) =>
  advice && 'point' in advice ? advice.point : null;

export const CoachLive = ({
  copy,
  movement,
  post,
  flow,
  onEnd,
}: CoachLiveProps) => {
  const [role] = useState(() => coachOf(movement));
  const technique = TECHNIQUES[movement.id];
  const { heard, announce } = useAnnouncer(flow.sound, flow.voice);
  const { canvasRef, view } = useSession({
    movement,
    role,
    goal: flow.goal,
    post,
    openAlbum: () => createCoachAlbum(movement, post.source.isMirrored),
    paint: (brush, frame, pose, met, { reviews }) => {
      drawScene(brush, frame, pose, movement.id, met ? 'met' : 'open');
      const focus = focusOf(adviseOn(technique, reviews).at(-1));
      const reached = met && (focus === 'depth' || focus === 'lockout');
      if (pose && focus) drawPoint(brush, pose, focus, reached);
    },
    onView: (before, after) =>
      announce(
        announcementOf(technique, before, after, copy) ??
          cueOf(before, after, copy, movement.id),
      ),
    onEnd: ({ state: { reviews }, toJson }, { photos }) =>
      onEnd({ movement, reviews, photos, toJson }),
    onTrouble: flow.fail,
  });

  const { reviews } = view.state;
  const advice = adviseOn(technique, reviews).at(-1);
  const line = advice && lineOf(advice, copy);
  const fixing = advice?.kind === 'fix' || advice?.kind === 'closer';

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
      <div className={coach.board}>
        {line ? (
          <p
            key={reviews.length}
            className={coach.advice}
            data-fixing={fixing || undefined}
            aria-hidden="true"
          >
            {line.label ? <span>{line.label}</span> : null}
            {line.text}
          </p>
        ) : null}
        <div className={styles.score}>
          <div
            key={reviews.length}
            className={styles.lamp}
            data-call={advice ? (fixing ? 'fault' : 'rep') : undefined}
          >
            <span className="sr-only">
              {copy.movements[movement.id].name}:{' '}
            </span>
            {reviews.length}
          </div>
          <Marks open marks={role.marks(view.state)} />
          {view.slow ? <p className={styles.slow}>{copy.slow}</p> : null}
        </div>
      </div>
    </Stage>
  );
};
