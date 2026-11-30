import type { ReactNode } from 'react';
import { Chip, Lamp, toneOf, type ChipTone } from './Card';
import styles from './IndicatorGrid.module.css';

/** What an indicator says now: its word, and how good that is. */
export interface IndicatorState {
  label: string;
  tone?: ChipTone;
  /** A word (`success`) or a hex color, as a device type or dashboard gives it. */
  color?: string | null;
}

export interface Indicator {
  label: string;
  /** Null: no reading, a hollow lamp and "No reading". Several: a bitmask's flags. */
  state: IndicatorState | IndicatorState[] | null;
  /** Small print after the state: "for 6 hours", "lamp on". */
  meta?: ReactNode;
  stale?: boolean;
  title?: string;
}

/**
 * On and off, modes and reasons, as a panel of lamps: each indicator its lamp,
 * its name and its state as a chip, two or three to a row. A fault is red, a
 * healthy state green, no reading a hollow ring, so a glance down the panel
 * finds the one that is wrong.
 */
export function IndicatorGrid({ items, min = 220 }: {
  items: Indicator[];
  /** The narrowest an indicator's cell may get, in px. */
  min?: number;
}) {
  return (
    <div className={styles.grid} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}>
      {items.map((item) => {
        const states = item.state === null ? [] : Array.isArray(item.state) ? item.state : [item.state];
        const first = states[0];
        return (
          <div key={item.label} className={`${styles.cell} ${item.stale ? styles.stale : ''}`} title={item.title}>
            <Lamp tone={first ? first.tone ?? toneOf(first.color) ?? 'neutral' : null} color={first?.color} />
            <span className={styles.label}>{item.label}</span>
            <span className={styles.states}>
              {states.length === 0
                ? <span className={styles.none}>No reading</span>
                : states.map((s) => <Chip key={s.label} tone={s.tone} color={s.color}>{s.label}</Chip>)}
              {item.meta && <span className={styles.meta}>{item.meta}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}
