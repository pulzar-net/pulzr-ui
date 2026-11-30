import type { ReactNode } from 'react';
import styles from './Tiles.module.css';

/**
 * A row of numbers about one thing, in one frame: a label, a number and a
 * line of context each. A tile is not a card: four readings taken off one
 * device at one moment are one thing, and four borders would say four.
 * Every tile in one row; two to a row on a narrow screen.
 */

export function Tile({
  label,
  value,
  meta,
  tone,
}: {
  label: string;
  value: ReactNode;
  meta?: ReactNode;
  /** Colors the value where it carries a verdict — a battery, a signal. */
  tone?: 'ok' | 'warn' | 'bad';
}) {
  return (
    <div className={styles.tile}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} ${tone ? styles[tone] : ''}`}>{value}</span>
      {meta && <span className={styles.meta}>{meta}</span>}
    </div>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <div className={styles.strip}>{children}</div>;
}
