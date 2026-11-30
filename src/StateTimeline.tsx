import type { CSSProperties } from 'react';
import { toneOf, type ChipTone } from './Card';
import styles from './StateTimeline.module.css';

/** A stretch a value held one state. Times in ms since the epoch. */
export interface StateSpan {
  start: number;
  end: number;
  label: string;
  tone?: ChipTone;
  /** A word (`success`) or a hex color, as a device type or dashboard gives it; `tone` wins. */
  color?: string | null;
}

/** One value over the period: a lane of its states. */
export interface StateLane {
  label: string;
  spans: StateSpan[];
}

/** "13h 40m", "45m", "2d 3h". */
export function spanText(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

const hourOf = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric' });
const momentOf = (t: number) =>
  new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function hex(color: string | null | undefined): string | undefined {
  return color && /^#[0-9a-f]{3,8}$/i.test(color) ? color : undefined;
}

/** A span's fill, by tone class or as its own hex. */
function paint(span: { tone?: ChipTone; color?: string | null }): { className: string; style?: CSSProperties } {
  const own = span.tone ? undefined : hex(span.color);
  if (own) return { className: '', style: { ['--chip' as string]: own } as CSSProperties };
  return { className: styles[span.tone ?? toneOf(span.color) ?? 'neutral'] ?? '' };
}

/**
 * States over a period, a lane per value: a parking bay free and occupied
 * through the day, a controller's mode. Each lane is a strip of its states
 * with how long each held in all under it; where nothing was reported the
 * strip is hatched and counted as such, so a quiet device is never read as
 * a state.
 */
export function StateTimeline({ lanes, from, to, ticks = 4, tickText = hourOf, timeText = momentOf, gapLabel = 'No reports' }: {
  lanes: StateLane[];
  from: number;
  to: number;
  /** Divisions of the axis under the last lane: 4 gives five times. */
  ticks?: number;
  tickText?: (t: number) => string;
  /** A span's start and end in its tooltip. */
  timeText?: (t: number) => string;
  /** What uncovered time is called in the key. */
  gapLabel?: string;
}) {
  const width = Math.max(1, to - from);
  const at = (t: number) => `${((Math.min(Math.max(t, from), to) - from) / width) * 100}%`;
  return (
    <div className={styles.timeline}>
      {lanes.map((lane, n) => {
        const spans = lane.spans.filter((s) => s.end > from && s.start < to);
        const totals = new Map<string, { ms: number; span: StateSpan }>();
        let covered = 0;
        for (const s of spans) {
          const ms = Math.min(s.end, to) - Math.max(s.start, from);
          covered += ms;
          const known = totals.get(s.label);
          if (known) known.ms += ms;
          else totals.set(s.label, { ms, span: s });
        }
        const gap = width - covered;
        const key = [...totals.entries()].map(([label, t]) => `${label} ${spanText(t.ms)}`);
        if (gap >= 60_000) key.push(`${gapLabel} ${spanText(gap)}`);
        return (
          <div key={`${lane.label}-${n}`} className={styles.lane}>
            <span className={styles.label} title={lane.label}>{lane.label}</span>
            <div className={styles.body}>
              <div className={styles.strip} role="img" aria-label={`${lane.label}: ${key.join(', ')}`}>
                {spans.map((s, i) => {
                  const { className, style } = paint(s);
                  return (
                    <span
                      key={i}
                      className={`${styles.span} ${className}`}
                      style={{ ...style, left: at(s.start), width: `calc(${at(s.end)} - ${at(s.start)})` }}
                      title={`${s.label}, ${timeText(Math.max(s.start, from))} to ${timeText(Math.min(s.end, to))}`}
                    />
                  );
                })}
              </div>
              {n === lanes.length - 1 && ticks > 0 && (
                <div className={styles.ticks}>
                  {Array.from({ length: ticks + 1 }, (_, i) => <span key={i}>{tickText(from + (width * i) / ticks)}</span>)}
                </div>
              )}
              <div className={styles.key}>
                {[...totals.entries()].map(([label, t]) => {
                  const { className, style } = paint(t.span);
                  return (
                    <span key={label} className={styles.entry}>
                      <span className={`${styles.swatch} ${className}`} style={style} />
                      {label} <span className={styles.total}>{spanText(t.ms)}</span>
                    </span>
                  );
                })}
                {gap >= 60_000 && (
                  <span className={styles.entry}>
                    <span className={`${styles.swatch} ${styles.gap}`} />
                    {gapLabel} <span className={styles.total}>{spanText(gap)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
