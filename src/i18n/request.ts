import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';

import { locales } from './routing';

export default getRequestConfig(async ({ locale: explicitLocale }) => {
  // `locale` solo llega cuando alguien lo pasa a mano. Antes, todo lo demás
  // (menú, pie, textos de cliente) caía al inglés; ahora se lee de la URL.
  const locale = explicitLocale ?? (await rootParams.locale());

  if (!hasLocale(locales, locale)) {
    notFound();
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
