/*
  Lo que llega por el canal de datos de Gemini, reducido a lo que la app usa. Llegan más
  cosas, como el conteo de tokens; lo que no se reconoce se ignora.
*/
export type ToolCall = {
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type LineEvent =
  | { kind: 'connected' }
  /** Falso cuando ya acabó de contestar y no tiene nada pendiente. */
  | { kind: 'busy'; busy: boolean }
  | { kind: 'talking'; talking: boolean }
  | ({ kind: 'speaker' } & Speaker)
  | { kind: 'words'; id: string; text: string }
  | { kind: 'tool'; call: ToolCall }
  /** Google la va a cortar, o ya terminó. */
  | { kind: 'over' };

type Raw = {
  event_type?: string;
  status?: string;
  transcript_id?: string;
  source?: string;
  text?: string;
  call_id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
};

const parse = (data: string): Raw => {
  try {
    return JSON.parse(data) ?? {};
  } catch {
    return {};
  }
};

export const readEvent = (data: string): LineEvent | null => {
  const raw = parse(data);
  const id = raw.transcript_id ?? '';
  switch (raw.event_type) {
    case 'interaction.connected':
      return { kind: 'connected' };
    case 'interaction.status_update':
      return { kind: 'busy', busy: raw.status !== 'idle' };
    case 'output.audio.start':
      return { kind: 'talking', talking: true };
    case 'output.audio.stop':
    case 'output.interrupted':
      return { kind: 'talking', talking: false };
    case 'output.transcript.start':
      return {
        kind: 'speaker',
        id,
        who: raw.source === 'user' ? 'person' : 'coach',
      };
    case 'output.transcript.delta':
      return { kind: 'words', id, text: raw.text ?? '' };
    case 'function_call':
      return {
        kind: 'tool',
        call: {
          id: raw.call_id ?? '',
          name: raw.name ?? '',
          input: raw.arguments ?? {},
        },
      };
    case 'interaction.requires_reconnection':
    case 'interaction.completed':
    case 'interaction.cancelled':
      return { kind: 'over' };
    default:
      return null;
  }
};

type Speaker = { id: string; who: 'person' | 'coach' };

/** Lo último que se dijo en la llamada, para leerlo además de oírlo. */
export type Caption = Speaker & { words: string };

export type Captions = {
  /** Quién acaba de empezar a hablar. Sus palabras llegan un momento después. */
  next: Speaker | null;
  last: Caption | null;
};

export const NO_CAPTIONS: Captions = { next: null, last: null };

export const captionsAfter = (
  captions: Captions,
  event: LineEvent,
): Captions => {
  const { next, last } = captions;
  if (event.kind === 'speaker') {
    return { last, next: { id: event.id, who: event.who } };
  }
  if (event.kind !== 'words') return captions;
  if (last?.id === event.id) {
    return { next, last: { ...last, words: last.words + event.text } };
  }
  return next?.id === event.id
    ? { next, last: { ...next, words: event.text } }
    : captions;
};
