/*
  Lectura común del WOD tal como se escribe en el pizarrón: separa renglones,
  distingue encabezados y notas de los ejercicios, y reconoce listas.
*/

const HEADING = String.raw`(?:.*\b(?:e\d{0,2}mom|amrap|tabata|for time|por tiempo|rft)\b|cada\b|every\b|\d{1,2}\s*(?:rondas?|rounds?)\b)`;
const HEADING_AND_MOVE = new RegExp(
  String.raw`^(${HEADING}[^:]*:)\s+(\S.*)$`,
  'i',
);
const LISTED = /^(\d{1,2}|[a-h])(?:\.-\s*|[.):]\s+|-\s+)(.*)$/i;

/** "EMOM 10: 3 cleans" trae encabezado y ejercicio en el mismo renglón. */
const splitHeading = (line: string): string[] => {
  const match = HEADING_AND_MOVE.exec(line);
  return match ? [match[1], ...splitHeading(match[2])] : [line];
};

export const cleanLines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim().replace(/^[-•*–]\s+/, ''))
    .filter(Boolean)
    .flatMap(splitHeading)
    // "Tabata sentadillas" es el ejercicio, no un encabezado.
    .map((line) =>
      line.replace(/^tabata\s+(?=[a-zñáéíóú]{4})(?!rondas?\b|rounds?\b)/i, ''),
    );

/** Lo que acompaña al WOD pero no se hace: tipo de reloj, tope, notas. */
export const isNote = (line: string): boolean =>
  /\b(?:e\d{0,2}mom|amrap)\b/i.test(line) ||
  /^(?:cada|every)\b/i.test(line) ||
  /^(?:tabata|for time|por tiempo|a tiempo)\b/i.test(line) ||
  /\b(?:time cap|cap|tope)\b/i.test(line) ||
  /^(?:altern|nota|note|ojo|tip\b|escala|scal)/i.test(line) ||
  /^(?:x\s*)?\d{1,3}\s*(?:min\w*|'|rondas?|rounds?|sets?|series)\.?$/i.test(
    line,
  ) ||
  /^\d{1,2}\s*\/\s*\d{1,2}$/.test(line) ||
  /:$/.test(line);

export const isRest = (lines: readonly string[]): boolean =>
  lines.length > 0 &&
  lines.every((line) => /^(?:descans\w*|rest)\b(?!-)/i.test(line));

/** Listas "1) 2) 3)" o "A. B. C.": solo valen si van completas y en orden. */
export const readList = (
  lines: readonly string[],
): ({ order: number; text: string } | null)[] => {
  let expected = 1;
  const items = lines.map((line) => {
    const match = LISTED.exec(line);
    if (!match) return null;
    const order = /\d/.test(match[1])
      ? Number(match[1])
      : match[1].toLowerCase().charCodeAt(0) - 96;
    if (order !== expected) return null;
    expected += 1;
    return { order, text: match[2] };
  });
  return expected > 2 ? items : lines.map(() => null);
};
