'use client';

import { Volume2, VolumeX } from 'lucide-react';

import { useClockStore } from '@/stores/use-clock-store';

import type { ClockCopy } from './copy';

export const SoundButton = ({ copy }: { copy: ClockCopy }) => {
  const soundOn = useClockStore((state) => state.sound);
  const toggleSound = useClockStore((state) => state.toggleSound);

  return (
    <button
      type="button"
      className="icon-button"
      aria-pressed={soundOn}
      aria-label={copy.soundToggle}
      title={soundOn ? copy.soundOn : copy.soundOff}
      onClick={toggleSound}
    >
      {soundOn ? (
        <Volume2 aria-hidden="true" />
      ) : (
        <VolumeX aria-hidden="true" />
      )}
    </button>
  );
};
