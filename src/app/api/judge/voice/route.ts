import { z } from 'zod';

import {
  callerOf,
  createLimiter,
  isOwnPage,
  type LineStatus,
  statusOf,
} from '@/judge/coach/voice/door';
import type { CallReply } from '@/judge/coach/voice/reply';
import { connectCall, SwitchboardError } from '@/judge/coach/voice/switchboard';

/** Google casi siempre contesta en 2 segundos, pero ha llegado a tardar 7. */
export const maxDuration = 30;
const PATIENCE_MS = 25_000;

const mayCall = createLimiter(6, 10 * 60_000);

const callSchema = z.object({
  locale: z.enum(['en', 'es']),
  offer: z.string().startsWith('v=0').max(20_000),
});

const reply = (body: CallReply | LineStatus, status = 200): Response =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const lineOf = (request: Request): LineStatus =>
  statusOf(request.headers, {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_PAID: process.env.GEMINI_PAID,
  });

/** Si hay línea y con qué condiciones, para no ofrecer una llamada que no va a entrar. */
export const GET = (request: Request): Response => reply(lineOf(request));

export const POST = async (request: Request): Promise<Response> => {
  const key = process.env.GEMINI_API_KEY;
  if (!isOwnPage(request.headers)) return reply({ refused: 'closed' }, 403);
  if (!key || !lineOf(request).open) return reply({ refused: 'closed' }, 503);

  const call = callSchema.safeParse(await request.json().catch(() => null));
  if (!call.success) return reply({ refused: 'failed' }, 400);
  if (!mayCall(callerOf(request.headers), Date.now())) {
    return reply({ refused: 'busy' }, 429);
  }

  try {
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(PATIENCE_MS),
    ]);
    return reply({ answer: await connectCall({ key, signal, ...call.data }) });
  } catch (error) {
    const status = error instanceof SwitchboardError ? error.status : 0;
    // Solo el número: el detalle de Google podría traer datos del proyecto.
    console.error('La llamada con Gemini no entró. Estado:', status);
    return status === 429
      ? reply({ refused: 'busy' }, 429)
      : reply({ refused: 'failed' }, 502);
  }
};
