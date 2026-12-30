'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import { readWodLink } from '@/domain/shared-wod';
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
import { SoundButton } from './sound-button';

type ClockAppProps = {
  copy: ClockCopy;
  locale: 'es' | 'en';
  chatLink: string;
  /** Llega armada del servidor: son textos fijos, no hace falta mandarlos como código. */
  chatGuide: ReactNode;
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

/** Un enlace compartido trae el WOD después del "#". */
const openSharedWod = (): void => {
  const wod = readWodLink(location.hash);
  if (!wod) return;
  useClockStore.getState().loadWod(wod);
  // Se quita de la dirección: al recargar no debe pisar lo que ya cambiaste.
  history.replaceState(history.state, '', location.pathname + location.search);
};

export const ClockApp = ({
  copy,
  locale,
  chatLink,
  chatGuide,
}: ClockAppProps) => {
  const [sound] = useState(createClockSound);
  const soundOn = useClockStore((state) => state.sound);
  const run = useClockStore((state) => state.run);
  const result = useClockStore((state) =>
    state.run?.markId
      ? state.marks.find((mark) => mark.id === state.run?.markId)
      : undefined,
  );

  useEffect(() => {
    void useClockStore
      .getState()
      .hydrate(readEarlyInput(INITIAL_KIND))
      .then(openSharedWod);
    // Pegar otro enlace con la página ya abierta no la recarga.
    window.addEventListener('hashchange', openSharedWod);
    return () => window.removeEventListener('hashchange', openSharedWod);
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

  const soundButton = <SoundButton copy={copy} />;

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
          <a href="#chat" className="site-chat">
            {chatLink}
          </a>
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
        {chatGuide}
      </main>
    </>
  );
};
