import type { MovementId } from '../rules/movement';

/** Descarga los puntos de la serie, sin video. */
export const saveJoints = (movement: MovementId, json: string): void => {
  const url = URL.createObjectURL(
    new Blob([json], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${movement}-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
};
