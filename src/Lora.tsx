import type { ReactNode } from 'react';
import { Notice, Segmented } from './Controls';
import { SettingsCard, SettingsRow } from './Settings';
import { StatusDot } from './Status';
import { Switch } from './Switch';
import type { IconComponent } from './Tip';
import styles from './Lora.module.css';

/**
 * What a gateway's region detection says (PulzrOS pulzr-lora-region, read by
 * the gateway's console and reported to Pulzr Cloud the same): the plan in
 * use, the band its card was built for, the country it is in, the plan those
 * settle on, and the plans a person may still choose between.
 */
export interface LoraRegion {
  /** The plan in use. */
  region: string | null;
  /** Who set the plan in use. */
  setBy: 'person' | 'detected' | 'board' | string;
  /** The card's frequency band, as its range in MHz ("902-928"). */
  band: string | null;
  bandSource: 'factory' | null;
  factoryPlan: string | null;
  /** ISO 3166 alpha-2. */
  country: string | null;
  countrySource: 'gnss' | 'modem' | 'map' | null;
  /** The plan detection settles on, when it settles on one. */
  plan: string | null;
  planSource: 'factory' | 'country' | null;
  /** The plans a person may pick; empty where there is nothing to choose. */
  choices: string[];
  mismatch: 'band' | 'plan' | 'unsupported' | null;
}

/** How uplinks leave: the gateway's state and its two delivery settings. */
export interface LoraDelivery {
  sending: boolean | null;
  allowCellular: boolean | null;
  buffer: boolean | null;
  /** Holding needs storage to keep the queue on: false is "no SD card". */
  persistent?: boolean | null;
  /** The local broker the queue runs on, where holding is on. */
  brokerRunning?: boolean | null;
  queued?: string | null;
}

const POSITION: Record<string, string> = { gnss: 'GNSS position', modem: 'modem position', map: 'map position' };

/** A country's name in the reader's language, or its code where the browser has none. */
export function countryName(code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(undefined, { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "902-928 MHz". */
export function bandText(band: string | null): string | null {
  return band ? `${band.replace('-', '–')} MHz` : null;
}

/** What the plan in use is and where it came from: "US915, detected from the factory record". */
export function regionText(r: LoraRegion): string | null {
  if (!r.region) return null;
  if (r.plan && r.region === r.plan && r.choices.length < 2) {
    return r.planSource === 'factory'
      ? `${r.region}, detected from the factory record`
      : `${r.region}, detected from its ${POSITION[r.countrySource ?? ''] ?? 'position'}`;
  }
  if (r.setBy === 'person') return `${r.region}, chosen`;
  if (r.setBy === 'detected') return `${r.region}, detected`;
  return `${r.region}, board default`;
}

/** The one sentence a mismatch earns, or null. */
export function regionProblem(r: LoraRegion): string | null {
  const where = countryName(r.country) ?? 'this country';
  switch (r.mismatch) {
    case 'band': return `A ${bandText(r.band)} card is not legal in ${where}.`;
    case 'unsupported': return `No plan this gateway carries is legal in ${where}.`;
    case 'plan': return r.country
      ? `${r.region} is not legal in ${where}.`
      : `${r.region} does not match the factory record.`;
    default: return null;
  }
}

/**
 * A gateway's LoRaWAN, at the head of its LoRaWAN page in both consoles: the
 * region plan as a fact, and how uplinks are delivered. The plan is a choice
 * only where detection leaves one (`region.choices`); the host decides what a
 * change does (the gateway's console applies it, the cloud stages it), and
 * passes `onRegion` and `onDelivery` only where this person may change them.
 */
export function LoraCard({
  region, delivery, value, onRegion, onDelivery, title = 'LoRaWAN', icon, actions, disabled, children,
}: {
  region: LoraRegion | null;
  delivery?: LoraDelivery | null;
  /** The plan shown in the choice: a staged one, else the plan in use. */
  value?: string | null;
  onRegion?: (plan: string) => void;
  onDelivery?: (change: { allowCellular?: boolean; buffer?: boolean }) => void;
  title?: string;
  icon?: IconComponent;
  actions?: ReactNode;
  disabled?: boolean;
  /** Rows of the host's own, after these. */
  children?: ReactNode;
}) {
  const problem = region ? regionProblem(region) : null;
  const choosing = Boolean(region && onRegion && region.choices.length > 0);
  const chosen = value ?? region?.region ?? '';
  // The plan in use stays visible among the choices when it is not one of
  // them, greyed: what is being replaced.
  const options = region ? [...region.choices, ...(chosen && !region.choices.includes(chosen) ? [chosen] : [])]
    .map((plan) => ({ value: plan, label: plan, disabled: !region.choices.includes(plan) })) : [];
  const holding = Boolean(delivery?.buffer && delivery.persistent !== false);

  return (
    <SettingsCard title={title} icon={icon} actions={actions}>
      {problem && <div className={styles.notice}><Notice tone="warning">{problem}</Notice></div>}
      {delivery && delivery.buffer && delivery.persistent === false && (
        <div className={styles.notice}><Notice tone="warning">No SD card. Uplinks are not being held.</Notice></div>
      )}
      {delivery && holding && delivery.brokerRunning === false && (
        <div className={styles.notice}>
          <Notice tone="error">Holding is on and the local broker is not running. Uplinks are being lost.</Notice>
        </div>
      )}
      {delivery && delivery.sending === false && (
        <div className={styles.notice}>
          <Notice tone={holding ? 'warning' : 'error'}>
            {holding ? 'Wired and Wi-Fi are down. Uplinks are being held.' : 'Wired and Wi-Fi are down. Uplinks are being dropped.'}
          </Notice>
        </div>
      )}

      <SettingsRow label="Region">
        {choosing ? (
          <Segmented
            aria-label="Region"
            value={chosen}
            disabled={disabled}
            options={options}
            onChange={(plan) => onRegion!(plan)}
          />
        ) : region ? regionText(region) : null}
      </SettingsRow>
      {region?.band && (
        <SettingsRow label="Band">{`${bandText(region.band)}, factory record`}</SettingsRow>
      )}
      {region?.country && (
        <SettingsRow label="Country">
          {`${countryName(region.country)}, ${POSITION[region.countrySource ?? ''] ?? 'position'}`}
        </SettingsRow>
      )}

      {delivery && (
        <>
          <SettingsRow label="Sending">
            {delivery.sending == null ? null : (
              <StatusDot tone={delivery.sending ? 'ok' : holding ? 'warn' : 'bad'}>
                {delivery.sending ? 'Yes' : holding ? 'Held' : 'No'}
              </StatusDot>
            )}
          </SettingsRow>
          {holding && delivery.queued != null && <SettingsRow label="Queued">{delivery.queued}</SettingsRow>}
          <SettingsRow label="Uplinks Over Cellular">
            {delivery.allowCellular == null ? null : (
              <Switch aria-label="Uplinks Over Cellular" checked={delivery.allowCellular}
                      disabled={disabled || !onDelivery}
                      onChange={(next) => onDelivery?.({ allowCellular: next })} />
            )}
          </SettingsRow>
          <SettingsRow label="Hold Unsent Uplinks">
            {delivery.buffer == null ? null : (
              <Switch aria-label="Hold Unsent Uplinks" checked={delivery.buffer}
                      disabled={disabled || !onDelivery}
                      onChange={(next) => onDelivery?.({ buffer: next })} />
            )}
          </SettingsRow>
        </>
      )}
      {children}
    </SettingsCard>
  );
}
