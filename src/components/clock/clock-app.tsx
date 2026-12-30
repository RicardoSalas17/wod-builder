'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Mark } from '@/domain/workout-run';
import { Link } from '@/i18n/navigation';
import { locales } from '@/i18n/routing';
import { createClockSound } from '@/lib/clock-sound';
import { INITIAL_KIND, useClockStore } from '@/stores/use-clock-store';

import { ClockSetup } from './clock-setup';
import type { ClockCopy } from './copy';
import { readEarlyInput } from './early-input';
import { MarksList } from './marks-list';
import { ResultScreen } from './result-screen';
import { RunScreen } from './run-screen';

type ClockAppProps = {
  copy: ClockCopy;
  locale: 'es' | 'en';
};

/** El disco de una pantalla crece hasta la otra. Sin soporte, el cambio es directo. */
const withTransition = (update: () => void): void => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !document.startViewTransition) {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
};

export const ClockApp = ({ copy, locale }: ClockAppProps) => {
  const [sound] = useState(createClockSound);
  const soundOn = useClockStore((state) => state.sound);
  const toggleSound = useClockStore((state) => state.toggleSound);
  const run = useClockStore((state) => state.run);
  const result = useClockStore((state) =>
    state.run?.markId
      ? state.marks.find((mark) => mark.id === state.run?.markId)
      : undefined,
  );

  useEffect(() => {
    void useClockStore.getState().hydrate(readEarlyInput(INITIAL_KIND));
  }, []);
  useEffect(() => sound.setEnabled(soundOn), [sound, soundOn]);

  const { start, close, loadMark } = useClockStore.getState();

  const begin = (): void => {
    // El permiso para sonar solo se da dentro del toque, no después.
    void sound.unlock();
    withTransition(() => {
      start();
      scrollTo({ top: 0, behavior: 'instant' });
    });
  };
  const exit = (): void => withTransition(close);
  const repeat = (mark: Mark): void => {
    loadMark(mark);
    begin();
  };
  // Desde el historial solo lo deja listo: un toque sin querer no debe echar a
  // andar el conteo.
  const prepare = (mark: Mark): void => {
    loadMark(mark);
    scrollTo({ top: 0 });
  };

  const soundButton = (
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

  if (run && result) {
    return (
      <main id="main-content">
        <ResultScreen
          key={result.id}
          copy={copy}
          mark={result}
          onClose={exit}
          onRepeat={() => repeat(result)}
        />
      </main>
    );
  }

  if (run && !run.markId) {
    return (
      <main id="main-content">
        <RunScreen
          key={run.startedAt}
          copy={copy}
          run={run}
          sound={sound}
          soundButton={soundButton}
          onExit={exit}
        />
      </main>
    );
  }

  return (
    <>
      <header className="site-top">
        <Link href="/" className="brand">
          <span className="brand-plate" aria-hidden="true" />
          WOD Builder
        </Link>
        <div className="site-actions">
          <nav aria-label={copy.language} className="languages">
            {locales.map((option) => (
              <Link
                key={option}
                href="/"
                locale={option}
                hrefLang={option}
                aria-current={option === locale ? 'true' : undefined}
              >
                {option.toUpperCase()}
              </Link>
            ))}
          </nav>
          {soundButton}
        </div>
      </header>
      <main id="main-content">
        <ClockSetup copy={copy} locale={locale} onStart={begin} />
        <MarksList copy={copy} locale={locale} onRepeat={prepare} />
      </main>
    </>
  );
};
