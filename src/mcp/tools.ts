import type { CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { configText } from '@/components/clock/copy';
import { explainWod } from '@/components/clock/explain';
import {
  CLOCK_KINDS,
  type ClockField,
  formatClock,
  totalMs,
} from '@/domain/clock';
import {
  buildClock,
  type ClockProblem,
  MAX_NAME,
  MAX_TEXT,
  readWodLink,
  type SharedWod,
  writeWodHash,
} from '@/domain/shared-wod';
import { defaultLocale, locales } from '@/i18n/routing';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

/*
  Lo que un asistente puede hacer con WOD Builder. Aquí no hay modelo ni llave de
  IA: el asistente de cada quien pone la inteligencia y esto pone las reglas.
*/

type Locale = (typeof locales)[number];

const COPY = { en: en.clock, es: es.clock } as const;
const MAX_LINE = 160;

/** Cómo se llama cada ajuste para el asistente; el error se lo dice con el mismo nombre. */
const PARAMS = {
  cap: 'time_cap_seconds',
  duration: 'duration_seconds',
  every: 'every_seconds',
  work: 'work_seconds',
  rest: 'rest_seconds',
  rounds: 'rounds',
} as const satisfies Record<ClockField, string>;

const language = z
  .enum(locales)
  .describe(
    'Language of the person: "es" or "en". Use it for the workout too.',
  );

export const showClockInput = z.object({
  language,
  name: z
    .string()
    .trim()
    .max(MAX_NAME)
    .default('')
    .describe('Short name of the workout. Leave empty if it has none.'),
  workout: z
    .string()
    .trim()
    .min(1)
    .max(MAX_TEXT)
    .refine(
      (text) => text.split('\n').every((line) => line.length <= MAX_LINE),
      `Keep every line under ${MAX_LINE} characters: one movement per line.`,
    )
    .describe(
      [
        'The workout as a coach writes it on a whiteboard: one movement per line, with reps and load. No markdown.',
        'A rep scheme goes alone on the first line: "21-15-9".',
        'For rounds, first line "5 rounds" (es: "5 rondas").',
        'For an EMOM or Tabata that changes movement each round, number the lines: "1) 12 cal row", "2) 10 burpees".',
      ].join(' '),
    ),
  clock: z
    .enum(CLOCK_KINDS as [string, ...string[]])
    .describe(
      'forTime: finish the work as fast as possible. amrap: as many rounds as possible in a fixed time. emom: a new round starts at every interval. tabata: work and rest intervals.',
    ),
  time_cap_seconds: z.number().optional().describe('forTime only, optional.'),
  duration_seconds: z.number().optional().describe('amrap only, required.'),
  every_seconds: z
    .number()
    .optional()
    .describe('emom only: interval length. Default 60.'),
  work_seconds: z.number().optional().describe('tabata only. Default 20.'),
  rest_seconds: z.number().optional().describe('tabata only. Default 10.'),
  rounds: z
    .number()
    .optional()
    .describe(
      'emom (required): number of intervals, so a 12 minute EMOM has 12. tabata: default 8.',
    ),
  one_movement_per_round: z
    .boolean()
    .optional()
    .describe(
      'emom only: true if each interval has a different movement, false if every interval does the whole list. Omit it if unsure.',
    ),
});

export const readLinkInput = z.object({
  language,
  link: z
    .string()
    .trim()
    .max(12_000)
    .describe('A WOD Builder link, complete, including everything after "#".'),
});

const failure = (text: string): CallToolResult => ({
  isError: true,
  content: [{ type: 'text', text }],
});

const describeProblem = ({ field, reason, min, max }: ClockProblem): string =>
  reason === 'missing'
    ? `${PARAMS[field]} is required for this clock (whole number from ${min} to ${max}). Ask the person if you don't know it.`
    : `${PARAMS[field]} must be a whole number from ${min} to ${max}.`;

const linkTo = (origin: string, locale: Locale, wod: SharedWod): string =>
  `${origin}/${locale === defaultLocale ? '' : locale}${writeWodHash(wod)}`;

/** Le regresa al asistente cómo se entendió el WOD: si no era eso, lo puede corregir. */
const describeWod = (
  { name, text, config }: SharedWod,
  locale: Locale,
): string => {
  const copy = COPY[locale];
  const total = totalMs(config);
  return [
    name ? `Name: ${name}` : null,
    `Clock: ${copy.kinds[config.kind]}, ${configText(config, copy)}`,
    // En For Time el total es el tope, no lo que dura: el renglón de arriba ya lo dice.
    total === null || config.kind === 'forTime'
      ? null
      : `Total time: ${formatClock(total / 1000)}`,
    `How WOD Builder reads it: ${explainWod(config, text, copy, locale)}`,
    text ? `Workout:\n${text}` : null,
  ]
    .filter(Boolean)
    .join('\n');
};

export const showClock = (
  input: z.output<typeof showClockInput>,
  origin: string,
): CallToolResult => {
  const clock = buildClock({
    // El esquema ya garantiza que es uno de los cuatro.
    kind: input.clock as (typeof CLOCK_KINDS)[number],
    cap: input.time_cap_seconds,
    duration: input.duration_seconds,
    every: input.every_seconds,
    work: input.work_seconds,
    rest: input.rest_seconds,
    rounds: input.rounds,
    alternate: input.one_movement_per_round,
  });
  if (!clock.ok) return failure(describeProblem(clock.problem));

  const wod: SharedWod = {
    name: input.name,
    text: input.workout.replace(/\r\n?/g, '\n'),
    config: clock.config,
  };
  const link = linkTo(origin, input.language, wod);

  return {
    content: [
      {
        type: 'text',
        text: [
          'The clock is ready and waits for the person to press Start. Do not count time in the chat.',
          describeWod(wod, input.language),
          `Link (opens it in WOD Builder, or hands it to another assistant): ${link}`,
        ].join('\n'),
      },
    ],
    structuredContent: { link, language: input.language },
  };
};

export const readLink = (
  input: z.output<typeof readLinkInput>,
): CallToolResult => {
  const wod = readWodLink(input.link);
  if (!wod) {
    return failure(
      'That link has no valid WOD Builder workout. Ask the person to copy it again from the "Copy link" button.',
    );
  }
  return {
    content: [{ type: 'text', text: describeWod(wod, input.language) }],
    structuredContent: { name: wod.name, workout: wod.text, clock: wod.config },
  };
};
