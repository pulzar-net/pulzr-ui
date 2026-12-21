import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { IconComponent } from './Tip';
import styles from './Controls.module.css';

/**
 * The controls the shared parts are built from (the Wi-Fi wizard, the
 * settings cards), drawn from the tokens so they look the same in the
 * gateway's console and the cloud's.
 */

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'quiet';

/**
 * `primary` is the one thing the screen is for; `danger` is outlined, so a
 * destructive action is aimed at rather than hit by habit; `quiet` is the
 * third action beside two others. `loading` disables it and spins: a submit
 * that can be pressed twice will be.
 */
export function Button({ variant = 'default', size, loading, icon: Icon, children, className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    /** Fits a table row at the row's own height. */
    size?: 'row';
    loading?: boolean;
    icon?: IconComponent;
    children?: ReactNode;
  }) {
  return (
    <button
      type="button"
      {...rest}
      className={[styles.button, variant === 'default' ? '' : styles[variant], size === 'row' ? styles.row : '', className ?? '']
        .filter(Boolean).join(' ')}
      disabled={rest.disabled || loading}
    >
      {loading ? <span className={styles.busy} aria-hidden /> : Icon && <Icon size={size === 'row' ? 13 : 14} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

export function TextField({ label, mono, ...rest }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Read a character at a time, or copied by hand off a screen. */
  mono?: boolean;
}) {
  const id = useId();
  return (
    <Labeled label={label} htmlFor={id}>
      <input id={id} {...rest} className={`${styles.input} ${mono ? styles.mono : ''}`} />
    </Labeled>
  );
}

export interface FieldOption<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
}

/** The platform's own list: on a phone, its own picker. */
export function SelectField<V extends string = string>({ label, value, onChange, options, disabled }: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: FieldOption<V>[];
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Labeled label={label} htmlFor={id}>
      <select id={id} className={`${styles.input} ${styles.select}`} value={value} disabled={disabled}
              onChange={(event) => onChange(event.target.value as V)}>
        {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
      </select>
    </Labeled>
  );
}

export function CheckboxField({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.check} htmlFor={id}>
        <input id={id} type="checkbox" {...rest} />
        <span>{label}</span>
      </label>
    </div>
  );
}

/** One control's row of fields: two to a line where there is room. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={styles.fieldRow}>{children}</div>;
}

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';
const NOTICE_ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle } as const;

/** The gateway's state now, in a sentence: an icon as well as a color. */
export function Notice({ tone = 'info', children }: { tone?: NoticeTone; children: ReactNode }) {
  const Icon = NOTICE_ICON[tone];
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon size={15} strokeWidth={1.9} className={styles.noticeIcon} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

/** Waiting, in the middle of what it is waiting to fill. */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className={styles.waiting} role="status">
      <span className={styles.spinner} aria-hidden />
      {label && <span>{label}</span>}
    </div>
  );
}

export interface SegmentedOption<V extends string | number> {
  value: V;
  label: string;
  disabled?: boolean;
  /** Why it cannot be chosen, as a tooltip. */
  title?: string;
}

/** Exactly one of two to four, each a tap: a band, a security, a role. */
export function Segmented<V extends string | number>({ value, options, onChange, disabled, 'aria-label': ariaLabel }: {
  value: V;
  options: SegmentedOption<V>[];
  onChange: (value: V) => void;
  disabled?: boolean;
  'aria-label': string;
}) {
  return (
    <div className={styles.segmented} role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? styles.on : undefined}
          aria-pressed={option.value === value}
          disabled={disabled || option.disabled}
          title={option.title}
          onClick={() => option.value !== value && onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A field whose control is not an input: a Segmented, a list. */
export function LabeledControl({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </div>
  );
}
