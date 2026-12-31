import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createStation } from './station';
import { openPoseReader, type PoseReader } from './vision/pose-reader';
import type { Source } from './vision/source';

vi.mock('./vision/pose-reader', () => ({ openPoseReader: vi.fn() }));

const reader: PoseReader = {
  read: () => Promise.reject(new Error('Aquí no se lee nada')),
  close: vi.fn(),
};

const createCamera = () => {
  const close = vi.fn();
  const source: Source = {
    next: async () => null,
    grab: () => Promise.reject(new Error('Aquí no hay cuadros')),
    isMirrored: () => false,
    switchCamera: null,
    close,
  };
  return { close, open: async () => source };
};

/** Un modelo que termina de bajar cuando la prueba lo decide. */
const slowModel = () => {
  let finish: (reader: PoseReader) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  vi.mocked(openPoseReader).mockReturnValueOnce(
    new Promise((resolve, reject) => {
      finish = resolve;
      fail = reject;
    }),
  );
  return { finish: () => finish(reader), fail: () => fail(new Error('404')) };
};

const settle = () => new Promise((resolve) => setTimeout(resolve));
const ignore = (): void => undefined;

describe('la cámara nunca se queda encendida', () => {
  beforeEach(() => {
    vi.mocked(openPoseReader).mockReset();
  });

  it('se apaga al cancelar, aunque el modelo siga bajando', async () => {
    const [camera, model, station] = [
      createCamera(),
      slowModel(),
      createStation(),
    ];
    const opening = station.open(camera.open, ignore);
    await settle();
    station.release();
    expect(camera.close).toHaveBeenCalledOnce();
    model.finish();
    expect(await opening).toBeNull();
  });

  it('se apaga si la cámara abre después de cancelar', async () => {
    const [camera, model, station] = [
      createCamera(),
      slowModel(),
      createStation(),
    ];
    const opening = station.open(async () => {
      await settle();
      return camera.open();
    }, ignore);
    station.release();
    model.finish();
    expect(await opening).toBeNull();
    expect(camera.close).toHaveBeenCalledOnce();
  });

  it('se apaga si falla el modelo, y el siguiente intento lo vuelve a pedir', async () => {
    const [camera, model, station] = [
      createCamera(),
      slowModel(),
      createStation(),
    ];
    const opening = station.open(camera.open, ignore);
    await settle();
    model.fail();
    await expect(opening).rejects.toThrow('404');
    expect(camera.close).toHaveBeenCalledOnce();

    vi.mocked(openPoseReader).mockResolvedValueOnce(reader);
    expect(await station.open(createCamera().open, ignore)).not.toBeNull();
    expect(openPoseReader).toHaveBeenCalledTimes(2);
  });

  it('si falla la cámara, el modelo ya cargado se aprovecha', async () => {
    const station = createStation();
    vi.mocked(openPoseReader).mockResolvedValueOnce(reader);
    const denied = Promise.reject(new DOMException('', 'NotAllowedError'));
    await expect(station.open(() => denied, ignore)).rejects.toThrow();
    expect(await station.open(createCamera().open, ignore)).not.toBeNull();
    expect(openPoseReader).toHaveBeenCalledOnce();
  });
});
