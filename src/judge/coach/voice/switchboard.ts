import type { JudgeLocale } from '../../copy';
import { interactionFor } from './persona';

/*
  La central: conecta el navegador con Google. La llave y el pase temporal nunca salen
  de aquí; al navegador solo le llega la respuesta para abrir la conexión de audio.

  Se conecta con un pase y no con la llave porque así Google rechaza cualquier intento
  de cambiar las instrucciones a media llamada.
*/
const API = 'https://generativelanguage.googleapis.com/v1beta';

/** El pase solo sirve para conectar. Dura lo que tarda en hacerlo. */
const PASS_MS = 60_000;

/** Google no contestó la llamada. El estado dice si fue por límite de uso. */
export class SwitchboardError extends Error {
  constructor(readonly status: number) {
    super(`Gemini respondió ${status}`);
  }
}

type ConnectOptions = {
  key: string;
  locale: JudgeLocale;
  /** Lo que el navegador ofrece para abrir el audio (SDP). */
  offer: string;
  signal: AbortSignal;
};

export const connectCall = async ({
  key,
  locale,
  offer,
  signal,
}: ConnectOptions): Promise<string> => {
  const post = async <T>(
    path: string,
    body: object,
    headers: Record<string, string> = { 'x-goog-api-key': key },
  ): Promise<T> => {
    const response = await fetch(`${API}/interactions${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) throw new SwitchboardError(response.status);
    return response.json();
  };

  const { id } = await post<{ id: string }>('', interactionFor(locale));
  const call = `/${encodeURIComponent(id)}`;
  const { auth_token: pass } = await post<{ auth_token: string }>(
    `${call}/auth_tokens`,
    { expire_time: new Date(Date.now() + PASS_MS).toISOString() },
  );
  const { answer_sdp: answer } = await post<{ answer_sdp: string }>(
    `${call}:webrtc?auth_token=${encodeURIComponent(pass)}`,
    { offer_sdp: offer },
    {},
  );
  return answer;
};
