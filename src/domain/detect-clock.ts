import { type ClockConfig, DEFAULT_CONFIGS } from './clock';

/*
  Lee el WOD como lo escribe un coach en el pizarrón y propone el reloj.
  Es a propósito conservador: ante la duda no propone nada, porque un reloj
  cambiado sin razón es peor que elegirlo a mano.
*/

const TIME = String.raw`(\d{1,3}(?::\d{2})?)`;
const MINUTES = String.raw`(?:\s*-?\s*(?:min(?:utos?|utes?|s)?\b|'))`;

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’′´]/g, "'")
    .replace(/[ \t]+/g, ' ');

/** "12" → 720 s; "1:30" → 90 s. */
const toSeconds = (value: string): number => {
  const [minutes = '0', seconds = '0'] = value.split(':');
  return Number(minutes) * 60 + Number(seconds);
};

const firstMatch = (
  text: string,
  patterns: RegExp[],
): RegExpExecArray | null => {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) return match;
  }
  return null;
};

const detectTabata = (text: string): ClockConfig | null => {
  if (!/\btabata\b/.test(text)) return null;
  const rounds = /\b(\d{1,2})\s*(?:rondas|rounds|x\b)/.exec(text);
  return {
    ...DEFAULT_CONFIGS.tabata,
    rounds: rounds ? Number(rounds[1]) : DEFAULT_CONFIGS.tabata.rounds,
  };
};

const detectEmom = (text: string): ClockConfig | null => {
  const emom = /\be(\d{1,2})?mom\b/.exec(text);
  if (emom) {
    const everySec = Number(emom[1] ?? 1) * 60;
    const byRounds =
      /mom\s*(?:x|por|for)\s*(\d{1,2})(?!\s*(?:min|'|:))|mom\s*(\d{1,2})\s*(?:rondas|rounds|sets|series)/.exec(
        text,
      );
    if (byRounds) {
      const amount = Number(byRounds[1] ?? byRounds[2]);
      return { kind: 'emom', everySec, rounds: Math.max(1, amount) };
    }
    const byMinutes = firstMatch(text, [
      new RegExp(
        // Todo en el mismo renglón: el "1." de una lista debajo no es duración.
        String.raw`mom *(?:de|x|por|for|-|:|\()? *${TIME}(?=${MINUTES}| *(?:$|[\n:,.)]))`,
      ),
      new RegExp(String.raw`${TIME}${MINUTES}?\s*(?:de\s*)?e\d{0,2}mom`),
    ]);
    if (!byMinutes) return { ...DEFAULT_CONFIGS.emom, everySec };
    const total = toSeconds(byMinutes[1]);
    return {
      kind: 'emom',
      everySec,
      rounds: Math.max(1, Math.floor(total / everySec)),
    };
  }

  // "cada 2:00 x 5", "every 90 s x 8"
  const every =
    /\b(?:cada|every)\s+(\d{1,3}(?::\d{2})?)\s*(min\w*|'|s\b|seg\w*|sec\w*)?\s*(?:x|por|for)\s*(\d{1,2})\b/.exec(
      text,
    );
  if (!every) return null;
  const inSeconds = /^s/.test(every[2] ?? '');
  return {
    kind: 'emom',
    everySec: inSeconds ? Number(every[1]) : toSeconds(every[1]),
    rounds: Math.max(1, Number(every[3])),
  };
};

const detectAmrap = (text: string): ClockConfig | null => {
  if (!/\bamrap\b/.test(text)) return null;
  // El número tiene que ser tiempo: en "AMRAP / 5 pull-ups" el 5 son repeticiones.
  const time = firstMatch(text, [
    new RegExp(
      String.raw`amrap *(?:de|in|en|x|-|:|\()? *${TIME}(?=${MINUTES}| *(?:$|[\n:,.)]))`,
    ),
    new RegExp(String.raw`${TIME}${MINUTES} *(?:de *)?amrap`),
  ]);
  const durationSec = time ? toSeconds(time[1]) : 0;
  return durationSec > 0
    ? { kind: 'amrap', durationSec }
    : { ...DEFAULT_CONFIGS.amrap };
};

/** "50-40-30-20-10": repeticiones que solo suben o bajan. "5-5-5" es fuerza. */
const hasLadder = (text: string): boolean => {
  const match = /(?:^|\n) *(\d{1,3}(?:-\d{1,3}){2,})(?![-\d])/.exec(text);
  if (!match) return false;
  const reps = match[1].split('-').map(Number);
  const steps = reps.slice(1).map((value, index) => value - reps[index]);
  return steps.every((step) => step < 0) || steps.every((step) => step > 0);
};

const detectForTime = (text: string): ClockConfig | null => {
  const cap = firstMatch(text, [
    new RegExp(
      String.raw`\b(?:time cap|cap|tope|tc|limite)\s*(?:de|:|=|-)?\s*${TIME}`,
    ),
    new RegExp(
      String.raw`${TIME}${MINUTES}\s*(?:de\s*)?(?:time cap|cap|tope)\b`,
    ),
  ]);
  if (cap) return { kind: 'forTime', capSec: toSeconds(cap[1]) || null };
  return /\b(?:for time|por tiempo|a tiempo|rft)\b|\b21-15-9\b/.test(text) ||
    hasLadder(text)
    ? { ...DEFAULT_CONFIGS.forTime }
    : null;
};

export const detectClock = (text: string): ClockConfig | null => {
  const clean = normalize(text);
  return (
    detectTabata(clean) ??
    detectEmom(clean) ??
    detectAmrap(clean) ??
    detectForTime(clean)
  );
};
