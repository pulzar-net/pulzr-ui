import { Switch as AstryxSwitch } from '@astryxdesign/core/Switch';

/**
 * On or off, applied the moment it is flipped: a forward, a protection.
 * Astryx's switch (a checkbox with role="switch" underneath), its label
 * hidden: `aria-label` names what it switches, since a table row or a card's
 * corner has no label beside it. A click on it stays on it, so the row it
 * sits in does not open as well.
 */
export function Switch({ checked, onChange, disabled, 'aria-label': ariaLabel }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label': string;
}) {
  return (
    <span onClick={(event) => event.stopPropagation()} style={{ display: 'inline-flex' }}>
      <AstryxSwitch label={ariaLabel} isLabelHidden value={checked} isDisabled={disabled} size="sm"
                    onChange={(next) => onChange(next)} />
    </span>
  );
}
