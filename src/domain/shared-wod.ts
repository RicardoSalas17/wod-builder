import {
  CLOCK_KINDS,
  type ClockConfig,
  type ClockField,
  type ClockKind,
  DEFAULT_CONFIGS,
  FIELDS,
  fieldValue,
  LIMITS,
} from './clock';

/*
  Un WOD que viaja en un enlace. Todo va después del "#", la parte que el
  navegador no manda al servidor, y en texto legible: así cualquier asistente
  puede leerlo aunque no tenga conectado WOD Builder.
*/

export type SharedWod = { name: string; text: string; config: ClockConfig };

export type ClockInput = {
  kind: ClockKind;
  /** Un ejercicio por ronda o todos juntos (solo EMOM). */
  alternate?: boolean;
} & Partial<Record<ClockField, number>>;

export type ClockProblem = {
  field: ClockField;
  reason: 'missing' | 'range';
  min: number;
  max: number;
};

export type ClockResult =
  | { ok: true; config: ClockConfig }
  | { ok: false; problem: ClockProblem };

export const MAX_NAME = 60;
export const MAX_TEXT = 1500;

/** Lo que se da por hecho si no viene. Lo demás es obligatorio: adivinar la duración sería inventar el WOD. */
const ASSUMED: { [K in ClockKind]: Partial<Record<ClockField, number>> } = {
  forTime: {},
  amrap: {},
  emom: { every: DEFAULT_CONFIGS.emom.everySec },
  tabata: {
    work: DEFAULT_CONFIGS.tabata.workSec,
    rest: DEFAULT_CONFIGS.tabata.restSec,
    rounds: DEFAULT_CONFIGS.tabata.rounds,
  },
};

const limitsOf = (
  kind: ClockKind,
  field: ClockField,
): readonly [number, number] =>
  (LIMITS[kind] as Partial<Record<ClockField, readonly [number, number]>>)[
    field
  ] ?? [0, 0];

/** Arma el reloj con datos que llegan de fuera y dice qué falla, para poder corregirlo. */
export const buildClock = (input: ClockInput): ClockResult => {
  const { kind } = input;
  const values: Partial<Record<ClockField, number>> = {};

  for (const field of FIELDS[kind]) {
    const [min, max] = limitsOf(kind, field);
    const value = input[field] ?? ASSUMED[kind][field];
    if (value === undefined) {
      // El tope es opcional: sin él, el reloj corre hasta que termines.
      if (field === 'cap') continue;
      return { ok: false, problem: { field, reason: 'missing', min, max } };
    }
    if (!Number.isInteger(value) || value < min || value > max) {
      return { ok: false, problem: { field, reason: 'range', min, max } };
    }
    values[field] = value;
  }

  const { cap = null, duration = 0, every = 0, work = 0 } = values;
  const { rest = 0, rounds = 0 } = values;
  switch (kind) {
    case 'forTime':
      return { ok: true, config: { kind, capSec: cap } };
    case 'amrap':
      return { ok: true, config: { kind, durationSec: duration } };
    case 'emom':
      return {
        ok: true,
        config: {
          kind,
          everySec: every,
          rounds,
          ...(input.alternate === undefined
            ? {}
            : { alternate: input.alternate }),
        },
      };
    case 'tabata':
      return {
        ok: true,
        config: { kind, workSec: work, restSec: rest, rounds },
      };
  }
};

/** Todo lo del WOD en la parte del enlace que va después del "#". */
export const writeWodHash = ({ name, text, config }: SharedWod): string => {
  const params = new URLSearchParams({ clock: config.kind });
  for (const field of FIELDS[config.kind]) {
    const value = fieldValue(config, field);
    if (value !== null) params.set(field, String(value));
  }
  if (config.kind === 'emom' && config.alternate !== undefined) {
    params.set('turns', config.alternate ? 'one' : 'all');
  }
  if (name) params.set('name', name);
  if (text) params.set('wod', text);
  return `#${params.toString()}`;
};

/** Lee un enlace completo o solo su "#...". Devuelve null si no trae un WOD válido. */
export const readWodLink = (link: string): SharedWod | null => {
  const start = link.indexOf('#');
  if (start === -1) return null;

  const params = new URLSearchParams(link.slice(start + 1).trim());
  const kind = CLOCK_KINDS.find((option) => option === params.get('clock'));
  if (!kind) return null;

  const input: ClockInput = { kind };
  for (const field of FIELDS[kind]) {
    const raw = params.get(field);
    if (raw !== null) input[field] = /^\d+$/.test(raw) ? Number(raw) : NaN;
  }
  const turns = params.get('turns');
  if (turns === 'one' || turns === 'all') input.alternate = turns === 'one';

  const name = (params.get('name') ?? '').trim();
  const text = (params.get('wod') ?? '').replace(/\r\n?/g, '\n').trim();
  if (name.length > MAX_NAME || text.length > MAX_TEXT) return null;

  const clock = buildClock(input);
  return clock.ok ? { name, text, config: clock.config } : null;
};
