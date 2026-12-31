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
  const { cues, faults } = copy.movements[movement];

  if (after.calls.length > before.calls.length) {
    const { fault } = after.calls[after.calls.length - 1];
    if (fault)
      return { tone: 'rest', words: `${copy.noRep}. ${faults[fault]}` };
    const count = String(countValid(after));
    return after.done
      ? { tone: 'end', words: `${count}. ${copy.done}` }
      : { tone: 'tick', words: count };
  }
  if (after.cue !== before.cue && after.cue !== 'moving') {
    return {
      tone: after.cue === 'ready' ? 'go' : null,
      words: cues[after.cue],
    };
  }
  return null;
};

export const announce = (
  announcement: Announcement | null,
  sound: ClockSound,
  voice: Voice,
): void => {
  if (!announcement) return;
  const { tone, words } = announcement;
  if (tone) sound.schedule([{ atMs: 0, kind: tone }], 0);
  voice.say(words);
};
