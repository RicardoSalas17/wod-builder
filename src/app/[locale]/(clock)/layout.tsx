import { Saira } from 'next/font/google';
import { getTranslations } from 'next-intl/server';

import { Floor } from '@/components/clock/floor';

import './clock.css';

// Una sola familia con ancho variable: angosta para los números, normal para leer.
const saira = Saira({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-saira',
  display: 'swap',
});

export default async function ClockLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  const t = await getTranslations('clock');

  return (
    <div className={`${saira.variable} box`}>
      <a href="#main-content" className="skip-link">
        {t('skip')}
      </a>
      <Floor />
      {children}
    </div>
  );
}
