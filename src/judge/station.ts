import { openPoseReader, type PoseReader } from './vision/pose-reader';
import type { Source } from './vision/source';

export type Post = { source: Source; reader: PoseReader };

/** El juez en su puesto: el modelo, que se carga una sola vez, y la cámara de turno. */
export type Station = {
  /** Regresa null si se canceló mientras abría. */
  open: (
    openSource: () => Promise<Source>,
    onProgress: (done: number) => void,
  ) => Promise<Post | null>;
  /** Apaga la cámara. El modelo se queda para la siguiente serie. */
  release: () => void;
  close: () => void;
};

export const createStation = (): Station => {
  let reading: Promise<PoseReader> | null = null;
  let source: Source | null = null;
  let turn = 0;

  const release = (): void => {
    turn += 1;
    source?.close();
    source = null;
  };

  return {
    open: async (openSource, onProgress) => {
      release();
      const mine = turn;
      // La cámara abre mucho antes que el modelo: se anota en cuanto abre para que
      // cancelar la apague en ese momento y no al terminar la descarga.
      const opening = openSource().then((opened) => {
        if (mine === turn) source = opened;
        else opened.close();
        return opened;
      });
      try {
        reading ??= openPoseReader(onProgress);
        const [opened, reader] = await Promise.all([opening, reading]);
        return mine === turn ? { source: opened, reader } : null;
      } catch (error) {
        // Si falló la cámara, el modelo sirve para el siguiente intento.
        reading?.catch(() => {
          reading = null;
        });
        if (mine !== turn) return null;
        // Si falló el modelo, la cámara no debe quedarse encendida.
        release();
        throw error;
      }
    },
    release,
    close: () => {
      release();
      reading?.then((reader) => reader.close()).catch(() => undefined);
      reading = null;
    },
  };
};
