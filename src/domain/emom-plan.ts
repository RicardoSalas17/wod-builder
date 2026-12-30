/*
  En un EMOM el texto puede decir dos cosas distintas: "un ejercicio por minuto,
  por turnos" o "todo esto cada minuto" (así es Chelsea). Aquí se decide cuál es
  y qué ejercicio toca en cada ronda.
*/

export type Turn = {
  lines: string[];
  /** Rondas del ciclo en las que toca, contando desde 1. */
  slots: number[];
  rest: boolean;
};

export type EmomPlan = {
  /** Lo que no es ejercicio: "EMOM 12", notas. Se muestra, pero nunca se resalta. */
  notes: string[];
  turns: Turn[];
  /** Cada cuántas rondas se repite el ciclo. */
  cycle: number;
  /** Los ejercicios van por turnos y hay algo que resaltar. */
  alternates: boolean;
  /** El texto no aclara cómo va: conviene preguntarlo. */
  ambiguous: boolean;
};

type Label = { slots: number[]; cycle: number; rest: string };

const SEPARATOR = String.raw`(?:\.-|[:.)=–—-])`;
const MINUTE = String.raw`(?:min(?:uto|ute)?s?\.?|rondas?|rounds?)`;

const SEVERAL_MINUTES = new RegExp(
  String.raw`^${MINUTE}\s*(\d{1,2}(?:\s*(?:-|–|a|to|y|and|&|,|/)\s*\d{1,2})+)\s*${SEPARATOR}\s*(.*)$`,
  'i',
);
const ONE_MINUTE = new RegExp(
  String.raw`^${MINUTE}\s*(\d{1,2})(?:\s*${SEPARATOR}\s*|\s+|$)(.*)$`,
  'i',
);
const ODD_EVEN = new RegExp(
  String.raw`^(?:${MINUTE}\s+)?(impar(?:es)?|odd|par(?:es)?|even)(?:\s+${MINUTE})?\s*${SEPARATOR}\s*(.*)$`,
  'i',
);
const LISTED = /^(\d{1,2}|[a-h])(?:\.-\s*|[.):]\s+|-\s+)(.*)$/i;

const range = (from: number, to: number): number[] =>
  Array.from(
    { length: Math.max(0, to - from + 1) },
    (_, index) => from + index,
  );

/** "1-3" → 1, 2, 3; "1, 4 y 7" → 1, 4, 7. */
const parseSlots = (spec: string): number[] => {
  const slots = spec
    .split(/\s*(?:y|and|&|,|\/)\s*/i)
    .flatMap((part) => {
      const [from = 0, to = from] = part
        .split(/\s*(?:-|–|a|to)\s*/i)
        .map(Number);
      return range(from, to);
    })
    .filter((slot) => slot > 0);
  return [...new Set(slots)];
};

const readLabel = (line: string): Label | null => {
  const oddEven = ODD_EVEN.exec(line);
  if (oddEven) {
    const slot = /^(?:impar|odd)/i.test(oddEven[1]) ? 1 : 2;
    return { slots: [slot], cycle: 2, rest: oddEven[2] };
  }
  // "Min 1 - 10 burpees" no es "del 1 al 10": un rango lleva separador después.
  const several = SEVERAL_MINUTES.exec(line);
  const one = several ? null : ONE_MINUTE.exec(line);
  const slots = several ? parseSlots(several[1]) : one ? [Number(one[1])] : [];
  if (slots.length === 0 || slots.includes(0)) return null;
  return {
    slots,
    cycle: Math.max(...slots),
    rest: (several ?? one)?.[2] ?? '',
  };
};

/** Listas "1) 2) 3)" o "A. B. C.": solo valen si van completas y en orden. */
const readListed = (lines: readonly string[]): (Label | null)[] => {
  let expected = 1;
  const labels = lines.map((line): Label | null => {
    const match = LISTED.exec(line);
    if (!match) return null;
    const order = /\d/.test(match[1])
      ? Number(match[1])
      : match[1].toLowerCase().charCodeAt(0) - 96;
    if (order !== expected) return null;
    expected += 1;
    return { slots: [order], cycle: order, rest: match[2] };
  });
  return expected > 2 ? labels : lines.map(() => null);
};

const isNote = (line: string): boolean =>
  /\be\d{0,2}mom\b/i.test(line) ||
  /^(?:cada|every)\b/i.test(line) ||
  /^(?:altern|nota|note|ojo|tip\b|escala|scal)/i.test(line) ||
  /^(?:x\s*)?\d{1,3}\s*(?:min\w*|'|rondas?|rounds?|sets?|series)\.?$/i.test(
    line,
  ) ||
  /:$/.test(line);

/** "EMOM 10: 3 cleans" trae encabezado y ejercicio en el mismo renglón. */
const splitHeading = (line: string): string[] => {
  const match = /^((?:.*\be\d{0,2}mom\b|cada\b|every\b)[^:]*:)\s+(\S.*)$/i.exec(
    line,
  );
  return match ? [match[1], match[2]] : [line];
};

const isRest = (lines: readonly string[]): boolean =>
  lines.length > 0 &&
  lines.every((line) => /^(?:descans\w*|rest)\b(?!-)/i.test(line));

const cleanLines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim().replace(/^[-•*–]\s+/, ''))
    .filter(Boolean)
    .flatMap(splitHeading);

export const planEmom = (
  text: string,
  { everySec, alternate }: { everySec: number; alternate?: boolean },
): EmomPlan => {
  const lines = cleanLines(text);
  const byMinute = lines.map(readLabel);
  const labels = byMinute.some(Boolean) ? byMinute : readListed(lines);

  const notes: string[] = [];
  const labelled: Omit<Turn, 'rest'>[] = [];
  let cycle = 0;

  lines.forEach((line, index) => {
    const label = labels[index];
    const current = labelled.at(-1);
    if (label) {
      cycle = Math.max(cycle, label.cycle);
      labelled.push({
        slots: label.slots,
        lines: label.rest ? [label.rest] : [],
      });
    } else if (current && !isNote(line)) {
      // Un renglón suelto bajo "Min 1:" sigue siendo del minuto 1.
      current.lines.push(line);
    } else {
      notes.push(line);
    }
  });

  const written = labelled.filter((turn) => turn.lines.length > 0);
  if (written.length > 1) {
    return {
      notes,
      turns: written.map((turn) => ({ ...turn, rest: isRest(turn.lines) })),
      cycle,
      alternates: true,
      ambiguous: false,
    };
  }

  const moves = lines.filter((line) => !isNote(line));
  const heading = lines.filter(isNote).join('\n');
  // En un minuto rara vez cabe todo, así que se va por turnos. En intervalos más
  // largos lo normal es hacer la serie completa.
  const byText = /altern/i.test(heading)
    ? true
    : /\b(?:cada|every)\s+(?:minuto|minute|ronda|round)\b/i.test(heading)
      ? false
      : everySec <= 60;

  return {
    notes: lines.filter(isNote),
    turns: moves.map((line, index) => ({
      lines: [line],
      slots: [index + 1],
      rest: isRest([line]),
    })),
    cycle: moves.length,
    alternates: moves.length > 1 && (alternate ?? byText),
    ambiguous: moves.length > 1,
  };
};

/** Qué turno toca en la ronda; null si el WOD no dice nada para ella. */
export const turnAt = (plan: EmomPlan, round: number): Turn | null => {
  if (!plan.alternates) return null;
  const slot = ((Math.max(1, round) - 1) % plan.cycle) + 1;
  return plan.turns.find((turn) => turn.slots.includes(slot)) ?? null;
};
