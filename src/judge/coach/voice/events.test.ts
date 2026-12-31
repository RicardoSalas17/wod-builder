import { describe, expect, it } from 'vitest';

import { captionsAfter, NO_CAPTIONS, readEvent } from './events';

/** Tal como llegan por el canal de datos. */
const raw = (event_type: string, rest: object = {}): string =>
  JSON.stringify({ event_type, ...rest });

const captionsOf = (...messages: string[]) =>
  messages.reduce((captions, message) => {
    const event = readEvent(message);
    return event ? captionsAfter(captions, event) : captions;
  }, NO_CAPTIONS).last;

describe('lo que llega de Gemini', () => {
  it('sabe cuándo está libre', () => {
    const status = (value: string) =>
      readEvent(raw('interaction.status_update', { status: value }));
    expect(status('in_progress')).toEqual({ kind: 'busy', busy: true });
    expect(status('requires_action')).toEqual({ kind: 'busy', busy: true });
    expect(status('idle')).toEqual({ kind: 'busy', busy: false });
  });

  it('lee lo que el coach pide hacer', () => {
    const event = readEvent(
      raw('function_call', {
        call_id: 'call_1',
        name: 'start_set',
        arguments: { movement: 'squat', reps: 5 },
      }),
    );
    expect(event).toEqual({
      kind: 'tool',
      call: {
        id: 'call_1',
        name: 'start_set',
        input: { movement: 'squat', reps: 5 },
      },
    });
  });

  it('ignora lo que no conoce o no se entiende', () => {
    expect(readEvent(raw('usage_update', { total: 3 }))).toBeNull();
    expect(readEvent('esto no es json')).toBeNull();
    expect(readEvent('null')).toBeNull();
  });

  it('junta las palabras de cada quien', () => {
    const person = [
      raw('output.transcript.start', { transcript_id: 'a', source: 'user' }),
      raw('output.transcript.delta', { transcript_id: 'a', text: 'Va, otra' }),
    ];
    const coach = [
      raw('output.transcript.start', { transcript_id: 'b', source: 'model' }),
      raw('output.transcript.delta', { transcript_id: 'b', text: 'Ponte ' }),
      raw('output.transcript.delta', { transcript_id: 'b', text: 'de lado' }),
    ];
    expect(captionsOf(...person)).toEqual({
      id: 'a',
      who: 'person',
      words: 'Va, otra',
    });
    // Mientras el coach no dice nada, se sigue leyendo a la persona.
    expect(captionsOf(...person, coach[0])?.words).toBe('Va, otra');
    expect(captionsOf(...person, ...coach)).toEqual({
      id: 'b',
      who: 'coach',
      words: 'Ponte de lado',
    });
  });
});
