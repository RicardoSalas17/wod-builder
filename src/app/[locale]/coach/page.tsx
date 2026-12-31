import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { COACH_COPY, type CoachCopy } from '@/judge/coach/copy';
import styles from '@/judge/coach/ui/coach.module.css';
import { CoachApp } from '@/judge/coach/ui/coach-app';
import type { JudgeLocale } from '@/judge/copy';
import { Floor } from '@/judge/ui/floor';

const readCopy = async (): Promise<{
  locale: JudgeLocale;
  copy: CoachCopy;
}> => {
  const locale: JudgeLocale = (await getLocale()) === 'es' ? 'es' : 'en';
  return { locale, copy: COACH_COPY[locale] };
};

export const generateMetadata = async (): Promise<Metadata> => {
  const { copy } = await readCopy();
  return { title: copy.metaTitle, description: copy.metaDescription };
};

export default async function CoachPage() {
  const { locale, copy } = await readCopy();

  return (
    <Floor skip={copy.skip}>
      <div className={styles.coach}>
        <CoachApp copy={copy} locale={locale} />
      </div>
    </Floor>
  );
}
