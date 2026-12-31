import { PoseLandmarker } from '@mediapipe/tasks-vision';

import type { FromWorker, ToWorker } from './messages';

/*
  El modelo corre aquí y no en la página por dos razones: el video se ve fluido
  mientras piensa, y a un worker se le puede quitar la red sin afectar a nadie más.

  Hace falta quitarla: MediaPipe manda métricas de uso a Google y no ofrece cómo
  apagarlas. El video nunca va ahí, pero la promesa de la página es que nada sale
  del navegador, así que se cumple completa.
*/

// El proyecto compila con los tipos de una página; estos son los que cambian aquí.
const scope = self as unknown as {
  fetch: typeof fetch;
  location: Location;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
  postMessage: (message: FromWorker, transfer?: Transferable[]) => void;
};

const tell = (message: FromWorker, transfer: Transferable[] = []): void =>
  scope.postMessage(message, transfer);

const download = scope.fetch.bind(scope);
let online = true;

scope.fetch = (input, init) => {
  const { origin } = new URL(new Request(input, init).url);
  return online && origin === scope.location.origin
    ? download(input, init)
    : Promise.reject(new TypeError('El juez no tiene salida a internet'));
};

// El modelo mediano y no el chico: en un gimnasio siempre hay alguien atrás, y el chico
// le ponía a la persona la pierna de quien estuviera al fondo.
const MODEL = new URL('./pose_landmarker_full.task', import.meta.url);
const LOADER = new URL(
  '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js',
  import.meta.url,
);
const BINARY = new URL(
  '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm',
  import.meta.url,
);

// Tamaños aproximados: solo mueven la barra de carga, no deciden nada.
const MODEL_BYTES = 9_400_000;
const BINARY_BYTES = 13_800_000;

const loadAll = async (): Promise<PoseLandmarker> => {
  let received = 0;
  const read = async (url: URL): Promise<Uint8Array<ArrayBuffer>> => {
    const response = await scope.fetch(url);
    if (!response.ok || !response.body) {
      throw new Error(`No se pudo bajar ${url.pathname} (${response.status})`);
    }
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      tell({
        type: 'progress',
        done: Math.min(1, received / (MODEL_BYTES + BINARY_BYTES)),
      });
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  };

  const [model, binary] = await Promise.all([read(MODEL), read(BINARY)]);
  const fileset = {
    wasmLoaderPath: LOADER.href,
    wasmBinaryPath: URL.createObjectURL(
      new Blob([binary], { type: 'application/wasm' }),
    ),
  };
  const create = (delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer: model.slice(), delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    });

  // Sin una tarjeta gráfica compatible va más lento, pero juzga igual.
  const landmarker = await create('GPU').catch(() => create('CPU'));
  URL.revokeObjectURL(fileset.wasmBinaryPath);
  return landmarker;
};

const start = async (): Promise<void> => {
  const landmarker = await loadAll();
  // Desde aquí el worker ya no puede pedir nada, ni siquiera a este sitio.
  online = false;

  // La primera lectura tarda cerca de un segundo: que pase durante la carga y no con
  // la persona viendo una pantalla negra.
  let last = 1;
  landmarker.detectForVideo(new ImageData(256, 256), last);
  scope.onmessage = ({ data: { frame, atMs } }) => {
    // El modelo truena si dos cuadros llegan con la misma hora.
    last = Math.max(last + 1, Math.round(atMs));
    const { landmarks, worldLandmarks } = landmarker.detectForVideo(
      frame,
      last,
    );
    tell(
      {
        type: 'seen',
        frame,
        image: landmarks[0] ?? null,
        world: worldLandmarks[0] ?? null,
      },
      [frame],
    );
  };
  tell({ type: 'ready' });
};

start().catch((error: unknown) =>
  tell({
    type: 'failed',
    reason: error instanceof Error ? error.message : String(error),
  }),
);
