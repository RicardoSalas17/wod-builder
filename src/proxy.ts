import createMiddleware from 'next-intl/middleware';
import { defaultLocale, locales } from './i18n/routing';

export default createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'as-needed',
});

export const config = {
  matcher: ['/((?!_next|api|fonts|icon|favicon.ico).*)'],
};
