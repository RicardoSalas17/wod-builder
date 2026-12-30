import type { CSSProperties } from 'react';

import { cn } from '@/lib/utils';

type DigitsProps = {
  value: string;
  /** El texto más largo posible; define el tamaño. */
  fit?: string;
  className?: string;
};

// Medido en Saira al ancho mínimo: la cifra más ancha ocupa 0.358 em.
const DIGIT_EM = 0.365;
const COLON_EM = 0.2;

const widthOf = (text: string): number =>
  [...text].reduce(
    (sum, character) => sum + (character === ':' ? COLON_EM : DIGIT_EM),
    0,
  );

/**
 * Números en celdas de ancho fijo: el tiempo no "baila" al cambiar de cifra.
 * Van en dos capas, contorno atrás y tinta al frente, para que el contorno de
 * un número no muerda al de junto.
 */
export const Digits = ({ value, fit = value, className }: DigitsProps) => {
  const characters = [...value];
  const width = Math.max(widthOf(value), widthOf(fit));
  const cells = characters.map((character, index) => (
    <span
      // La posición se cuenta desde la derecha: al pasar de 9:59 a 10:00 los
      // segundos siguen siendo las mismas celdas.
      key={characters.length - index}
      className={character === ':' ? 'digit digit-colon' : 'digit'}
    >
      {character}
    </span>
  ));

  return (
    <span
      className={cn('digits', className)}
      style={{ '--digits-em': width } as CSSProperties}
      aria-hidden="true"
    >
      <span className="digits-cut">{cells}</span>
      <span className="digits-ink">{cells}</span>
    </span>
  );
};
