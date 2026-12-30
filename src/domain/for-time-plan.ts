import { cleanLines, isNote, readList } from './wod-lines';

/*
  Un For Time se escribe de tres maneras y cada una avanza distinto:
  "21-15-9" (las repeticiones cambian), "5 rondas" (se repite igual) o una lista
  que se hace una vez en orden. Si no queda claro cuál es, no se adivina: el
  reloj funciona igual, solo que sin decir qué toca.
*/

export type WorkSet = {
  /** Cómo se nombra en corto: "21" o el propio ejercicio. Vacío en rondas iguales. */
  label: string;
  lines: string[];
};

export type ForTimePlan = {
  kind: 'scheme' | 'rounds' | 'list';
  sets: WorkSet[];
  notes: string[];
  /** Todos los ejercicios llevan las mismas repeticiones en cada serie. */
  uniform: boolean;
};

type Move = { text: string; scheme: number[] | null };

const SCHEME =
  /^(\d{1,3}(?:\s*[-–]\s*\d{1,3}){2,})(?![\d-])\s*(?:reps?\b|repeticiones\b)?\s*(?:for time\b|por tiempo\b)?\s*(?:de\b|of\b)?\s*:?\s*(.*)$/i;
const ROUNDS =
  /^(\d{1,2})\s*(?:rondas?|rounds?|rft|vueltas?)\b\s*(?:for time\b|por tiempo\b)?\s*(?:de\b|of\b)?\s*:?\s*(.*)$/i;
// "Correr 200 m" en un 21-15-9 no son 21 carreras.
const MEASURED =
  /^\d|\d\s*(?:m|km|mts?|metros?|meters?|mi|miles?|millas?|cals?|calor[ií]as|min\w*|seg\w*|sec\w*|s)\b/i;

const parseScheme = (value: string): number[] =>
  value.split(/\s*[-–]\s*/).map(Number);

/** "Thrusters" → "21 thrusters", sin tocar siglas como "DB snatch". */
const withReps = (reps: number, text: string): string =>
  `${reps} ${/^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text}`;

export const planForTime = (text: string): ForTimePlan | null => {
  const raw = cleanLines(text);
  const listed = readList(raw);
  const lines = raw.map((line, index) => listed[index]?.text ?? line);

  const notes: string[] = [];
  const moves: Move[] = [];
  let scheme: number[] | null = null;
  let rounds: number | null = null;

  for (const line of lines) {
    const byScheme = SCHEME.exec(line);
    const byRounds = byScheme ? null : ROUNDS.exec(line);
    const rest = (byScheme ?? byRounds)?.[2].replace(/^[,.\s]+/, '') ?? '';
    const isHeading = !rest || isNote(rest);

    if (byScheme && !isHeading) {
      moves.push({ text: rest, scheme: parseScheme(byScheme[1]) });
    } else if (byScheme || byRounds) {
      // Un segundo bloque ("…y luego 3 rondas de…") ya no es una sola cuenta.
      if (scheme || rounds || moves.length > 0) return null;
      if (byScheme) scheme = parseScheme(byScheme[1]);
      if (byRounds) rounds = Number(byRounds[1]);
      notes.push(line);
      if (!isHeading) moves.push({ text: rest, scheme: null });
    } else if (isNote(line)) {
      notes.push(line);
    } else {
      moves.push({ text: line, scheme: null });
    }
  }

  if (moves.length === 0) return null;

  const own = moves.flatMap((move) => (move.scheme ? [move.scheme] : []));
  const base = scheme ?? own[0];
  if (base) {
    if (own.some((values) => values.length !== base.length)) return null;
    if (rounds !== null && rounds !== base.length) return null;
    const same = own.every((values) => values.join() === base.join());
    const scales = (move: Move): boolean =>
      move.scheme !== null || (scheme !== null && !MEASURED.test(move.text));
    return {
      kind: 'scheme',
      notes,
      uniform: same && moves.every(scales),
      sets: base.map((reps, index) => ({
        label: same ? String(reps) : '',
        lines: moves.map((move) =>
          scales(move)
            ? withReps(move.scheme?.[index] ?? reps, move.text)
            : move.text,
        ),
      })),
    };
  }

  const all = moves.map((move) => move.text);
  if (rounds !== null && rounds > 1) {
    return {
      kind: 'rounds',
      notes,
      uniform: true,
      sets: Array.from({ length: rounds }, () => ({ label: '', lines: all })),
    };
  }

  // Sin cantidades no se sabe si es una lista en orden o le falta el esquema.
  return all.length > 1 && all.every((line) => /\d/.test(line))
    ? {
        kind: 'list',
        notes,
        uniform: false,
        sets: all.map((line) => ({ label: line, lines: [line] })),
      }
    : null;
};
