/*
  De dónde salen los cuadros: la cámara o un video. El resto del juez no distingue uno
  de otro.
*/
export type Source = {
  /** Espera el siguiente cuadro y dice a qué hora pasó. null cuando ya no hay más. */
  next: () => Promise<number | null>;
  grab: () => Promise<ImageBitmap>;
  /** La cámara de la pantalla se muestra como espejo; la de atrás no. */
  isMirrored: () => boolean;
  /** Solo si el equipo tiene más de una cámara. */
  switchCamera: (() => Promise<void>) | null;
  close: () => void;
};

/** Más grande no se lee mejor, y un video en 4K haría lento cada cuadro. */
const LONGEST_SIDE = 1280;

const createVideo = (): HTMLVideoElement => {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  // Safari congela los videos que no están en la página. Este lo está, sin verse.
  video.style.cssText =
    'position:fixed;inset:auto auto 0 0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(video);
  return video;
};

type Reel = {
  next: Source['next'];
  grab: Source['grab'];
  finish: () => void;
};

const reelOf = (
  video: HTMLVideoElement,
  timeOf: (now: number, mediaSeconds: number) => number,
): Reel => {
  let finished = false;
  let stopWaiting: (() => void) | null = null;

  return {
    next: () =>
      new Promise((resolve) => {
        if (finished) {
          resolve(null);
          return;
        }
        const request = video.requestVideoFrameCallback((now, { mediaTime }) =>
          resolve(timeOf(now, mediaTime)),
        );
        stopWaiting = () => {
          video.cancelVideoFrameCallback(request);
          resolve(null);
        };
      }),
    grab: () => {
      const { videoWidth: width, videoHeight: height } = video;
      const scale = LONGEST_SIDE / Math.max(width, height);
      return scale >= 1
        ? createImageBitmap(video)
        : createImageBitmap(video, {
            resizeWidth: Math.round(width * scale),
            resizeHeight: Math.round(height * scale),
          });
    },
    finish: () => {
      finished = true;
      stopWaiting?.();
    },
  };
};

const askCamera = async (device?: string): Promise<MediaStream> => {
  if (!('mediaDevices' in navigator)) {
    throw new DOMException('Sin https no hay cámara', 'InsecureError');
  }
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...(device ? { deviceId: { exact: device } } : { facingMode: 'user' }),
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
};

const listCameras = async (): Promise<string[]> =>
  (await navigator.mediaDevices.enumerateDevices())
    .filter(({ kind }) => kind === 'videoinput')
    .map(({ deviceId }) => deviceId);

export const openCamera = async (): Promise<Source> => {
  let stream = await askCamera();
  let settings: MediaTrackSettings = {};
  let closed = false;
  const video = createVideo();
  const reel = reelOf(video, (now) => now);

  const turnOff = (): void => stream.getTracks().forEach((t) => t.stop());
  const show = async (): Promise<void> => {
    const [track] = stream.getVideoTracks();
    settings = track.getSettings();
    // Si desconectan la cámara o quitan el permiso, se termina con lo que se vio.
    track.onended = reel.finish;
    video.srcObject = stream;
    await video.play();
  };
  const close = (): void => {
    closed = true;
    reel.finish();
    turnOff();
    video.remove();
  };

  try {
    await show();
    const cameras = await listCameras();
    return {
      ...reel,
      isMirrored: () => settings.facingMode !== 'environment',
      switchCamera:
        cameras.length < 2
          ? null
          : async () => {
              const current = settings.deviceId ?? '';
              const other = (cameras.indexOf(current) + 1) % cameras.length;
              // En un teléfono solo una cámara puede estar encendida a la vez.
              turnOff();
              stream = await askCamera(cameras[other]).catch(() =>
                askCamera(current),
              );
              // Si terminaron mientras abría, nadie más apagaría esta.
              if (closed) turnOff();
              else await show();
            },
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
};

export const openVideo = async (file: File): Promise<Source> => {
  const video = createVideo();
  const url = URL.createObjectURL(file);
  // Cada video empieza en cero, pero el modelo exige tiempos que siempre avancen.
  const startedAt = performance.now();
  const reel = reelOf(video, (_, seconds) => startedAt + seconds * 1000);
  const close = (): void => {
    reel.finish();
    video.remove();
    URL.revokeObjectURL(url);
  };

  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () =>
        reject(new DOMException(video.error?.message, 'VideoError'));
      video.src = url;
    });
  } catch (error) {
    close();
    throw error;
  }

  video.onended = reel.finish;
  let playing: Promise<void> | null = null;
  return {
    grab: reel.grab,
    // Corre hasta que alguien pide el primer cuadro: si no, se perdería el inicio.
    next: () => {
      const frame = reel.next();
      // El iPhone puede negarse en modo de ahorro: el problema es el video, no un permiso.
      playing ??= video.play().catch(({ message }: Error) => {
        throw new DOMException(message, 'VideoError');
      });
      return playing.then(() => frame);
    },
    isMirrored: () => false,
    switchCamera: null,
    close,
  };
};
