import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy } from 'lucide-react';
import { autoUpdate, flip, offset, shift, useFloating, type Placement } from '@floating-ui/react-dom';
import styles from './Tip.module.css';

/** A lucide icon, or anything drawn the same way. */
export type IconComponent = ComponentType<{
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

/**
 * Open on hover or focus, and on a tap: a touch screen has no hover, and a
 * tip that only a mouse reaches hid the word an icon stands for from every
 * phone. A tap elsewhere closes it.
 */
function useTip(placement: Placement) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const anchor = useRef<HTMLElement | null>(null);
  const { refs, floatingStyles } = useFloating({
    open,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip(), shift({ padding: 8 })],
  });

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  // Stable: a new callback each render detaches and reattaches the anchor,
  // and floating-ui answers each with a render of its own.
  const setReference = refs.setReference;
  const ref = useCallback((node: HTMLElement | null) => {
    anchor.current = node;
    setReference(node);
  }, [setReference]);

  const trigger = {
    ref,
    'aria-describedby': open ? id : undefined,
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
    onPointerUp: (event: { pointerType: string }) => {
      if (event.pointerType === 'touch') setOpen((was) => !was);
    },
    onKeyDown: (event: { key: string }) => {
      if (event.key === 'Escape') setOpen(false);
    },
  };
  return { open, id, trigger, floating: refs.setFloating, floatingStyles };
}

function Bubble({ id, tip, wide, setFloating, style }: {
  id: string;
  tip: ReactNode;
  wide?: boolean;
  setFloating: (node: HTMLElement | null) => void;
  style: CSSProperties;
}) {
  // Portalled: a card or a table that clips its overflow does not clip it.
  return createPortal(
    <div ref={setFloating} id={id} role="tooltip" className={`${styles.tip} ${wide ? styles.wide : ''}`} style={style}>
      {tip}
    </div>,
    document.body,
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
  const t = useTip(placement);
  if (tip === null || tip === undefined || tip === false || tip === '') return <span className={className}>{children}</span>;
  return (
    <>
      <span {...t.trigger} className={className} tabIndex={0}>{children}</span>
      {t.open && <Bubble id={t.id} tip={tip} wide={wide} setFloating={t.floating} style={t.floatingStyles} />}
    </>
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
  const t = useTip(placement);
  const className = `${onClick ? styles.action : styles.hint} ${tone ? styles[tone] : ''}`;
  return (
    <>
      {onClick ? (
        <button type="button" {...t.trigger} aria-label={label} className={className} disabled={disabled}
                onClick={(event) => { event.stopPropagation(); onClick(); }}>
          <Icon size={size} strokeWidth={2} />
        </button>
      ) : (
        <span {...t.trigger} role="img" aria-label={label} tabIndex={0} className={className}>
          <Icon size={size} strokeWidth={2} />
        </span>
      )}
      {t.open && <Bubble id={t.id} tip={tip ?? label} setFloating={t.floating} style={t.floatingStyles} />}
    </>
  );
}

/**
 * The detail behind a value, behind an (i) beside it: for what a reader
 * wants now and then but not on every look. Written under the value, each of
 * those was a second line on every row.
 */
export function InfoTip({ children, label = 'More' }: { children: ReactNode; label?: string }) {
  const t = useTip('top-start');
  return (
    <>
      <button type="button" {...t.trigger} className={styles.trigger} aria-label={label}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
      </button>
      {t.open && <Bubble id={t.id} tip={children} setFloating={t.floating} style={t.floatingStyles} />}
    </>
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
