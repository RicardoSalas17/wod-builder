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

export type ClockSound = {
  /** Se cumple cuando el navegador deja sonar, lo que exige un toque o una tecla. */
  unlock: () => Promise<void>;
  schedule: (cues: readonly Cue[], elapsedMs: number) => void;
  cancel: () => void;
  setEnabled: (enabled: boolean) => void;
};

export const createClockSound = (): ClockSound => {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let queue: { node: OscillatorNode; at: number }[] = [];
  let enabled = true;

  const ensure = (): { context: AudioContext; master: GainNode } => {
    if (!context || !master) {
      // En iPhone, sin esto el interruptor de silencio también calla el reloj.
      const { audioSession } = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (audioSession) audioSession.type = 'playback';

      context = new AudioContext();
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

  const play = (kind: Cue['kind'], delaySeconds: number): void => {
    const audio = ensure();
    const { hz, seconds } = TONES[kind];
    const at = audio.context.currentTime + delaySeconds;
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

  return {
    unlock: () => ensure().context.resume(),
    schedule: (cues, elapsedMs) => {
      dropPending(0);
      for (const cue of cues) {
        const delay = (cue.atMs - elapsedMs) / 1000;
        if (delay >= 0) play(cue.kind, delay);
      }
    },
    cancel: () => dropPending(0.25),
    setEnabled: (next) => {
      enabled = next;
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
