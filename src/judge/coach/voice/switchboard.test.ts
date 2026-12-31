import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectCall, SwitchboardError } from './switchboard';

type Sent = { url: string; headers: Record<string, string>; body: unknown };

/** Google de mentira: contesta en orden y guarda lo que le pidieron. */
const pretend = (...replies: { status?: number; body: object }[]): Sent[] => {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)),
    });
    const { status = 200, body } = replies[sent.length - 1];
    return new Response(JSON.stringify(body), { status });
  });
  return sent;
};

const call = () =>
  connectCall({
    key: 'secreta',
    locale: 'es',
    offer: 'v=0 oferta',
    signal: new AbortController().signal,
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('la central', () => {
  it('conecta con un pase y solo devuelve la respuesta de audio', async () => {
    const sent = pretend(
      { body: { id: 'id/1' } },
      { body: { auth_token: 'auth_tokens/abc' } },
      { body: { answer_sdp: 'v=0 respuesta' } },
    );
    expect(await call()).toBe('v=0 respuesta');

    const [create, pass, connect] = sent;
    expect(create.body).toMatchObject({ model: 'gemini-live-1', store: false });
    expect(create.headers['x-goog-api-key']).toBe('secreta');
    expect(pass.url).toContain('/interactions/id%2F1/auth_tokens');
    // Con el pase, Google rechaza que alguien cambie las instrucciones.
    expect(connect.url).toContain('auth_token=auth_tokens%2Fabc');
    expect(connect.headers).not.toHaveProperty('x-goog-api-key');
    expect(connect.body).toEqual({ offer_sdp: 'v=0 oferta' });
  });

  it('avisa con qué estado se negó Google', async () => {
    pretend({ status: 429, body: { error: { message: 'cuota' } } });
    await expect(call()).rejects.toEqual(new SwitchboardError(429));
  });
});
