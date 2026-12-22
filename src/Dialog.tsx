import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Dialog.module.css';
import { toBody } from './portal';

/**
 * The consoles' one dialog.
 *
 * Escape and the backdrop close it, the page behind is locked while it is
 * open, focus starts inside and goes back where it was on close. Portalled to
 * <body>, so a card that clips or transforms its content cannot clip or
 * misplace it, and stacked dialogs answer Escape one at a time.
 *
 * Not the browser's <dialog>: its top layer sits above everything portalled
 * to <body>, so a menu or a tip opened inside one drew underneath it.
 */

// Only the most recently opened answers Escape: a wizard opens a picker on
// top of itself, and one keypress closed both.
const stack: symbol[] = [];

export type DialogWidth = 'sm' | 'md' | 'lg' | 'xl';

export function Dialog({
  open = true,
  title,
  onClose,
  actions,
  footer,
  width = 'md',
  flush,
  dark,
  dismissible = true,
  children,
}: {
  /** Mounting it opens it; `open` is for a caller that keeps it mounted. */
  open?: boolean;
  title?: string;
  onClose: () => void;
  /** Controls beside the title, before the close button. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** sm 420, md 560, lg 840, xl 1240. */
  width?: DialogWidth;
  /** Body runs to the panel's edges: a wizard with its own sidebar, a table. */
  flush?: boolean;
  /** Terminal chrome: a black frame, fixed tall. */
  dark?: boolean;
  /** False: Escape and the backdrop do not close it, for something shown once. */
  dismissible?: boolean;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <Panel title={title} onClose={onClose} actions={actions} footer={footer} width={width}
           flush={flush} dark={dark} dismissible={dismissible}>
      {children}
    </Panel>
  );
}

function Panel({ title, onClose, actions, footer, width, flush, dark, dismissible, children }: {
  title?: string;
  onClose: () => void;
  actions?: ReactNode;
  footer?: ReactNode;
  width: DialogWidth;
  flush?: boolean;
  dark?: boolean;
  dismissible: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  // Read through refs so the effect runs once, on mount: callers pass inline
  // arrows, and an effect keyed on them re-ran on every keystroke and pulled
  // the caret out of the dialog's own input.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  useEffect(() => {
    const id = Symbol('dialog');
    stack.push(id);
    const before = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dismissibleRef.current) return;
      if (stack[stack.length - 1] !== id) return;
      onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    // Restored rather than cleared: two stacked dialogs closing must not
    // leave the page unscrollable.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // The first field, else the panel: a dialog opened to type into starts
    // with the caret in it.
    const field = panel.current?.querySelector<HTMLElement>('[autofocus], input:not([type=hidden]):not(:disabled), textarea, select');
    (field ?? panel.current)?.focus();
    return () => {
      stack.splice(stack.indexOf(id), 1);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  return toBody(
    <div
      className={styles.backdrop}
      onMouseDown={dismissible ? onClose : undefined}
      // In the body, but React passes its events up the tree it was opened
      // from: a dialog opened from a table row would click and right-click
      // that row too. Keys are left to bubble, for Escape on the document.
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`${styles.panel} ${styles[width]} ${dark ? styles.dark : ''}`}
        // mouseDown, not click: a drag that starts inside and ends on the
        // backdrop (selecting text) must not close it.
        onMouseDown={(event) => event.stopPropagation()}
      >
        {(title || actions) && (
          <header className={styles.header}>
            <h2 className={styles.title}>{title}</h2>
            {actions && <div className={styles.actions}>{actions}</div>}
            {dismissible && (
              <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                     strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </header>
        )}
        <div className={flush || dark ? styles.bodyFlush : styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </div>,
  );
}
