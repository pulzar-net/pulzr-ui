import { defineTheme } from '@astryxdesign/core/theme';

/**
 * Pulzr's look for Astryx components: each Astryx role points at the
 * @pulzr/ui token that already means it, so tokens.css stays the one source
 * and light and dark follow it (the media query, or html.dark) without a
 * second copy here. The few literal pairs are colors tokens.css has no name
 * for yet.
 */
const muted = (status: string) => `color-mix(in srgb, var(${status}) 12%, transparent)`;

export const pulzrTheme = defineTheme({
  name: 'pulzr',
  typography: {
    scale: { base: 13, ratio: 1.15 },
    body: { family: 'Inter', fallbacks: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
    heading: { family: 'Inter', fallbacks: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", weight: 'semibold' },
    code: { family: 'ui-monospace', fallbacks: "SFMono-Regular, Menlo, Consolas, monospace" },
  },
  tokens: {
    '--color-accent': 'var(--accent)',
    '--color-accent-muted': 'var(--accent-subtle)',
    '--color-on-accent': 'var(--accent-on)',
    '--color-neutral': 'var(--bg-tertiary)',

    '--color-background-body': 'var(--bg-canvas)',
    '--color-background-surface': 'var(--bg-primary)',
    '--color-background-card': 'var(--card-bg)',
    '--color-background-popover': 'var(--bg-elevated)',
    '--color-background-muted': 'var(--bg-tertiary)',
    '--color-background-inverted': 'var(--text-primary)',

    '--color-text-primary': 'var(--text-primary)',
    '--color-text-secondary': 'var(--text-secondary)',
    '--color-text-disabled': 'var(--text-tertiary)',
    '--color-text-accent': 'var(--accent)',
    '--color-icon-primary': 'var(--text-primary)',
    '--color-icon-secondary': 'var(--text-secondary)',
    '--color-icon-disabled': 'var(--text-tertiary)',
    '--color-icon-accent': 'var(--accent)',

    '--color-border': 'var(--border-primary)',
    '--color-border-emphasized': 'var(--border-secondary)',
    '--color-border-control': 'var(--border-secondary)',

    '--color-success': 'var(--status-success)',
    '--color-warning': 'var(--status-warning)',
    '--color-error': 'var(--status-error)',
    '--color-info': 'var(--status-info)',
    '--color-success-muted': muted('--status-success'),
    '--color-warning-muted': muted('--status-warning'),
    '--color-error-muted': muted('--status-error'),
    '--color-info-muted': muted('--status-info'),
    '--color-text-success': 'var(--status-success)',
    '--color-text-warning': 'var(--status-warning)',
    '--color-text-error': 'var(--status-error)',
    '--color-text-info': 'var(--status-info)',
    '--color-icon-success': 'var(--status-success)',
    '--color-icon-warning': 'var(--status-warning)',
    '--color-icon-error': 'var(--status-error)',
    '--color-icon-info': 'var(--status-info)',
    '--color-on-success': 'var(--accent-on)',
    '--color-on-error': ['#ffffff', '#0a0c10'],
    '--color-on-warning': ['#ffffff', '#0a0c10'],
    '--color-on-info': ['#ffffff', '#0a0c10'],
    '--color-on-success-muted': 'var(--text-primary)',
    '--color-on-warning-muted': 'var(--text-primary)',
    '--color-on-error-muted': 'var(--text-primary)',
    '--color-on-info-muted': 'var(--text-primary)',

    '--color-text-blue': 'var(--hue-blue)',
    '--color-text-green': 'var(--hue-green)',
    '--color-text-purple': 'var(--hue-violet)',
    '--color-text-teal': 'var(--hue-teal)',
    '--color-text-yellow': 'var(--hue-amber)',
    '--color-text-red': 'var(--hue-rose)',
    '--color-text-cyan': 'var(--hue-sky)',
    '--color-text-gray': 'var(--hue-slate)',

    '--radius-inner': 'var(--radius-sm)',
    '--radius-element': 'var(--radius-md)',
    '--radius-container': 'var(--radius-lg)',
    '--radius-page': 'var(--radius-xl)',

    '--shadow-low': 'var(--card-shadow)',
    '--shadow-med': 'var(--card-shadow-hover)',
    '--shadow-high': 'var(--pop-shadow)',
  },
});
