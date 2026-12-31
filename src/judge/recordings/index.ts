import type { Recording } from './recording';

// Cada una pesa unos 35 KB comprimida: solo se baja la que se va a usar.
const load = async (file: Promise<{ default: unknown }>): Promise<Recording> =>
  (await file).default as Recording;

export const RECORDINGS = {
  squats: () => load(import('./squats.json')),
  halfSquats: () => load(import('./half-squats.json')),
  seatedPress: () => load(import('./seated-press.json')),
  machinePress: () => load(import('./machine-press.json')),
};
