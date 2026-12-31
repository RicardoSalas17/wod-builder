'use client';

import { useEffect, useState } from 'react';

import { type ClockSound, createClockSound } from '@/lib/clock-sound';

import type { JudgeLocale } from '../copy';
import type { MovementId } from '../rules/movements';
import { createStation, type Post } from '../station';
import { openCamera, openVideo, type Source } from '../vision/source';
import { type Trouble, troubleOf } from './trouble';
import { createVoice, type Voice } from './voice';

type Screen<R> =
  | { name: 'setup'; trouble: Trouble | null }
  | { name: 'loading' }
  | { name: 'live'; post: Post }
  | { name: 'result'; result: R };

export type Flow<R> = {
  screen: Screen<R>;
  movement: MovementId;
  setMovement: (movement: MovementId) => void;
  goal: number;
  setGoal: (goal: number) => void;
  /** De dónde salió la última serie, para poder repetirla igual. */
  origin: 'camera' | 'video';
  /** Lo que lleva descargado del modelo, de 0 a 1. */
  loaded: number;
  sound: ClockSound;
  voice: Voice;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
  startCamera: () => void;
  startVideo: (file: File) => void;
  finish: (result: R) => void;
  fail: (error: unknown) => void;
  back: () => void;
};

/** De preparar a juzgar y al resultado, con lo que hay que prender y apagar en medio. */
export const useFlow = <R>(locale: JudgeLocale): Flow<R> => {
  const [station] = useState(createStation);
  const [sound] = useState(createClockSound);
  const [voice] = useState(() => createVoice(locale));
  const [screen, setScreen] = useState<Screen<R>>({
    name: 'setup',
    trouble: null,
  });
  const [movement, setMovement] = useState<MovementId>('press');
  const [goal, setGoal] = useState(5);
  const [soundOn, setSoundOn] = useState(true);
  const [loaded, setLoaded] = useState(0);
  const [origin, setOrigin] = useState<Flow<R>['origin']>('camera');

  useEffect(() => station.close, [station]);
  useEffect(() => {
    sound.setEnabled(soundOn);
    voice.setEnabled(soundOn);
  }, [sound, voice, soundOn]);

  const show = (next: Screen<R>): void => {
    setScreen(next);
    scrollTo({ top: 0, behavior: 'instant' });
  };

  const fail = (error: unknown): void => {
    const trouble = troubleOf(error);
    if (trouble === 'model') station.close();
    else station.release();
    show({ name: 'setup', trouble });
  };

  const begin = async (
    from: Flow<R>['origin'],
    openSource: () => Promise<Source>,
  ): Promise<void> => {
    // El permiso para sonar solo se da dentro del toque, no después.
    void sound.unlock();
    voice.unlock();
    setOrigin(from);
    show({ name: 'loading' });
    try {
      const post = await station.open(openSource, setLoaded);
      if (post) show({ name: 'live', post });
    } catch (error) {
      fail(error);
    }
  };

  return {
    screen,
    movement,
    setMovement,
    goal,
    setGoal,
    origin,
    loaded,
    sound,
    voice,
    soundOn,
    setSoundOn,
    startCamera: () => void begin('camera', openCamera),
    startVideo: (file) => void begin('video', () => openVideo(file)),
    finish: (result) => {
      station.release();
      sound.cancel();
      show({ name: 'result', result });
    },
    fail,
    back: () => {
      station.release();
      show({ name: 'setup', trouble: null });
    },
  };
};
