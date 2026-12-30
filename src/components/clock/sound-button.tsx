'use client';

import { Volume2, VolumeX } from 'lucide-react';

import { useClockStore } from '@/stores/use-clock-store';

import type { ClockCopy } from './copy';

type SoundButtonProps = {
  copy: ClockCopy;
  /** El reloj corre, pero el navegador no deja sonar hasta que haya un toque. */
  waiting?: boolean;
};

export const SoundButton = ({ copy, waiting = false }: SoundButtonProps) => {
  const soundOn = useClockStore((state) => state.sound);
  const toggleSound = useClockStore((state) => state.toggleSound);

  // Un icono de sonido encendido mentiría. Aquí no se cambia el ajuste: el toque
  // mismo es el permiso que falta, y lo recoge useClockCues.
  if (waiting && soundOn) {
    return (
      <button type="button" className="text-button sound-waiting">
        <VolumeX aria-hidden="true" />
        {copy.soundWaiting}
      </button>
    );
  }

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
