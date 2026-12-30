import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createClockSound } from './clock-sound';

type Clip = {
  loop: boolean;
  play: () => Promise<void>;
  pause: () => void;
  removeAttribute: (name: string) => void;
};

type Context = { state: string; onstatechange: (() => void) | null };

/** `obeys`: si el iPhone hace caso al ajuste. Dentro de un chat lo ignora. */
const fakeBrowser = (
  obeys: boolean | null,
): { clips: Clip[]; contexts: Context[] } => {
  const clips: Clip[] = [];
  const contexts: Context[] = [];
  let type = 'auto';
  const audioSession = {
    get type() {
      return type;
    },
    set type(next: string) {
      if (obeys) type = next;
    },
  };
  const node = {
    gain: { value: 0, setTargetAtTime: vi.fn() },
    connect: vi.fn(),
  };
  vi.stubGlobal('navigator', obeys === null ? {} : { audioSession });
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running';
      onstatechange: (() => void) | null = null;
      currentTime = 0;
      destination = {};
      constructor() {
        contexts.push(this);
      }
      createGain = () => node;
      resume = async () => undefined;
    },
  );
  vi.stubGlobal(
    'Audio',
    class {
      loop = false;
      play = vi.fn(async () => undefined);
      pause = vi.fn();
      load = vi.fn();
      removeAttribute = vi.fn();
      constructor() {
        clips.push(this);
      }
    },
  );
  return { clips, contexts };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sonido con el iPhone en silencio', () => {
  it('sostiene el audio con un clip cuando el ajuste se ignora', async () => {
    const { clips } = fakeBrowser(false);
    await createClockSound().unlock();
    expect(clips).toHaveLength(1);
    expect(clips[0].loop).toBe(true);
    expect(clips[0].play).toHaveBeenCalled();
  });

  it.each([[true], [null]])(
    'no agrega nada donde no hace falta (%s)',
    async (obeys) => {
      const { clips } = fakeBrowser(obeys);
      await createClockSound().unlock();
      expect(clips).toHaveLength(0);
    },
  );

  it('no toma el audio del teléfono si el sonido está apagado', async () => {
    const { clips } = fakeBrowser(false);
    const sound = createClockSound();
    sound.setEnabled(false);
    await sound.unlock();
    expect(clips[0].play).not.toHaveBeenCalled();
  });

  it('en modo música no toma el audio del teléfono', async () => {
    const { clips } = fakeBrowser(false);
    const sound = createClockSound();
    sound.setMode('mix');
    await sound.unlock();
    expect(clips).toHaveLength(0);
  });

  it('al cambiar a modo música vacía el clip, no solo lo pausa', async () => {
    const { clips } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    sound.setMode('mix');
    expect(clips[0].removeAttribute).toHaveBeenCalledWith('src');
    sound.setMode('loud');
    expect(clips).toHaveLength(2);
    expect(clips[1].play).toHaveBeenCalled();
  });

  it('avisa cuando otra app corta el audio y cuando regresa', async () => {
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

  it('lo suelta después del aviso final, no antes', async () => {
    const { clips } = fakeBrowser(false);
    const sound = createClockSound();
    await sound.unlock();
    sound.cancel();
    vi.advanceTimersByTime(1500);
    expect(clips[0].pause).not.toHaveBeenCalled();
    vi.advanceTimersByTime(600);
    expect(clips[0].pause).toHaveBeenCalled();
  });
});
