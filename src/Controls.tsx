import type { ButtonHTMLAttributes, ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Banner } from '@astryxdesign/core/Banner';
import { Spinner as AstryxSpinner } from '@astryxdesign/core/Spinner';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import type { IconComponent } from './Tip';
import styles from './Controls.module.css';

/**
 * The controls the shared parts are built from (the Wi-Fi wizard, the
 * settings cards), on Astryx's, so they look and behave the same in the
 * gateway's console and the cloud's. The props are the ones the parts
 * already pass; each maps onto Astryx's own.
 */

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'quiet';
const BUTTON_VARIANT = { default: 'secondary', primary: 'primary', danger: 'destructive', quiet: 'ghost' } as const;

/**
 * `primary` is the one thing the screen is for; `danger` is the destructive
 * one; `quiet` is the third action beside two others. `loading` spins and
 * blocks a second press: a submit that can be pressed twice will be.
 */
export function Button({ variant = 'default', size, loading, icon: Icon, children, disabled, type, title, ...rest }:
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
    variant?: ButtonVariant;
    /** Fits a table row at the row's own height. */
    size?: 'row';
    loading?: boolean;
    icon?: IconComponent;
    children?: ReactNode;
  }) {
  const label = typeof children === 'string' ? children : (rest['aria-label'] ?? title ?? '');
  return (
    <AstryxButton
      {...rest}
      label={label}
      variant={BUTTON_VARIANT[variant]}
      size={size === 'row' ? 'sm' : 'md'}
      isLoading={loading}
      isDisabled={disabled}
      type={type === 'submit' || type === 'reset' ? type : 'button'}
      tooltip={title}
      icon={Icon ? <Icon size={size === 'row' ? 13 : 14} strokeWidth={2} aria-hidden /> : undefined}
    >
      {typeof children === 'string' ? undefined : children}
    </AstryxButton>
  );
}

type TextType = 'text' | 'password' | 'email' | 'search' | 'tel' | 'url';
const TEXT_TYPES: readonly string[] = ['text', 'password', 'email', 'search', 'tel', 'url'];

export function TextField({
  label, mono, value, onChange, type, maxLength, disabled, readOnly, autoFocus, spellCheck, inputMode, name,
  placeholder, autoComplete, 'aria-invalid': invalid, title, onKeyDown, onBlur, onFocus,
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Read a character at a time, or copied by hand off a screen. */
  mono?: boolean;
}) {
  const numeric = type === 'number';
  return (
    <TextInput
      label={label}
      value={value === undefined || value === null ? '' : String(value)}
      onChange={(next: string, event: ChangeEvent<HTMLInputElement>) => {
        if (maxLength !== undefined && next.length > maxLength) return;
        onChange?.(event);
      }}
      type={type && TEXT_TYPES.includes(type) ? (type as TextType) : 'text'}
      inputMode={numeric ? 'decimal' : inputMode}
      isDisabled={disabled}
      isReadOnly={readOnly}
      hasAutoFocus={autoFocus}
      hasSpellCheck={spellCheck === undefined ? undefined : spellCheck === true || spellCheck === 'true'}
      htmlName={name}
      placeholder={placeholder}
      autoComplete={autoComplete}
      labelTooltip={title}
      status={invalid === true || invalid === 'true' ? { type: 'error' } : undefined}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onFocus={onFocus}
      width="100%"
      controlClassName={mono ? styles.mono : undefined}
    />
  );
}

export interface FieldOption<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
}

export function SelectField<V extends string = string>({ label, value, onChange, options, disabled }: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: FieldOption<V>[];
  disabled?: boolean;
}) {
  return (
    <Selector
      label={label}
      value={value}
      onChange={(next: string) => onChange(next as V)}
      options={options.map((o) => ({ value: o.value, label: o.label, disabled: o.disabled }))}
      isDisabled={disabled}
      width="100%"
    />
  );
}

export function CheckboxField({ label, checked, onChange, disabled, name }:
  InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <CheckboxInput
      label={label}
      value={!!checked}
      onChange={(_next: boolean, event: ChangeEvent<HTMLInputElement>) => onChange?.(event)}
      isDisabled={disabled}
      htmlName={name}
    />
  );
}

/** One control's row of fields: two to a line where there is room. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={styles.fieldRow}>{children}</div>;
}

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

/**
 * The gateway's state now, in a sentence: Astryx's banner, an icon as well
 * as a color. The sentence is the banner's title; there is no heading over it.
 */
export function Notice({ tone = 'info', children }: { tone?: NoticeTone; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : undefined}>
      <Banner status={tone} title={children} container="card" />
    </div>
  );
}

/** Waiting, in the middle of what it is waiting to fill. */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className={styles.waiting}>
      <AstryxSpinner size="md" label={label} aria-label={label ?? 'Loading'} />
    </div>
  );
}

export interface SegmentedOption<V extends string | number> {
  value: V;
  label: string;
  disabled?: boolean;
  /** Why it cannot be chosen. Not drawn: Astryx's segments take no tooltip. */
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
    <SegmentedControl
      label={ariaLabel}
      value={String(value)}
      isDisabled={disabled}
      onChange={(next: string) => {
        const option = options.find((o) => String(o.value) === next);
        if (option && option.value !== value) onChange(option.value);
      }}
    >
      {options.map((option) => (
        <SegmentedControlItem key={String(option.value)} value={String(option.value)} label={option.label}
                              isDisabled={option.disabled} />
      ))}
    </SegmentedControl>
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
