'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Benchmark } from '@/domain/benchmarks';
import {
  type ClockConfig,
  type ClockField,
  type ClockKind,
  DEFAULT_CONFIGS,
  nudge,
} from '@/domain/clock';
import { detectClock } from '@/domain/detect-clock';
import { createId } from '@/domain/ids';
import type { SharedWod } from '@/domain/shared-wod';
import {
  createRun,
  elapsedOf,
  isStale,
  type Mark,
  pauseRun,
  resumeRun,
  toMark,
  type WorkoutRun,
} from '@/domain/workout-run';

const MAX_MARKS = 50;

/** El reloj con el que llega la página desde el servidor. */
export const INITIAL_KIND: ClockKind = 'forTime';

type ClockState = {
  /** Falso hasta leer lo guardado; evita pintar algo distinto a lo del servidor. */
  ready: boolean;
  name: string;
  text: string;
  kind: ClockKind;
  /** Cada reloj recuerda sus ajustes aunque cambies de uno a otro. */
  configs: Record<ClockKind, ClockConfig>;
  /** Último reloj deducido del texto, para no pisar lo que se ajustó a mano. */
  detectedKey: string | null;
  sound: boolean;
  run: WorkoutRun | null;
  marks: Mark[];
  /** Recupera lo guardado; lo que ya se escribió en esta visita le gana. */
  hydrate: (early: {
    name: string;
    text: string;
    kind: ClockKind | null;
  }) => Promise<void>;
  setName: (name: string) => void;
  setText: (text: string) => void;
  clearWod: () => void;
  pickBenchmark: (benchmark: Benchmark, locale: 'es' | 'en') => void;
  setKind: (kind: ClockKind) => void;
  nudgeField: (field: ClockField, direction: 1 | -1) => void;
  setAlternate: (alternate: boolean) => void;
  toggleSound: () => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  /** Vuelve a la preparación con el mismo WOD. */
  restart: () => void;
  addRound: (elapsedMs: number) => void;
  undoRound: () => void;
  /** Marca la última serie y termina en el mismo instante. */
  completeSet: () => void;
  finish: () => void;
  close: () => void;
  nudgeReps: (direction: 1 | -1) => void;
  /** Deja un WOD listo para empezar, sin tocar el que esté corriendo. */
  loadWod: (wod: SharedWod) => void;
  loadMark: (mark: Mark) => void;
  removeMark: (id: string) => void;
};

/** Con otro WOD, la elección "uno por minuto / todos" del anterior ya no aplica. */
const forgetTurns = (
  configs: ClockState['configs'],
): ClockState['configs'] => ({
  ...configs,
  emom: { ...configs.emom, alternate: undefined } as ClockConfig,
});

const withDetection = (
  state: ClockState,
  next: { name: string; text: string },
): Partial<ClockState> => {
  const detected = detectClock(`${next.name}\n${next.text}`);
  const key = detected ? JSON.stringify(detected) : null;
  const configs = next.text.trim() ? state.configs : forgetTurns(state.configs);

  // Solo actúa cuando lo escrito cambia de reloj. Si después lo mueves a mano,
  // seguir escribiendo movimientos no te lo regresa.
  if (!detected || key === state.detectedKey) {
    return { ...next, configs, detectedKey: key };
  }
  return {
    ...next,
    detectedKey: key,
    kind: detected.kind,
    configs: {
      ...configs,
      [detected.kind]: { ...configs[detected.kind], ...detected },
    },
  };
};

const withWod = (
  { configs }: ClockState,
  { name, text, config }: SharedWod,
): Partial<ClockState> => ({
  name,
  text,
  kind: config.kind,
  configs: { ...configs, [config.kind]: config },
  detectedKey: JSON.stringify(detectClock(`${name}\n${text}`)),
});

const closeRun = (
  run: WorkoutRun,
  marks: Mark[],
  now: number,
): Partial<ClockState> => {
  const mark = toMark(run, now, createId('mark'));
  return {
    run: { ...pauseRun(run, now), markId: mark.id },
    marks: [mark, ...marks].slice(0, MAX_MARKS),
  };
};

export const useClockStore = create<ClockState>()(
  persist(
    (set, get) => ({
      ready: false,
      name: '',
      text: '',
      kind: INITIAL_KIND,
      configs: DEFAULT_CONFIGS,
      detectedKey: null,
      sound: true,
      run: null,
      marks: [],
      hydrate: async (early) => {
        // Con el almacenamiento bloqueado (cookies apagadas, o el marco de un
        // chat) no hay nada que leer, pero el reloj debe funcionar igual.
        await useClockStore.persist?.rehydrate();
        const { run, setName, setText, setKind } = get();
        if (early.name) setName(early.name);
        if (early.text) setText(early.text);
        if (early.kind) setKind(early.kind);
        set({
          ready: true,
          run: run && !run.markId && !isStale(run, Date.now()) ? run : null,
        });
      },
      setName: (name) =>
        set((state) => withDetection(state, { name, text: state.text })),
      setText: (text) =>
        set((state) => withDetection(state, { name: state.name, text })),
      clearWod: () =>
        set(({ configs }) => ({
          name: '',
          text: '',
          detectedKey: null,
          configs: forgetTurns(configs),
        })),
      pickBenchmark: ({ name, text, config }, locale) =>
        set((state) => ({
          name,
          text: text[locale],
          kind: config.kind,
          configs: { ...state.configs, [config.kind]: config },
          detectedKey: JSON.stringify(detectClock(`${name}\n${text[locale]}`)),
        })),
      setKind: (kind) => set({ kind }),
      nudgeField: (field, direction) =>
        set((state) => ({
          configs: {
            ...state.configs,
            [state.kind]: nudge(state.configs[state.kind], field, direction),
          },
        })),
      setAlternate: (alternate) =>
        set(({ configs }) => ({
          configs: {
            ...configs,
            emom: { ...configs.emom, alternate } as ClockConfig,
          },
        })),
      toggleSound: () => set((state) => ({ sound: !state.sound })),
      start: () =>
        set((state) => ({
          run: createRun(
            {
              config: state.configs[state.kind],
              name: state.name.trim(),
              text: state.text.trim(),
            },
            Date.now(),
          ),
        })),
      pause: () =>
        set(({ run }) => (run ? { run: pauseRun(run, Date.now()) } : {})),
      resume: () =>
        set(({ run }) => (run ? { run: resumeRun(run, Date.now()) } : {})),
      // Con lo que está corriendo, no con el formulario: pudo cambiar después.
      restart: () =>
        set(({ run }) => (run ? { run: createRun(run, Date.now()) } : {})),
      addRound: (elapsedMs) =>
        set(({ run }) =>
          run && elapsedMs > 0
            ? { run: { ...run, rounds: [...run.rounds, elapsedMs] } }
            : {},
        ),
      undoRound: () =>
        set(({ run }) =>
          run ? { run: { ...run, rounds: run.rounds.slice(0, -1) } } : {},
        ),
      completeSet: () =>
        set(({ run, marks }) => {
          if (!run || run.markId) return {};
          const now = Date.now();
          const rounds = [...run.rounds, elapsedOf(run, now)];
          return closeRun({ ...run, rounds }, marks, now);
        }),
      finish: () =>
        set(({ run, marks }) =>
          !run || run.markId ? {} : closeRun(run, marks, Date.now()),
        ),
      close: () => set({ run: null }),
      nudgeReps: (direction) =>
        set(({ run, marks }) => ({
          marks: marks.map((mark) =>
            mark.id === run?.markId
              ? { ...mark, reps: Math.max(0, mark.reps + direction) }
              : mark,
          ),
        })),
      loadWod: (wod) => set((state) => withWod(state, wod)),
      loadMark: (mark) =>
        set((state) => ({ ...withWod(state, mark), run: null })),
      removeMark: (id) =>
        set(({ marks }) => ({ marks: marks.filter((mark) => mark.id !== id) })),
    }),
    {
      name: 'wod-clock',
      version: 1,
      skipHydration: true,
      partialize: ({
        name,
        text,
        kind,
        configs,
        detectedKey,
        sound,
        run,
        marks,
      }) => ({
        name,
        text,
        kind,
        configs,
        detectedKey,
        sound,
        run,
        marks,
      }),
    },
  ),
);
