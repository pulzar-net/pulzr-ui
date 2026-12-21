import type { ReactNode } from 'react';
import styles from './StepPage.module.css';

/**
 * The one page every step between the Pulzr site and a gateway's console is
 * drawn on: signing in to the gateway, claiming it, the code and its QR,
 * adopting it, the handoff from the cloud back to it, and each of their
 * waits and refusals.
 *
 * There were five of these, some on a card and some not, with their own
 * title sizes and their own idea of where the buttons went, so walking from
 * one console to the other read as five products. Now a step is this page
 * with its own words: the brand in the corner, one card, the step's state and
 * title, what it shows, its buttons, and the quieter ways out under a rule.
 */
export type StepState = 'wait' | 'done' | 'warn' | 'error';

export function StepPage({ brand, state, title, children, actions, links, wide }: {
  /** The host's brand, top left of the window. */
  brand?: ReactNode;
  /** A mark before the title: waiting on something, done, or refused. */
  state?: StepState;
  title: ReactNode;
  /** What this step shows: a code, its QR, the facts to check, fields. */
  children?: ReactNode;
  /** The step's buttons, the primary one last. */
  actions?: ReactNode;
  /** The other ways out (look around first, no internet, recovery), quiet,
      under a rule. */
  links?: ReactNode;
  /** Room for a table of choices rather than a form. */
  wide?: boolean;
}) {
  return (
    <div className={styles.page}>
      {brand && <div className={styles.brand}>{brand}</div>}
      <main className={`${styles.card} ${wide ? styles.wide : ''}`}>
        <header className={styles.head}>
          {state && <StateMark state={state} />}
          <h1 className={styles.title}>{title}</h1>
        </header>
        {children != null && children !== false && <div className={styles.body}>{children}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
        {links && <div className={styles.links}>{links}</div>}
      </main>
    </div>
  );
}

const MARK: Record<Exclude<StepState, 'wait'>, { label: string; path: string }> = {
  done: { label: 'Done', path: 'M20 6 9 17l-5-5' },
  warn: { label: 'Attention', path: 'M12 9v4M12 17h.01' },
  error: { label: 'Refused', path: 'M18 6 6 18M6 6l12 12' },
};

function StateMark({ state }: { state: StepState }) {
  if (state === 'wait') return <span className={styles.wait} role="status" aria-label="Waiting" />;
  const mark = MARK[state];
  return (
    <span className={`${styles.mark} ${styles[state]}`} role="img" aria-label={mark.label}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
           strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={mark.path} />
      </svg>
    </span>
  );
}

/**
 * A code read off one screen and typed or said into another: monospace,
 * spaced, large enough to read at arm's length. Selecting it selects all of it.
 */
export function StepCode({ children }: { children: ReactNode }) {
  return <code className={styles.code}>{children}</code>;
}

/** A QR on a white plate in either theme: scanners cope badly with an inverted code. */
export function StepQr({ svg, label }: { svg: string; label: string }) {
  return (
    <div className={styles.qr} role="img" aria-label={label}
         // The SVG is the host's own rendering of its own URL, not user content.
         dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

/** One quiet way out, as a button or a link, for StepPage's `links`. */
export function StepLink({ onClick, href, icon, children }: {
  onClick?: () => void;
  href?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  if (href) {
    return <a className={styles.link} href={href}>{icon}{children}</a>;
  }
  return <button type="button" className={styles.link} onClick={onClick}>{icon}{children}</button>;
}
