import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createClockSound } from './clock-sound';

type Speaker = {
  srcObject: unknown;
  paused: boolean;
  play: () => Promise<void>;
  pause: () => void;
  onpause: (() => void) | null;
};
type Context = {
  state: string;
  onstatechange: (() => void) | null;
  frozen: boolean;
  destination: object;
  resume: () => Promise<void>;
  close: () => Promise<void>;
};
type Browser = {
  speakers: Speaker[];
  contexts: Context[];
  /** Por dónde sale el sonido ahora mismo. */
  output: () => unknown;
};

const STREAM = { stream: 'en vivo' };

/** `obeys`: si el iPhone hace caso al ajuste. Dentro de un chat lo ignora. */
const fakeBrowser = (obeys: boolean | null): Browser => {
  const speakers: Speaker[] = [];
  const contexts: Context[] = [];
  let output: unknown = null;
  let type = 'auto';
  const audioSession = {
    get type() {
      return type;
    },
    set type(next: string) {
      if (obeys) type = next;
    },
  };
  const master = {
    gain: { value: 0, setTargetAtTime: vi.fn() },
    connect: (target: unknown) => {
      output = target;
    },
    disconnect: () => {
      output = null;
    },
  };
  vi.stubGlobal('navigator', obeys === null ? {} : { audioSession });
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running';
      onstatechange: (() => void) | null = null;
      frozen = false;
      time = 0;
      destination = {};
      constructor() {
        contexts.push(this);
      }
      get currentTime() {
        if (!this.frozen) this.time += 0.01;
        return this.time;
      }
      createGain = () => master;
      createMediaStreamDestination = () => STREAM;
      resume = async () => undefined;
      close = vi.fn(async () => undefined);
    },
  );
  vi.stubGlobal(
    'Audio',
    class {
      srcObject: unknown = null;
      paused = true;
      onpause: (() => void) | null = null;
      play = vi.fn(async () => {
        this.paused = false;
      });
      pause = vi.fn(() => {
        this.paused = true;
      });
      constructor() {
        speakers.push(this);
      }
    },
  );
  return { speakers, contexts, output: () => output };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sonido con el iPhone en silencio', () => {
  it('sale por un <audio> en vivo cuando el ajuste se ignora', async () => {
    const { speakers, output } = fakeBrowser(false);
    expect(await createClockSound().unlock()).toBe(true);
    expect(speakers).toHaveLength(1);
    expect(speakers[0].srcObject).toBe(STREAM.stream);
    expect(speakers[0].play).toHaveBeenCalled();
    expect(output()).toBe(STREAM);
  });

  it.each([[true], [null]])(
    'sale directo donde no hace falta (%s)',
    async (obeys) => {
      const { speakers, contexts, output } = fakeBrowser(obeys);
      await createClockSound().unlock();
      expect(speakers).toHaveLength(0);
      expect(output()).toBe(contexts[0].destination);
    },
  );

  it('no toma el audio del teléfono si el sonido está apagado', async () => {
    const { speakers } = fakeBrowser(false);
    const sound = createClockSound();
    sound.setEnabled(false);
    await sound.unlock();
    expect(speakers[0].play).not.toHaveBeenCalled();
  });

  it('en modo música no toma el audio del teléfono', async () => {
    const { speakers, contexts, output } = fakeBrowser(false);
    const sound = createClockSound();
    sound.setMode('mix');
    await sound.unlock();
    expect(speakers).toHaveLength(0);
    expect(output()).toBe(contexts[0].destination);
  });

  it('al cambiar de modo cambia la salida y suelta el <audio>', async () => {
    const { speakers, contexts, output } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    sound.setMode('mix');
    expect(speakers[0].srcObject).toBeNull();
    expect(output()).toBe(contexts[0].destination);
    sound.setMode('loud');
    expect(speakers[1].play).toHaveBeenCalled();
    expect(output()).toBe(STREAM);
  });

  it('lo suelta después del aviso final, no antes', async () => {
    const { speakers } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    sound.cancel();
    vi.advanceTimersByTime(1500);
    expect(speakers[0].pause).not.toHaveBeenCalled();
    vi.advanceTimersByTime(600);
    expect(speakers[0].pause).toHaveBeenCalled();
  });
});

describe('cuando el teléfono corta el audio', () => {
  it('avisa del corte y del regreso', async () => {
    const { contexts } = fakeBrowser(false);
    const sound = createClockSound();
    const heard = vi.fn();
    const unwatch = sound.watch(heard);
    await sound.unlock();

    contexts[0].state = 'interrupted';
    contexts[0].onstatechange?.();
    contexts[0].state = 'running';
    contexts[0].onstatechange?.();
    expect(heard.mock.calls).toEqual([[false], [true]]);

    unwatch();
    contexts[0].onstatechange?.();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('avisa si otra app pausa el <audio>, pero no si lo pausa el reloj', async () => {
    const { speakers } = fakeBrowser(false);
    const sound = createClockSound();
    const heard = vi.fn();
    sound.watch(heard);
    await sound.unlock();
    speakers[0].paused = true;
    speakers[0].onpause?.();
    expect(heard.mock.calls).toEqual([[false]]);

    sound.setEnabled(false);
    speakers[0].onpause?.();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('un audio congelado se cambia por uno nuevo', async () => {
    const { contexts } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    contexts[0].frozen = true;
    const stuck = sound.unlock();
    await vi.advanceTimersByTimeAsync(1100);
    expect(await stuck).toBe(false);
    expect(contexts[0].close).toHaveBeenCalled();
    expect(await sound.unlock()).toBe(true);
    expect(contexts).toHaveLength(2);
  });

  it('un audio que nunca responde no bloquea el siguiente toque', async () => {
    const { contexts } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    contexts[0].resume = () => new Promise(() => undefined);
    void sound.unlock();
    // Dos toques seguidos no deben tirar el que apenas arranca.
    void sound.unlock();
    expect(contexts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await sound.unlock()).toBe(true);
    expect(contexts).toHaveLength(2);
  });
});
