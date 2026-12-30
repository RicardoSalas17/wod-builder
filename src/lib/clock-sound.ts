import type { Cue } from '@/domain/clock';

/*
  Los avisos se programan completos en el reloj de audio al arrancar. Así suenan
  a tiempo aunque la pestaña quede en segundo plano, donde el navegador frena
  los temporizadores de JavaScript.
*/

const TONES: Record<Cue['kind'], { hz: number; seconds: number }> = {
  tick: { hz: 740, seconds: 0.12 },
  go: { hz: 1175, seconds: 0.55 },
  rest: { hz: 494, seconds: 0.4 },
  end: { hz: 1175, seconds: 1.4 },
};

const VOLUME = 0.32;

/** El aviso final dura 1.4 s: se suelta el audio hasta que termina. */
const RELEASE_MS = 2000;

/** Si en este tiempo el audio no arranca, se da por muerto. */
const STUCK_MS = 1000;

/** El iPhone puede decir que el audio corre cuando en realidad se quedó congelado. */
const isMoving = async (context: AudioContext): Promise<boolean> => {
  const from = context.currentTime;
  const limit = Date.now() + STUCK_MS;
  while (context.currentTime === from) {
    if (Date.now() > limit) return false;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return true;
};

/** Muestra corta para comparar el volumen con la música antes de empezar. */
const PREVIEW = [
  ['tick', 0.4],
  ['tick', 1],
  ['go', 1.6],
] as const;

/**
 * En iPhone una página no puede tener las dos cosas: o se oye aunque esté en
 * silencio y pausa la música (`loud`), o suena encima de la música y obedece al
 * silencio (`mix`). En los demás equipos no hay diferencia.
 */
export type SoundMode = 'loud' | 'mix';

export type ClockSound = {
  /** Dice si ya puede sonar. El navegador lo exige dentro de un toque o una tecla. */
  unlock: () => Promise<boolean>;
  schedule: (cues: readonly Cue[], elapsedMs: number) => void;
  cancel: () => void;
  setEnabled: (enabled: boolean) => void;
  setMode: (mode: SoundMode) => void;
  preview: () => Promise<boolean>;
  /** Avisa cuando el teléfono corta el audio (otra app, una llamada) o lo devuelve. */
  watch: (listener: (running: boolean) => void) => () => void;
};

export const createClockSound = (): ClockSound => {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let queue: { node: OscillatorNode; at: number }[] = [];
  let enabled = true;
  let mode: SoundMode = 'loud';
  /** Elemento por el que sale el sonido cuando el iPhone no deja otra vía. */
  let speaker: HTMLAudioElement | null = null;
  let inUse = false;
  let askedAt: number | null = null;
  let notify: ((running: boolean) => void) | null = null;
  let release: ReturnType<typeof setTimeout> | undefined;

  // Con el sonido apagado no se toca: en iPhone pausaría la música de la persona.
  const holdSpeaker = async (): Promise<boolean> => {
    if (!speaker || !enabled || !inUse) return true;
    try {
      await speaker.play();
      return true;
    } catch {
      return false;
    }
  };

  const dropSpeaker = (): void => {
    const old = speaker;
    speaker = null;
    if (!old) return;
    old.pause();
    // Pausarlo no basta: mientras tenga audio, el iPhone no suelta la música.
    old.srcObject = null;
  };

  const releaseAfter = (ms: number): void => {
    inUse = false;
    clearTimeout(release);
    release = setTimeout(() => speaker?.pause(), ms);
  };

  /** Le dice al iPhone cómo tratar el sonido. Devuelve si hay que usar un <audio>. */
  const claimSession = (): boolean => {
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string };
    };
    if (!audioSession) return false;
    const type = mode === 'loud' ? 'playback' : 'ambient';
    audioSession.type = type;
    // Dentro de un chat el iPhone ignora esa línea sin avisar: la reserva a marcos
    // con micrófono.
    return mode === 'loud' && audioSession.type !== type;
  };

  // El iPhone solo respeta el silencio y el bloqueo en el audio "de página". Si
  // sale por un <audio>, lo trata como música. Va en vivo y no como archivo:
  // ChatGPT bloquea los archivos de audio incrustados.
  const route = (needsSpeaker: boolean): void => {
    if (!context || !master || (needsSpeaker && speaker)) return;
    master.disconnect();
    dropSpeaker();
    if (!needsSpeaker) {
      master.connect(context.destination);
      return;
    }
    const output = context.createMediaStreamDestination();
    master.connect(output);
    const next = new Audio();
    next.srcObject = output.stream;
    next.onpause = () => {
      if (speaker === next && next.paused && inUse && enabled) notify?.(false);
    };
    next.onplaying = () => notify?.(true);
    speaker = next;
    void holdSpeaker();
  };

  const discard = (): void => {
    dropSpeaker();
    if (context) {
      context.onstatechange = null;
      context.close().catch(() => undefined);
    }
    context = null;
    master = null;
    queue = [];
    askedAt = null;
  };

  const ensure = (): { context: AudioContext; master: GainNode } => {
    if (!context || !master) {
      const needsSpeaker = claimSession();
      const created = new AudioContext();
      created.onstatechange = () => notify?.(created.state === 'running');
      context = created;
      master = created.createGain();
      master.gain.value = enabled ? VOLUME : 0;
      route(needsSpeaker);
    }
    return { context, master };
  };

  // Quita lo que aún no suena. Lo que ya empezó termina solo: el aviso final
  // coincide con el momento en que el WOD se da por terminado.
  const dropPending = (graceSeconds: number): void => {
    if (!context) return;
    const limit = context.currentTime + graceSeconds;
    queue = queue.filter(({ node, at }) => {
      if (at <= limit) return true;
      node.onended = null;
      node.disconnect();
      return false;
    });
  };

  const play = (kind: Cue['kind'], at: number): void => {
    const audio = ensure();
    const { hz, seconds } = TONES[kind];
    const oscillator = audio.context.createOscillator();
    const envelope = audio.context.createGain();

    // Onda cuadrada: atraviesa mejor el ruido de un box que un tono suave.
    oscillator.type = 'square';
    oscillator.frequency.value = hz;
    // Entrada y salida de unos milisegundos para que no truene la bocina.
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(1, at + 0.008);
    envelope.gain.setValueAtTime(1, at + seconds - 0.04);
    envelope.gain.linearRampToValueAtTime(0, at + seconds);

    oscillator.connect(envelope).connect(audio.master);
    oscillator.start(at);
    oscillator.stop(at + seconds);
    oscillator.onended = () => {
      queue = queue.filter(({ node }) => node !== oscillator);
      envelope.disconnect();
    };
    queue.push({ node: oscillator, at });
  };

  const unlock = async (): Promise<boolean> => {
    // Tras bloquear el teléfono, el audio puede quedarse sin responder para
    // siempre. Si ya pasó, este toque se usa para empezar con uno nuevo.
    if (askedAt !== null && Date.now() - askedAt > STUCK_MS) discard();
    const audio = ensure().context;
    clearTimeout(release);
    inUse = true;
    askedAt ??= Date.now();
    try {
      const [held] = await Promise.all([holdSpeaker(), audio.resume()]);
      const moving = await isMoving(audio);
      if (audio !== context) return false;
      askedAt = null;
      if (!moving) discard();
      return moving && held;
    } catch {
      return false;
    }
  };

  return {
    unlock,
    schedule: (cues, elapsedMs) => {
      dropPending(0);
      // La hora se lee una vez: leerla en cada aviso recorre los últimos si el
      // teléfono va lento.
      const start = ensure().context.currentTime;
      for (const cue of cues) {
        const delay = (cue.atMs - elapsedMs) / 1000;
        if (delay >= 0) play(cue.kind, start + delay);
      }
    },
    cancel: () => {
      dropPending(0.25);
      releaseAfter(RELEASE_MS);
    },
    setMode: (next) => {
      mode = next;
      if (context) route(claimSession());
    },
    preview: async () => {
      if (!(await unlock())) return false;
      dropPending(0);
      const start = ensure().context.currentTime;
      for (const [kind, delay] of PREVIEW) play(kind, start + delay);
      releaseAfter(PREVIEW[2][1] * 1000 + RELEASE_MS);
      return true;
    },
    watch: (listener) => {
      notify = listener;
      return () => {
        if (notify === listener) notify = null;
      };
    },
    setEnabled: (next) => {
      enabled = next;
      if (next) void holdSpeaker();
      else speaker?.pause();
      if (context && master) {
        master.gain.setTargetAtTime(
          next ? VOLUME : 0,
          context.currentTime,
          0.01,
        );
      }
    },
  };
};
