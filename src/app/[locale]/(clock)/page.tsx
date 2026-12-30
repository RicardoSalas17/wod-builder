import type { Metadata } from 'next';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';

import { ChatGuide } from '@/components/clock/chat-guide';
import { ClockApp } from '@/components/clock/clock-app';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('clock');
  return { title: t('metaTitle'), description: t('metaDescription') };
};

export default async function ClockPage() {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <ClockApp
      copy={messages.clock}
      locale={locale === 'es' ? 'es' : 'en'}
      chatLink={messages.connect.nav}
      chatGuide={<ChatGuide />}
    />
  );
}
