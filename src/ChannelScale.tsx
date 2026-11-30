import type { CSSProperties, ReactNode } from 'react';
import styles from './ChannelScale.module.css';

/** One channel of a quantity: the upper air's temperature, the leaf's humidity. */
export interface ChannelReading {
  label: string;
  /** Null for a channel that sent nothing: listed under the scale, not drawn on it. */
  value: number | null;
  /** The value as it should read ("33.0 °C"); the number with `unit` by default. */
  text?: string;
  /** Faint: an old value, still there to read but not mistaken for now. */
  stale?: boolean;
  title?: string;
}

/**
 * One quantity across its channels on one shared axis, with where it should
 * be: a target line, a band. "How far from right is each one" answered at a
 * glance, which a column of numbers never did.
 *
 * `bar` fills from the axis' start (a humidity, a level, a share); `dot`
 * marks the value alone, for a quantity with no meaningful zero (a
 * temperature).
 */
export function ChannelScale({
  readings,
  min,
  max,
  unit = '',
  mark = 'bar',
  target,
  band,
  targetLabel,
  bandLabel,
  color,
  labelWidth = 118,
}: {
  readings: ChannelReading[];
  /** The axis; taken from the readings, target and band when not given. */
  min?: number;
  max?: number;
  unit?: string;
  mark?: 'bar' | 'dot';
  target?: number | null;
  band?: [number, number] | null;
  /** Under the scale, beside the target's mark: "Target 35 °C". */
  targetLabel?: ReactNode;
  bandLabel?: ReactNode;
  /** The quantity's color; the chart's first series by default. */
  color?: string;
  labelWidth?: number;
}) {
  const shown = readings.filter((r) => r.value !== null && Number.isFinite(r.value));
  const missing = readings.filter((r) => !(r.value !== null && Number.isFinite(r.value)));
  const axis = axisOf(
    [...shown.map((r) => r.value as number), ...(target != null ? [target] : []), ...(band ?? [])],
    min, max,
  );
  const at = (v: number) => `${Math.max(0, Math.min(100, ((v - axis.min) / (axis.max - axis.min)) * 100))}%`;
  const vars = {
    ['--scale' as string]: color ?? 'var(--series-1)',
    ['--label-w' as string]: `${labelWidth}px`,
  } as CSSProperties;

  return (
    <div className={styles.scale} style={vars}>
      {shown.map((r) => (
        <div key={r.label} className={`${styles.row} ${r.stale ? styles.stale : ''}`} title={r.title}>
          <span className={styles.label}>{r.label}</span>
          <span className={styles.track}>
            {band && <span className={styles.band} style={{ left: at(band[0]), width: `calc(${at(band[1])} - ${at(band[0])})` }} />}
            {mark === 'bar' && <span className={styles.fill} style={{ width: at(r.value as number) }} />}
            {target != null && <span className={styles.target} style={{ left: at(target) }} />}
            {mark === 'dot' && <span className={styles.dot} style={{ left: at(r.value as number) }} />}
          </span>
          <span className={styles.value}>{r.text ?? `${format(r.value as number)}${unit ? ` ${unit}` : ''}`}</span>
        </div>
      ))}
      {shown.length > 0 && (
        <div className={styles.row} aria-hidden="true">
          <span />
          <span className={styles.ticks}>
            {axis.ticks.map((t, i) => (
              <span key={t} style={{ left: at(t) }}>{format(t)}{i === axis.ticks.length - 1 && unit ? ` ${unit}` : ''}</span>
            ))}
          </span>
          <span />
        </div>
      )}
      {(targetLabel || bandLabel || missing.length > 0) && (
        <div className={styles.foot}>
          {target != null && targetLabel && <span className={styles.key}><span className={styles.keyTarget} />{targetLabel}</span>}
          {band && bandLabel && <span className={styles.key}><span className={styles.keyBand} />{bandLabel}</span>}
          {missing.length > 0 && (
            <span className={styles.missing}>No reading: {missing.map((r) => r.label).join(' · ')}</span>
          )}
        </div>
      )}
    </div>
  );
}

function format(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 2 : 1).replace(/\.?0+$/, '');
}

/** A range with round ends and four to six round ticks across it. */
export function axisOf(values: number[], min?: number, max?: number): { min: number; max: number; ticks: number[] } {
  let lo = min ?? Math.min(...values);
  let hi = max ?? Math.max(...values);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = 0; hi = 1; }
  if (lo === hi) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const start = min ?? Math.floor(lo / step) * step;
  const end = max ?? Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = Math.ceil(start / step) * step; t <= end + step / 1e6; t += step) ticks.push(Number(t.toPrecision(12)));
  return { min: start, max: end, ticks };
}
