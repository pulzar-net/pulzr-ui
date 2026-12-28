import { useEffect, useState, type ComponentType, type ReactElement, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import styles from './Tip.module.css';

/** A lucide icon, or anything drawn the same way. */
export type IconComponent = ComponentType<{
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

export type Placement =
  | 'top' | 'top-start' | 'top-end'
  | 'bottom' | 'bottom-start' | 'bottom-end'
  | 'left' | 'left-start' | 'left-end'
  | 'right' | 'right-start' | 'right-end';

const SIDE = { top: 'above', bottom: 'below', left: 'start', right: 'end' } as const;

/**
 * Astryx's tooltip, which opens on hover, focus and a tap (a touch screen
 * has no hover, and a tip only a mouse reaches hid the word an icon stands
 * for from every phone), sits in the top layer above any dialog, and wires
 * aria-describedby. Our placements, which the consoles already pass, are
 * floating-ui's; this reads them as Astryx's side and alignment.
 */
function Bubble({ tip, placement, wide, tap, children }: {
  tip: ReactNode;
  placement: Placement;
  wide?: boolean;
  /** Open on a tap though the trigger is a button: one with nothing else to do. */
  tap?: boolean;
  children: ReactElement;
}) {
  const [side, align] = placement.split('-') as [keyof typeof SIDE, 'start' | 'end' | undefined];
  return (
    <Tooltip content={<span className={styles.tip}>{tip}</span>} placement={SIDE[side]} alignment={align ?? 'center'}
             maxWidth={wide ? 520 : 280} touchTrigger={tap ? 'tap' : 'auto'}>
      {children}
    </Tooltip>
  );
}

/**
 * The detail behind something on the page, on hover, focus or a tap of the
 * thing itself: an interface's other addresses, the raw lines behind a
 * sentence. Focusable, so a keyboard reaches it and a screen reader reads it.
 */
export function Tip({ tip, children, className, placement = 'bottom-start', wide }: {
  /** Nothing: the children alone, with no tip and no stop for the keyboard. */
  tip: ReactNode;
  children: ReactNode;
  className?: string;
  placement?: Placement;
  /** Room for a log line or two rather than a phrase. */
  wide?: boolean;
}) {
  if (tip === null || tip === undefined || tip === false || tip === '') return <span className={className}>{children}</span>;
  return (
    <Bubble tip={tip} placement={placement} wide={wide}>
      <span className={className} tabIndex={0}>{children}</span>
    </Bubble>
  );
}

/**
 * An icon in place of a word the reader would otherwise read on every row:
 * a lock for a reserved address, a cloud for a forward Pulzr opened. The word
 * is its tooltip and its accessible name, so nothing is lost but the line.
 *
 * With `onClick` it is a button for an action as obvious as its icon (sign
 * out, edit, copy), named by the same tooltip.
 *
 * `tone` colors the glyph by what it means; without one it is the quiet grey
 * of secondary text, which is right for a fact rather than a state.
 */
export function IconHint({ icon: Icon, label, tip, tone, size = 13, placement = 'top', onClick, disabled }: {
  icon: IconComponent;
  /** What the icon stands for: its name for a screen reader, and its tip. */
  label: string;
  /** More than the label, when the label alone is not the whole story. */
  tip?: ReactNode;
  tone?: 'ok' | 'warn' | 'bad' | 'info' | 'accent';
  size?: number;
  placement?: Placement;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const className = `${onClick ? styles.action : styles.hint} ${tone ? styles[tone] : ''}`;
  return (
    <Bubble tip={tip ?? label} placement={placement}>
      {onClick ? (
        <button type="button" aria-label={label} className={className} disabled={disabled}
                onClick={(event) => { event.stopPropagation(); onClick(); }}>
          <Icon size={size} strokeWidth={2} />
        </button>
      ) : (
        <span role="img" aria-label={label} tabIndex={0} className={className}>
          <Icon size={size} strokeWidth={2} />
        </span>
      )}
    </Bubble>
  );
}

/**
 * The detail behind a value, behind an (i) beside it: for what a reader
 * wants now and then but not on every look. Written under the value, each of
 * those was a second line on every row.
 */
export function InfoTip({ children, label = 'More' }: { children: ReactNode; label?: string }) {
  return (
    <Bubble tip={children} placement="top-start" tap>
      <button type="button" className={styles.trigger} aria-label={label}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
      </button>
    </Bubble>
  );
}

/**
 * Copy a value, as an icon that answers with a check: a key, a code, an
 * address that is pasted somewhere, never typed. `label` names what is
 * copied ("Copy Public Key"); `onCopied` is the host's acknowledgement, if it
 * wants one beyond the check.
 */
export function CopyHint({ value, label = 'Copy', size = 14, onCopied }: {
  value: string;
  label?: string;
  size?: number;
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // No clipboard on a page the browser does not trust (plain HTTP on a
  // gateway's address): the value is still there to select.
  if (typeof navigator === 'undefined' || !navigator.clipboard) return null;
  return (
    <IconHint icon={copied ? Check : Copy} label={copied ? 'Copied' : label} size={size}
              onClick={() => void navigator.clipboard.writeText(value).then(() => { setCopied(true); onCopied?.(); })} />
  );
}
