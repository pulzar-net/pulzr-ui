import type { ReactNode } from 'react';
import styles from './PropertyGrid.module.css';

/**
 * What one thing is: its firmware, address, owner, when it was first seen.
 * Each property is its label over its value, as many to a row as the width
 * takes, so ten facts take two lines rather than ten rows of a two-column
 * table.
 *
 * Framed by default, as a card of its own; `bare` inside a card that already
 * is one.
 */
export function PropertyGrid({ min = 150, bare = false, children }: {
  /** The narrowest a property's cell may get, in px. */
  min?: number;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`${styles.grid} ${bare ? styles.bare : ''}`}
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}
    >
      {children}
    </div>
  );
}

/** An absent value reads as a quiet dash, never as an empty cell. */
function absent(value: ReactNode): boolean {
  return value === null || value === undefined || value === '' || value === false;
}

export function Property({ label, mono = false, wide = false, full = false, title, children }: {
  label: string;
  /** Identifiers and addresses, read a character at a time. */
  mono?: boolean;
  /** Takes two cells: a long name, a fingerprint. */
  wide?: boolean;
  /** Takes the whole row, however many cells that is: a sentence, a topic. */
  full?: boolean;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`${styles.cell} ${full ? styles.full : wide ? styles.wide : ''}`} title={title}>
      <span className={styles.label}>{label}</span>
      {absent(children)
        ? <span className={styles.none}>—</span>
        : <span className={`${styles.value} ${mono ? styles.mono : ''}`}>{children}</span>}
    </div>
  );
}
