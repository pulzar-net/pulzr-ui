import { defineTheme } from '@astryxdesign/core/theme';

/**
 * Pulzr's look for Astryx components: each Astryx role points at the
 * @pulzr/ui token that already means it, so tokens.css stays the one source
 * and light and dark follow it (the media query, or html.dark) without a
 * second copy here. The few literal pairs are colors tokens.css has no name
 * for yet.
 */
const muted = (status: string) => `color-mix(in srgb, var(${status}) 12%, transparent)`;

/**
 * A field, whatever it holds: typed into or picked from, one fill, one
 * hairline and one height, so two side by side read as one row. Said through
 * the tokens the field reads, which leaves its focus and error colors alone.
 */
const FIELD = {
  base: {
    '--color-background-surface': 'var(--bg-secondary)',
    '--color-border-control': 'var(--border-primary)',
    paddingInline: '11px',
  },
  'size:sm': { paddingInline: '9px', fontSize: '12px' },
} as const;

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

    // A form's controls are 34px, a table row's 26px: a row with a button in
    // it is no taller than one without.
    '--size-element-sm': '26px',
    '--size-element-md': 'var(--control-height, 34px)',
    '--size-element-lg': '38px',

    '--radius-inner': 'var(--radius-sm)',
    '--radius-element': 'var(--radius-md)',
    '--radius-container': 'var(--radius-lg)',
    '--radius-page': 'var(--radius-xl)',

    '--shadow-low': 'var(--card-shadow)',
    '--shadow-med': 'var(--card-shadow-hover)',
    '--shadow-high': 'var(--pop-shadow)',
  },
  components: {
    button: {
      'size:sm': { fontSize: '12px', paddingInline: '9px' },
      // On the page's gray ground a gray fill is no edge at all: a surface
      // with a hairline reads as a button on a card and off it.
      'variant:secondary': {
        backgroundColor: 'var(--bg-elevated)',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--border-primary)',
        ':hover': { backgroundColor: 'var(--bg-tertiary)', borderColor: 'var(--border-secondary)' },
      },
      // Outlined, not filled: a destructive button as loud as the primary one
      // gets clicked by muscle memory.
      'variant:destructive': {
        backgroundColor: 'var(--bg-elevated)',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'color-mix(in srgb, var(--status-error) 45%, transparent)',
        color: 'var(--status-error)',
        ':hover': { backgroundColor: muted('--status-error') },
      },
      'variant:ghost': { color: 'var(--text-secondary)' },
    },
    'text-input': FIELD,
    'text-area': FIELD,
    'number-input': FIELD,
    selector: {
      ...FIELD,
      'variant:ghost': { color: 'var(--text-secondary)' },
    },
    // The height of a line of its label, not a box taller than it.
    'checkbox-indicator': {
      'size:sm': { width: '16px', height: '16px', borderRadius: '4px' },
    },
    tab: {
      selected: { color: 'var(--accent)' },
    },
    // A toast is a card over the page, and its icon carries what kind it is:
    // a red icon on a red card could not be read.
    toast: {
      base: {
        backgroundColor: 'var(--bg-elevated)',
        color: 'var(--text-primary)',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--border-primary)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--pop-shadow)',
        paddingBlock: '10px',
        paddingInline: '12px',
        width: '340px',
      },
    },
  },
});
