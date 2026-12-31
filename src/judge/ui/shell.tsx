'use client';

import { type CSSProperties, type ReactNode, useState } from 'react';

import { Link } from '@/i18n/navigation';
import { locales } from '@/i18n/routing';

import type { JudgeCopy, JudgeLocale } from '../copy';
import type { Post } from '../station';
import styles from './judge.module.css';
import type { Trouble } from './trouble';
import type { Flow } from './use-flow';

const PAGES = ['/coach', '/judge'] as const;

type ShellProps<R> = {
  copy: JudgeCopy;
  locale: JudgeLocale;
  page: (typeof PAGES)[number];
  flow: Flow<R>;
  /** Algo que acompaña a la persona de una pantalla a otra, como una llamada. */
  banner?: ReactNode;
  setup: (trouble: Trouble | null, onVideo: () => void) => ReactNode;
  live: (post: Post) => ReactNode;
  /** `again` repite la misma fuente: otra serie con la cámara u otro video. */
  result: (
    result: R,
    again: { label: string; onClick: () => void },
  ) => ReactNode;
};

/** Lo que rodea al juez y al coach: cabecera, carga y el paso de una pantalla a otra. */
export const Shell = <R,>({
  copy,
  locale,
  page,
  flow,
  banner,
  setup,
  live,
  result,
}: ShellProps<R>) => {
  const [picker, setPicker] = useState<HTMLInputElement | null>(null);
  const pickVideo = (): void => picker?.click();
  const { screen, origin, loaded } = flow;

  return (
    <>
      {/* Vive aquí para poder abrir otro video desde el resultado. */}
      <input
        ref={setPicker}
        type="file"
        accept="video/*"
        className={styles.picker}
        onChange={({ target }) => {
          const file = target.files?.[0];
          // Se limpia para que elegir el mismo archivo otra vez también avise.
          target.value = '';
          if (file) flow.startVideo(file);
        }}
      />

      {screen.name === 'live' ? (
        <main id="main-content">{live(screen.post)}</main>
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
          <button type="button" className={styles.finish} onClick={flow.back}>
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
              <b>WOD Builder</b>
            </Link>
            <nav aria-label={copy.pagesLabel} className={styles.pages}>
              {PAGES.map((option) => (
                <Link
                  key={option}
                  href={option}
                  aria-current={option === page ? 'page' : undefined}
                >
                  {copy.pages[option]}
                </Link>
              ))}
            </nav>
            <nav aria-label={copy.language} className={styles.languages}>
              {locales.map((option) => (
                <Link
                  key={option}
                  href={page}
                  locale={option}
                  hrefLang={option}
                  aria-current={option === locale ? 'true' : undefined}
                >
                  {option.toUpperCase()}
                </Link>
              ))}
            </nav>
          </header>
          {banner}
          <main id="main-content">
            {screen.name === 'setup'
              ? setup(screen.trouble, pickVideo)
              : result(
                  screen.result,
                  origin === 'camera'
                    ? { label: copy.result.again, onClick: flow.startCamera }
                    : { label: copy.video, onClick: pickVideo },
                )}
          </main>
        </>
      ) : null}
    </>
  );
};
