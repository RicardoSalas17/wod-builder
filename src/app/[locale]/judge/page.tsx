import type { Metadata } from 'next';
import { Saira } from 'next/font/google';
import { getLocale } from 'next-intl/server';

import { buildFlecks } from '@/components/clock/flecks';
import { JUDGE_COPY, type JudgeCopy, type JudgeLocale } from '@/judge/copy';
import styles from '@/judge/ui/judge.module.css';
import { JudgeApp } from '@/judge/ui/judge-app';

const saira = Saira({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-saira',
  display: 'swap',
});

const TILE = 260;
const FLECKS = buildFlecks(5, 70, TILE);

const readCopy = async (): Promise<{
  locale: JudgeLocale;
  copy: JudgeCopy;
}> => {
  const locale: JudgeLocale = (await getLocale()) === 'es' ? 'es' : 'en';
  return { locale, copy: JUDGE_COPY[locale] };
};

export const generateMetadata = async (): Promise<Metadata> => {
  const { copy } = await readCopy();
  return { title: copy.metaTitle, description: copy.metaDescription };
};

export default async function JudgePage() {
  const { locale, copy } = await readCopy();

  return (
    <div className={`${saira.variable} ${styles.judge}`}>
      <a href="#main-content" className={styles.skip}>
        {copy.skip}
      </a>
      <svg className={styles.floor} aria-hidden="true">
        <pattern
          id="judge-flecks"
          width={TILE}
          height={TILE}
          patternUnits="userSpaceOnUse"
        >
          <path d={FLECKS} fill="currentColor" />
        </pattern>
        <rect width="100%" height="100%" fill="url(#judge-flecks)" />
      </svg>
      <JudgeApp copy={copy} locale={locale} />
    </div>
  );
}
