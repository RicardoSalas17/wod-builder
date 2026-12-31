import { describe, expect, it } from 'vitest';

import { callerOf, createLimiter, isOwnPage, statusOf } from './door';

const from = (country: string): Headers =>
  new Headers({ 'x-vercel-ip-country': country });

describe('quién puede llamar', () => {
  it('sin llave no hay línea', () => {
    expect(statusOf(from('MX'), {})).toEqual({ open: false, paid: false });
  });

  it('con la versión gratuita no se ofrece donde Google no lo permite', () => {
    const settings = { GEMINI_API_KEY: 'llave' };
    expect(statusOf(from('MX'), settings).open).toBe(true);
    expect(statusOf(from('US'), settings).open).toBe(true);
    for (const country of ['ES', 'DE', 'CH', 'GB', 'NO']) {
      expect(statusOf(from(country), settings).open).toBe(false);
    }
  });

  it('con pago se ofrece en todos lados', () => {
    const settings = { GEMINI_API_KEY: 'llave', GEMINI_PAID: 'true' };
    expect(statusOf(from('ES'), settings)).toEqual({ open: true, paid: true });
  });

  it('en local no viene el país y sí deja llamar', () => {
    const settings = { GEMINI_API_KEY: 'llave' };
    expect(statusOf(new Headers(), settings).open).toBe(true);
  });

  it('otra página no puede usar la línea', () => {
    const visit = (origin?: string): Headers =>
      new Headers({ host: 'wod.test', ...(origin ? { origin } : {}) });
    expect(isOwnPage(visit('https://wod.test'))).toBe(true);
    expect(isOwnPage(visit('https://otra.test'))).toBe(false);
    expect(isOwnPage(visit('null'))).toBe(false);
    expect(isOwnPage(visit())).toBe(false);
  });

  it('distingue a quien llama aunque pase por intermediarios', () => {
    const headers = new Headers({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9' });
    expect(callerOf(headers)).toBe('1.1.1.1');
  });

  it('frena a una persona sin frenar a las demás, y luego la deja volver', () => {
    const mayCall = createLimiter(2, 1000);
    expect([0, 10, 20].map((now) => mayCall('a', now))).toEqual([
      true,
      true,
      false,
    ]);
    expect(mayCall('b', 30)).toBe(true);
    expect(mayCall('a', 1005)).toBe(true);
    expect(mayCall('a', 1006)).toBe(false);
  });
});
