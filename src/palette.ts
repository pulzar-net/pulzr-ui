import type { CSSProperties } from 'react';

/** A host's colors, from whatever theme it has: a dashboard's, a chart library's. */
export interface HostPalette {
  dark: boolean;
  text: string;
  textSecondary: string;
  textTertiary?: string;
  /** The surface the components sit on: a panel's background. */
  surface: string;
  divider: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  accent?: string;
  /** The first chart series: a channel scale's default color. */
  series?: string;
}

/**
 * The tokens these components read, set from a host's theme, for a host that
 * does not load `tokens.css` or follows a theme of its own rather than the
 * browser's: put the result on the element that holds the components.
 *
 * A dashboard panel does this, so a channel scale on a board is drawn in the
 * board's colors and reads as the same part as on a device's page.
 */
export function paletteVars(p: HostPalette): CSSProperties {
  const mix = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, ${p.surface})`;
  const vars: Record<string, string> = {
    '--text-primary': p.text,
    '--text-secondary': p.textSecondary,
    '--text-tertiary': p.textTertiary ?? p.textSecondary,
    '--card-bg': p.surface,
    '--card-border': p.divider,
    '--card-shadow': 'none',
    '--border-primary': p.divider,
    '--bg-secondary': mix(p.text, 3),
    '--bg-tertiary': mix(p.text, 7),
    '--bg-inset': mix(p.text, p.dark ? 9 : 7),
    '--status-success': p.success,
    '--status-warning': p.warning,
    '--status-error': p.error,
    '--status-info': p.info,
    '--status-off': p.textSecondary,
    '--accent': p.accent ?? p.success,
    '--label-color': p.textSecondary,
    '--label-size': '11px',
    '--label-weight': '600',
    '--radius-sm': '4px',
    '--radius-md': '6px',
    '--radius-lg': '10px',
  };
  if (p.series) vars['--series-1'] = p.series;
  return vars as CSSProperties;
}
