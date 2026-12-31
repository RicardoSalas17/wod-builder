import type { Call } from '../rules/judge';
import styles from './judge.module.css';

/** Las decisiones en fila. La falta lleva una cruz: no depende solo del color. */
export const Marks = ({ calls }: { calls: readonly Call[] }) => (
  <ol className={styles.marks} aria-hidden="true">
    {calls.map(({ fault }, index) => (
      <li key={index} data-fault={fault !== null || undefined} />
    ))}
  </ol>
);
