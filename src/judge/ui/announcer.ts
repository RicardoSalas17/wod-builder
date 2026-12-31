'use client';

import { useState } from 'react';

import type { Cue as Tone } from '@/domain/clock';
import type { ClockSound } from '@/lib/clock-sound';

import type { JudgeCopy } from '../copy';
import { countValid } from '../rules/judge';
import type { MovementId } from '../rules/movement';
import type { View } from '../session';
import type { Voice } from './voice';

export type Announcement = { tone: Tone['kind'] | null; words: string };

/** Qué se oye cuando la pantalla cambia. A tres metros se escucha mejor que se lee. */
export const announcementOf = (
  before: View,
  after: View,
  copy: JudgeCopy,
  movement: MovementId,
): Announcement | null => {
  const { calls } = after.state;

  if (calls.length > before.state.calls.length) {
    const { fault } = calls[calls.length - 1];
    if (fault) {
      const why = copy.movements[movement].faults[fault];
      return { tone: 'rest', words: `${copy.noRep}. ${why}` };
    }
    const count = String(countValid(after.state));
    return after.done
      ? { tone: 'end', words: `${count}. ${copy.done}` }
      : { tone: 'tick', words: count };
  }
  return cueOf(before, after, copy, movement);
};

/** Cómo acomodarse frente a la cámara. Durante el movimiento no se dice nada. */
export const cueOf = (
  before: View,
  after: View,
  copy: JudgeCopy,
  movement: MovementId,
): Announcement | null =>
  after.cue === before.cue || after.cue === 'moving'
    ? null
    : {
        tone: after.cue === 'ready' ? 'go' : null,
        words: copy.movements[movement].cues[after.cue],
      };

/** `turn` cambia aunque las palabras sean las mismas: así también se leen dos veces. */
export type Heard = { turn: number; words: string };

/** Suena, lo dice y lo deja escrito para quien usa un lector de pantalla. */
export const useAnnouncer = (
  sound: ClockSound,
  voice: Voice,
): { heard: Heard; announce: (what: Announcement | null) => void } => {
  const [heard, setHeard] = useState<Heard>({ turn: 0, words: '' });
  const announce = (what: Announcement | null): void => {
    if (!what) return;
    if (what.tone) sound.schedule([{ atMs: 0, kind: what.tone }], 0);
    voice.say(what.words);
    setHeard(({ turn }) => ({ turn: turn + 1, words: what.words }));
  };
  return { heard, announce };
};
