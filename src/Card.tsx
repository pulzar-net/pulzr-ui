import type { CSSProperties, ReactNode } from 'react';
import type { Tone } from './Status';
import styles from './Card.module.css';

/**
 * The one raised surface: a group of related things on the page's canvas.
 *
 * No title. A card whose content says what it is (a list of interfaces, a
 * scale of temperatures) needs no heading over it; `action` puts one quiet
 * control in its top right corner instead ("All Logs").
 */
export function Card({ action, flush = false, className, style, children }: {
  action?: ReactNode;
  /** Content runs to the card's edges: a list or a grid draws its own rules. */
  flush?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <section className={`${styles.card} ${flush ? styles.flush : ''} ${className ?? ''}`} style={style}>
      {action && <div className={styles.action}>{action}</div>}
      {children}
    </section>
  );
}

/** A state's color, by what it means. `neutral` is a plain tag; `accent` the product's own green. */
export type ChipTone = Tone | 'neutral' | 'accent';

/**
 * A device type names its states' colors as words (`success`, `warning`,
 * `error`, `info`, `primary`, `neutral`), dashboards and packages alike; this
 * is the one place those words become tones.
 */
export function toneOf(color: string | null | undefined): ChipTone | undefined {
  switch (color) {
    case 'success': return 'ok';
    case 'warning': return 'warn';
    case 'error': return 'bad';
    case 'info': return 'info';
    case 'accent':
    case 'primary': return 'accent';
    case 'neutral': return 'neutral';
    default: return undefined;
  }
}

/** A color given as hex rather than a word: a package's own. */
function custom(color: string | null | undefined): string | undefined {
  return color && /^#[0-9a-f]{3,8}$/i.test(color) ? color : undefined;
}

/**
 * A short word on a tint: a state's name, a reason, a category. Color never
 * alone: the word always says it.
 */
export function Chip({ tone, color, title, children }: {
  tone?: ChipTone;
  /** A word (`success`) or a hex color, as a device type gives it; `tone` wins. */
  color?: string | null;
  title?: string;
  children: ReactNode;
}) {
  const hex = tone ? undefined : custom(color);
  const resolved = tone ?? toneOf(color) ?? 'neutral';
  return (
    <span
      className={`${styles.chip} ${hex ? '' : styles[resolved]}`}
      style={hex ? ({ ['--chip' as string]: hex } as CSSProperties) : undefined}
      title={title}
    >
      {children}
    </span>
  );
}

/**
 * A lamp: an indicator's light. On in its tone with a halo, or `null` for no
 * reading, drawn as a hollow ring.
 */
export function Lamp({ tone, color }: { tone?: ChipTone | null; color?: string | null }) {
  const hex = tone ? undefined : custom(color);
  const resolved = tone ?? toneOf(color);
  if (!resolved && !hex) return <span className={`${styles.lamp} ${styles.unlit}`} aria-hidden="true" />;
  return (
    <span
      className={`${styles.lamp} ${hex ? '' : styles[resolved!]}`}
      style={hex ? ({ ['--chip' as string]: hex } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}
