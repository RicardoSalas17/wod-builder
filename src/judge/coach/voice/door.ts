/*
  Quién puede llamar. Son frenos sencillos: el gasto de verdad se limita en AI Studio,
  con un tope mensual, porque una conexión abierta ya no pasa por este servidor.
*/

/**
 * Donde Google solo permite ofrecer su versión de pago: el Espacio Económico Europeo,
 * Suiza y el Reino Unido. https://ai.google.dev/gemini-api/terms
 */
const PAID_ONLY = new Set(
  (
    'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO ' +
    'SK SI ES SE CH GB GF GP MQ RE YT MF AX'
  ).split(' '),
);

/** Lo que necesita saber la página antes de ofrecer la llamada. */
export type LineStatus = {
  open: boolean;
  /** Sin pago, Google puede usar lo que se diga para mejorar sus productos. */
  paid: boolean;
};

type LineSettings = { GEMINI_API_KEY?: string; GEMINI_PAID?: string };

export const statusOf = (
  headers: Headers,
  { GEMINI_API_KEY, GEMINI_PAID }: LineSettings,
): LineStatus => {
  const paid = GEMINI_PAID === 'true';
  // Vercel pone el país. En local no viene, y ahí solo llama quien desarrolla.
  const country = headers.get('x-vercel-ip-country') ?? '';
  return {
    open: Boolean(GEMINI_API_KEY) && (paid || !PAID_ONLY.has(country)),
    paid,
  };
};

/** Otra página no puede usar esta línea desde el navegador de su visitante. */
export const isOwnPage = (headers: Headers): boolean => {
  const origin = headers.get('origin') ?? '';
  return URL.canParse(origin) && new URL(origin).host === headers.get('host');
};

/** El primero de la lista es quien llama; los demás son intermediarios. */
export const callerOf = (headers: Headers): string =>
  headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';

/**
 * Deja pasar unas cuantas llamadas por persona. Vive en memoria: cada copia del
 * servidor lleva su cuenta y se borra al reiniciar.
 */
export const createLimiter = (
  most: number,
  windowMs: number,
): ((caller: string, now: number) => boolean) => {
  const calls = new Map<string, number[]>();
  return (caller, now) => {
    for (const [who, times] of calls) {
      const recent = times.filter((time) => now - time < windowMs);
      if (recent.length > 0) calls.set(who, recent);
      else calls.delete(who);
    }
    const mine = calls.get(caller) ?? [];
    if (mine.length >= most) return false;
    calls.set(caller, [...mine, now]);
    return true;
  };
};
