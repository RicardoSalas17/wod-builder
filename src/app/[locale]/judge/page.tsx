import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { JUDGE_COPY, type JudgeCopy, type JudgeLocale } from '@/judge/copy';
import { Floor } from '@/judge/ui/floor';
import { JudgeApp } from '@/judge/ui/judge-app';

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
    <Floor skip={copy.skip}>
      <JudgeApp copy={copy} locale={locale} />
    </Floor>
  );
}
