import type { JudgeLocale } from '../../copy';
import { type LineEvent, readEvent, type ToolCall } from './events';
import { createMailbox } from './mailbox';
import type { CallReply } from './reply';

/** Por qué no hubo llamada, o por qué se terminó sola. */
export type CallTrouble =
  | 'denied'
  | 'noMicrophone'
  | 'closed'
  | 'busy'
  | 'failed'
  | 'dropped'
  | 'long'
  | 'quiet';

export class CallError extends Error {
  constructor(readonly trouble: CallTrouble) {
    super(trouble);
  }
}

export type Line = {
  listen: (handler: (event: LineEvent) => void) => () => void;
  /** Le manda un mensaje al coach. Si está hablando, espera solo el más nuevo. */
  tell: (message: string) => void;
  /** Le dice cómo salió lo que pidió hacer en la pantalla. */
  answer: (call: ToolCall, result: object) => void;
  setMicrophone: (on: boolean) => void;
  setSpeaker: (on: boolean) => void;
  /** Qué tan fuerte suena el coach en este instante, de 0 a 1. */
  level: () => number;
  hangUp: () => void;
};

/** Contando lo que tarda Google, más el permiso de audio de la red. */
const PATIENCE_MS = 30_000;

/** Se alcanza a mandar la despedida antes de cerrar. */
const FAREWELL_MS = 400;

const openMicrophone = async (): Promise<MediaStream> => {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'NotAllowedError') throw new CallError('denied');
    if (name === 'NotFoundError') throw new CallError('noMicrophone');
    throw new CallError('failed');
  }
};

const askForAnswer = async (
  locale: JudgeLocale,
  offer: string,
  signal: AbortSignal,
): Promise<string> => {
  const response = await fetch('/api/judge/voice', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ locale, offer }),
    signal,
  });
  const reply: CallReply = await response.json();
  if ('refused' in reply) throw new CallError(reply.refused);
  return reply.answer;
};

/** Marca y espera a que contesten. Si algo falla, no deja nada prendido. */
export const openLine = async (
  locale: JudgeLocale,
  canceled: AbortSignal,
): Promise<Line> => {
  const microphone = await openMicrophone();
  const peer = new RTCPeerConnection();
  const speaker = new Audio();
  speaker.autoplay = true;
  const handlers = new Set<(event: LineEvent) => void>();
  const tellAll = (event: LineEvent): void =>
    handlers.forEach((handler) => handler(event));

  const close = (): void => {
    for (const track of microphone.getTracks()) track.stop();
    speaker.srcObject = null;
    peer.close();
  };

  for (const track of microphone.getAudioTracks()) {
    peer.addTrack(track, microphone);
  }
  // El servicio también negocia video, aunque aquí nunca se le manda.
  peer.addTransceiver('video', { direction: 'recvonly' });
  const channel = peer.createDataChannel('events');
  const send = (event: object): void => {
    if (channel.readyState === 'open') channel.send(JSON.stringify(event));
  };
  const mailbox = createMailbox((text) =>
    send({ event_type: 'input', content: [{ type: 'text', text }] }),
  );

  const hear = ({ data }: MessageEvent<string | ArrayBuffer>): void => {
    const event = readEvent(
      typeof data === 'string' ? data : new TextDecoder().decode(data),
    );
    if (event?.kind === 'busy') mailbox.setBusy(event.busy);
    if (event) tellAll(event);
  };
  // Se escribe por el canal propio, pero Google contesta por uno que abre él.
  const attach = (one: RTCDataChannel): void => {
    one.binaryType = 'arraybuffer';
    one.addEventListener('message', hear);
  };
  attach(channel);
  peer.addEventListener('datachannel', (event) => attach(event.channel));
  peer.addEventListener('track', ({ track }) => {
    if (track.kind !== 'audio') return;
    speaker.srcObject = new MediaStream([track]);
    void speaker.play().catch(() => undefined);
  });

  // Lo mismo que `AbortSignal.any`, que todavía falta en iPhones de hace dos años.
  const waiting = new AbortController();
  const giveUp = (): void => waiting.abort();
  const patience = setTimeout(giveUp, PATIENCE_MS);
  canceled.addEventListener('abort', giveUp);

  try {
    const { signal } = waiting;
    const answered = new Promise<void>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new CallError('failed')));
      handlers.add(({ kind }) => {
        if (kind === 'connected') resolve();
      });
    });
    // Si falla antes de esperarla, que no quede como error sin atender.
    answered.catch(() => undefined);

    await peer.setLocalDescription();
    const offer = peer.localDescription?.sdp ?? '';
    const sdp = await askForAnswer(locale, offer, signal);
    await peer.setRemoteDescription({ type: 'answer', sdp });
    await answered;
    handlers.clear();
  } catch (error) {
    close();
    throw error instanceof CallError ? error : new CallError('failed');
  } finally {
    clearTimeout(patience);
  }

  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed') tellAll({ kind: 'over' });
  });
  channel.addEventListener('close', () => tellAll({ kind: 'over' }));

  return {
    listen: (handler) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    tell: mailbox.put,
    answer: ({ id, name }, result) =>
      send({
        event_type: 'function_result',
        call_id: id,
        name,
        is_error: false,
        result,
      }),
    setMicrophone: (on) => {
      for (const track of microphone.getAudioTracks()) track.enabled = on;
    },
    setSpeaker: (on) => {
      speaker.muted = !on;
    },
    level: () =>
      peer
        .getReceivers()
        .find(({ track }) => track.kind === 'audio')
        ?.getSynchronizationSources()[0]?.audioLevel ?? 0,
    hangUp: () => {
      // El micrófono se apaga ya; la despedida tarda un poco más en salir.
      for (const track of microphone.getTracks()) track.stop();
      speaker.muted = true;
      send({ event_type: 'interaction.complete' });
      setTimeout(close, FAREWELL_MS);
    },
  };
};
