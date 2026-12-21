import styles from './Switch.module.css';

/**
 * On or off, applied the moment it is flipped: a forward, a protection. A
 * checkbox underneath (role="switch"), so a keyboard and a screen reader get
 * the browser's own; `aria-label` names what it switches, since a table row
 * or a card's corner has no label beside it.
 */
export function Switch({ checked, onChange, disabled, 'aria-label': ariaLabel }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label': string;
}) {
  return (
    <input
      type="checkbox"
      role="switch"
      className={styles.switch}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.checked)}
      onClick={(event) => event.stopPropagation()}
    />
  );
}
