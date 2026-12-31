'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';

import { Link } from '@/i18n/navigation';
import { locales } from '@/i18n/routing';
import { createClockSound } from '@/lib/clock-sound';

import type { JudgeCopy, JudgeLocale } from '../copy';
import { MOVEMENTS, type MovementId } from '../rules/movements';
import type { Outcome } from '../session';
import { createStation, type Post } from '../station';
import { openCamera, openVideo, type Source } from '../vision/source';
import styles from './judge.module.css';
import { Live } from './live';
import { Result } from './result';
import { HowItDecides, Setup } from './setup';
import { type Trouble, troubleOf } from './trouble';
import { createVoice } from './voice';

type Screen =
  | { name: 'setup'; trouble: Trouble | null }
  | { name: 'loading' }
  | { name: 'live'; post: Post }
  | { name: 'result'; outcome: Outcome };

type Origin = 'camera' | 'video';

const SETUP: Screen = { name: 'setup', trouble: null };

type JudgeAppProps = { copy: JudgeCopy; locale: JudgeLocale };

export const JudgeApp = ({ copy, locale }: JudgeAppProps) => {
  const [station] = useState(createStation);
  const [sound] = useState(createClockSound);
  const [voice] = useState(() => createVoice(locale));
  const [screen, setScreen] = useState<Screen>(SETUP);
  const [movement, setMovement] = useState<MovementId>('press');
  const [goal, setGoal] = useState(5);
  const [soundOn, setSoundOn] = useState(true);
  const [loaded, setLoaded] = useState(0);
  const [origin, setOrigin] = useState<Origin>('camera');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => station.close, [station]);
  useEffect(() => {
    sound.setEnabled(soundOn);
    voice.setEnabled(soundOn);
  }, [sound, voice, soundOn]);

  const show = (next: Screen): void => {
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
    from: Origin,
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
  const startCamera = (): void => void begin('camera', openCamera);
  const pickVideo = (): void => fileRef.current?.click();

  const finish = (outcome: Outcome): void => {
    station.release();
    sound.cancel();
    show({ name: 'result', outcome });
  };

  return (
    <>
      {/* Vive aquí para poder abrir otro video desde el resultado. */}
      <input
        ref={fileRef}
        type="file"
        accept="video/*"
        className={styles.picker}
        onChange={({ target }) => {
          const file = target.files?.[0];
          // Se limpia para que elegir el mismo archivo otra vez también avise.
          target.value = '';
          if (file) void begin('video', () => openVideo(file));
        }}
      />

      {screen.name === 'live' ? (
        <main id="main-content">
          <Live
            copy={copy}
            movement={MOVEMENTS[movement]}
            goal={goal}
            post={screen.post}
            sound={sound}
            voice={voice}
            soundOn={soundOn}
            onSound={() => setSoundOn(!soundOn)}
            onFinish={finish}
            onTrouble={fail}
          />
        </main>
      ) : null}

      {screen.name === 'loading' ? (
        <main id="main-content" className={styles.loading}>
          <div
            className={styles.lamp}
            style={{ '--done': loaded } as CSSProperties}
            role="progressbar"
            aria-label={copy.loading}
            aria-valuenow={Math.round(loaded * 100)}
          >
            {Math.round(loaded * 100)}
          </div>
          <p>
            <strong>{copy.loading}</strong>
            {origin === 'camera' ? copy.loadingNote : null}
          </p>
          <button
            type="button"
            className={styles.finish}
            onClick={() => {
              station.release();
              show(SETUP);
            }}
          >
            {copy.cancel}
          </button>
        </main>
      ) : null}

      {screen.name === 'setup' || screen.name === 'result' ? (
        <>
          <header className={styles.top}>
            {/* Precargar el reloj bajaría su hoja de estilos sin usarla. */}
            <Link href="/" prefetch={false} className={styles.brand}>
              <span aria-hidden="true" />
              WOD Builder
            </Link>
            <nav aria-label={copy.language} className={styles.languages}>
              {locales.map((option) => (
                <Link
                  key={option}
                  href="/judge"
                  locale={option}
                  hrefLang={option}
                  aria-current={option === locale ? 'true' : undefined}
                >
                  {option.toUpperCase()}
                </Link>
              ))}
            </nav>
          </header>
          <main id="main-content">
            {screen.name === 'setup' ? (
              <>
                <Setup
                  copy={copy}
                  movement={movement}
                  goal={goal}
                  trouble={screen.trouble}
                  onMovement={setMovement}
                  onGoal={setGoal}
                  onCamera={startCamera}
                  onVideo={pickVideo}
                />
                <HowItDecides copy={copy.how} />
              </>
            ) : (
              <Result
                copy={copy}
                outcome={screen.outcome}
                againLabel={
                  origin === 'camera' ? copy.result.again : copy.video
                }
                onAgain={origin === 'camera' ? startCamera : pickVideo}
                onBack={() => show(SETUP)}
              />
            )}
          </main>
        </>
      ) : null}
    </>
  );
};
