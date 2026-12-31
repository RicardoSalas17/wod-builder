import styles from './judge.module.css';

type MarksProps = {
  /** null: esa no se alcanzó a medir. */
  marks: readonly (boolean | null)[];
  /** El juez tacha lo que no vale; el coach deja abierto lo que falta por corregir. */
  open?: boolean;
};

/** Las repeticiones en fila. La forma cambia junto con el color: no depende solo de él. */
export const Marks = ({ marks, open }: MarksProps) => (
  <ol className={styles.marks} data-open={open || undefined} aria-hidden="true">
    {marks.map((good, index) => (
      <li
        key={index}
        data-fault={good === false || undefined}
        data-unseen={good === null || undefined}
      />
    ))}
  </ol>
);
