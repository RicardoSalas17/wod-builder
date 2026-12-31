import { Saira } from 'next/font/google';
import type { ReactNode } from 'react';

import { buildFlecks } from '@/components/clock/flecks';

import styles from './judge.module.css';

const saira = Saira({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-saira',
  display: 'swap',
});

const TILE = 260;
const FLECKS = buildFlecks(5, 70, TILE);

type FloorProps = { skip: string; children: ReactNode };

/** El piso de caucho del box, igual que en el reloj, debajo de cada página. */
export const Floor = ({ skip, children }: FloorProps) => (
  <div className={`${saira.variable} ${styles.judge}`}>
    <a href="#main-content" className={styles.skip}>
      {skip}
    </a>
    <svg className={styles.floor} aria-hidden="true">
      <pattern
        id="judge-flecks"
        width={TILE}
        height={TILE}
        patternUnits="userSpaceOnUse"
      >
        <path d={FLECKS} fill="currentColor" />
      </pattern>
      <rect width="100%" height="100%" fill="url(#judge-flecks)" />
    </svg>
    {children}
  </div>
);
