import type { Movement, MovementId } from './movement';
import { press } from './press';
import { squat } from './squat';

export type { Movement, MovementId };

/** Primero el que se puede hacer sentado: es el más fácil de probar. */
export const MOVEMENT_IDS: readonly MovementId[] = ['press', 'squat'];

export const MOVEMENTS: Record<MovementId, Movement> = { press, squat };
