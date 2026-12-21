import type { ElementType, MouseEventHandler, ReactNode } from 'react';
import type { IconComponent } from './Tip';
import styles from './Settings.module.css';

/**
 * A settings page: one column of cards, scrolled, each card one thing a
 * person sets (a name, a position, a radio, a way in). Every console that
 * configures a gateway uses it, so a new setting is a card and a few rows,
 * never a form of its own.
 *
 * A card's rows are label and value. Anything with more to it than a field or
 * a switch (a map, a list to edit, a wizard) is a row that opens a sub-page or
 * a dialog, with a chevron: the card says what it is set to, not how to set it.
 */
export function SettingsList({ children }: { children: ReactNode }) {
  return <div className={styles.list}>{children}</div>;
}

/**
 * `actions` sits on the title's row, at its right: a status chip, an edit
 * pencil, a menu. `danger` is the card of things that cannot be undone.
 */
export function SettingsCard({ title, icon: Icon, actions, danger = false, flush = false, id, children }: {
  title: string;
  icon?: IconComponent;
  actions?: ReactNode;
  danger?: boolean;
  /** Content runs to the card's edges: a map, a list that draws its own rules. */
  flush?: boolean;
  /** An anchor to scroll to: a link elsewhere names the card. */
  id?: string;
  children?: ReactNode;
}) {
  return (
    <section id={id} className={`${styles.card} ${danger ? styles.danger : ''}`}>
      <header className={styles.head}>
        <h2 className={styles.title}>
          {Icon && <Icon size={15} strokeWidth={1.9} aria-hidden />}
          {title}
        </h2>
        {actions && <span className={styles.actions}>{actions}</span>}
      </header>
      {children != null && children !== false && (
        <div className={flush ? styles.flush : styles.body}>{children}</div>
      )}
    </section>
  );
}

/** A router's link, or a plain anchor where there is no router. */
function Anchor({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return <a href={to} className={className}>{children}</a>;
}

const Chevron = () => (
  <svg className={styles.chevron} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/**
 * One setting: its label, and what it is set to or the control that sets it.
 * With `to` (a sub-page) or `onClick` (a dialog) the whole row opens it and
 * ends in a chevron. `wide` puts the control under the label: a text area, a
 * list.
 */
export function SettingsRow({ label, children, to, onClick, link: LinkAs = Anchor, wide = false, mono = false, disabled }: {
  label: ReactNode;
  children?: ReactNode;
  to?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** The host's router link for `to`, as ItemList takes it. */
  link?: ElementType;
  wide?: boolean;
  /** An address, a key: read a character at a time. */
  mono?: boolean;
  disabled?: boolean;
}) {
  const value = (
    <span className={`${styles.value} ${mono ? styles.mono : ''}`}>
      {children == null || children === '' ? <span className={styles.none}>—</span> : children}
    </span>
  );
  const body = (
    <>
      <span className={styles.label}>{label}</span>
      {value}
      {(to || onClick) && <Chevron />}
    </>
  );
  const cls = `${styles.row} ${wide ? styles.wide : ''}`;
  if (to && !disabled) return <LinkAs to={to} className={`${cls} ${styles.open}`}>{body}</LinkAs>;
  if (onClick) {
    return (
      <button type="button" className={`${cls} ${styles.open}`} onClick={onClick} disabled={disabled}>
        {body}
      </button>
    );
  }
  return <div className={cls}>{body}</div>;
}

/** The commands at a card's foot (Transfer, Remove): right-aligned, wrapping. */
export function SettingsActions({ children }: { children: ReactNode }) {
  return <div className={styles.foot}>{children}</div>;
}
