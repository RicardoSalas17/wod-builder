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

/** Medio segundo de silencio en WAV. Se arma aquí para no depender de un archivo. */
const silentClip = (): string => {
  const rate = 8000;
  const samples = rate / 2;
  // En WAV de 8 bits el silencio es 128, no 0.
  const bytes = new Uint8Array(44 + samples).fill(128, 44);
  const view = new DataView(bytes.buffer);
  const write = (at: number, text: string): void =>
    [...text].forEach((letter, index) => {
      bytes[at + index] = letter.charCodeAt(0);
    });

  write(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  write(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  write(36, 'data');
  view.setUint32(40, samples, true);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`;
};

/** El aviso final dura 1.4 s: se suelta el audio hasta que termina. */
const RELEASE_MS = 2000;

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
  /** Se cumple cuando el navegador deja sonar, lo que exige un toque o una tecla. */
  unlock: () => Promise<void>;
  schedule: (cues: readonly Cue[], elapsedMs: number) => void;
  cancel: () => void;
  setEnabled: (enabled: boolean) => void;
  setMode: (mode: SoundMode) => void;
  preview: () => Promise<void>;
  /** Avisa cuando el teléfono corta el audio (otra app, una llamada) o lo devuelve. */
  watch: (listener: (running: boolean) => void) => () => void;
};

export const createClockSound = (): ClockSound => {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let queue: { node: OscillatorNode; at: number }[] = [];
  let enabled = true;
  let mode: SoundMode = 'loud';
  let silence: HTMLAudioElement | null = null;
  let inUse = false;
  let notify: ((running: boolean) => void) | null = null;
  let release: ReturnType<typeof setTimeout> | undefined;

  // Con el sonido apagado no se toca: en iPhone pausaría la música de la persona.
  const holdSilence = (): void => {
    if (!silence || !enabled || !inUse) return;
    silence.play().catch(() => undefined);
  };

  const releaseAfter = (ms: number): void => {
    inUse = false;
    clearTimeout(release);
    release = setTimeout(() => silence?.pause(), ms);
  };

  const applyMode = (): void => {
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string };
    };
    if (!audioSession) return;
    const type = mode === 'loud' ? 'playback' : 'ambient';
    audioSession.type = type;

    // Dentro de un chat el iPhone ignora esa línea sin avisar (la reserva a
    // marcos con micrófono). Un <audio> en silencio logra lo mismo.
    if (mode === 'loud' && audioSession.type !== type) {
      if (!silence) {
        silence = new Audio(silentClip());
        silence.loop = true;
      }
      holdSilence();
    } else if (silence) {
      // Pausarlo no basta: mientras tenga audio, el iPhone no suelta la música.
      silence.pause();
      silence.removeAttribute('src');
      silence.load();
      silence = null;
    }
  };

  const ensure = (): { context: AudioContext; master: GainNode } => {
    if (!context || !master) {
      applyMode();
      const created = new AudioContext();
      created.onstatechange = () => notify?.(created.state === 'running');
      context = created;
      master = context.createGain();
      master.gain.value = enabled ? VOLUME : 0;
      master.connect(context.destination);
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

  const unlock = (): Promise<void> => {
    const audio = ensure();
    clearTimeout(release);
    inUse = true;
    holdSilence();
    return audio.context.resume();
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
      if (context) applyMode();
    },
    preview: async () => {
      await unlock();
      dropPending(0);
      const start = ensure().context.currentTime;
      for (const [kind, delay] of PREVIEW) play(kind, start + delay);
      releaseAfter(PREVIEW[2][1] * 1000 + RELEASE_MS);
    },
    watch: (listener) => {
      notify = listener;
      return () => {
        if (notify === listener) notify = null;
      };
    },
    setEnabled: (next) => {
      enabled = next;
      if (next) holdSilence();
      else silence?.pause();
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
