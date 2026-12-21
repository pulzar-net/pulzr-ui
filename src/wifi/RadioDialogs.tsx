import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '../Dialog';
import { Button, CheckboxField, LabeledControl, Notice, Segmented, SelectField, TextField } from '../Controls';
import { useCall, type WifiBackend, type WifiRoute } from './backend';
import {
  BAND_NAMES, SECURITY_LABELS, channelFits, channelText, countries, radioName,
  type ApSecurity, type Radio, type RadioInterface, type RadiosStatus,
} from './model';
import styles from './Wifi.module.css';

/**
 * The radios' dialogs: a radio's settings, a network it hosts, and an uplink
 * on a radio. Each makes its change through the backend and closes; the
 * gateway's console then watches the change settle (its apply-with-undo), the
 * cloud's sends it with the rest of its changes.
 */

function useSend(backend: WifiBackend, onSent: () => void, onClose: () => void) {
  return useCall(async (route: WifiRoute, body: Record<string, unknown>) => {
    const answer = await backend.send(route, body);
    onSent();
    onClose();
    return answer;
  });
}

const label = (status: RadiosStatus, radio: Radio) => `${radioName(status.radios, radio.id)}, ${BAND_NAMES[radio.band]}`;

// ── a radio ─────────────────────────────────────────────────────────────────

export function RadioDialog({ backend, status, radio, onClose, onSent }: {
  backend: WifiBackend;
  status: RadiosStatus;
  radio: Radio;
  onClose: () => void;
  onSent: () => void;
}) {
  const [enabled, setEnabled] = useState(radio.enabled);
  const [channel, setChannel] = useState(radio.channel.configured === 'auto' ? 'auto' : String(radio.channel.configured));
  const [width, setWidth] = useState(radio.width.configured);
  const [power, setPower] = useState(radio.txpower.configured == null ? 'max' : String(radio.txpower.configured));
  const was = radio.country ?? status.country ?? '00';
  const [country, setCountry] = useState(was);
  const send = useSend(backend, onSent, onClose);
  const countryList = useMemo(countries, []);

  const widths = radio.capabilities.widths.length ? radio.capabilities.widths : [20];
  const chooseWidth = (w: number) => {
    setWidth(w);
    // A channel that cannot carry the new width goes back to automatic rather
    // than leaving a choice the gateway will refuse.
    if (channel !== 'auto' && !channelFits(radio, Number(channel), w)) setChannel('auto');
  };
  const max = radio.txpower.max ?? 20;
  const powers = [{ value: 'max', label: `Maximum (${max} dBm)` }];
  for (let p = max - 1; p >= 1; p--) powers.push({ value: String(p), label: `${p} dBm` });
  const channels = [
    { value: 'auto', label: 'Automatic' },
    ...radio.capabilities.channels.map((c) => ({
      value: String(c.channel),
      label: `${c.channel} (${c.mhz} MHz${c.dfs ? ', DFS' : ''})`,
      disabled: !channelFits(radio, c.channel, width),
    })),
  ];
  const body = {
    radio: radio.id,
    enabled,
    width,
    txpower: power === 'max' ? 'max' : Number(power),
    ...(radio.sharedChannel ? {} : { channel: channel === 'auto' ? 'auto' : Number(channel) }),
    ...(country !== was ? { country } : {}),
  };

  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={label(status, radio)}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={send.pending}
                  onClick={() => void send.run('/radios/radio', body).catch(() => undefined)}>
            Apply
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <CheckboxField label="Radio On" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        {radio.sharedChannel ? (
          <SelectField label="Channel" value="shared" onChange={() => undefined} disabled
                       options={[{ value: 'shared', label: `Follows Uplink (${channelText(radio)})` }]} />
        ) : (
          <SelectField label="Channel" value={channel} onChange={setChannel} options={channels} />
        )}
        {widths.length > 1 && (
          <LabeledControl label="Width">
            <Segmented aria-label="Channel Width" value={width} onChange={chooseWidth}
                       options={widths.map((w) => ({ value: w, label: `${w} MHz` }))} />
          </LabeledControl>
        )}
        <SelectField label="Transmit Power" value={power} onChange={setPower} options={powers} />
        <SelectField label="Country (Every Radio)" value={country} onChange={setCountry} options={countryList} />
        {send.error && <Notice tone="error">{send.error.message}</Notice>}
      </div>
    </Dialog>
  );
}

// ── a hosted network ────────────────────────────────────────────────────────

export interface ApDraft {
  ssid: string;
  security: ApSecurity;
  key: string;
  network: string;
  hidden: boolean;
  isolate: boolean;
  enabled: boolean;
  allowOpen: boolean;
}

export function draftFor(status: RadiosStatus, iface?: RadioInterface | null): ApDraft {
  return {
    ssid: iface?.ssid ?? '',
    security: (iface && iface.security in SECURITY_LABELS ? iface.security : status.sae ? 'sae-mixed' : 'psk2') as ApSecurity,
    key: '',
    network: iface?.networks[0]?.id ?? status.networks[0]?.id ?? '',
    hidden: iface?.hidden ?? false,
    isolate: iface?.isolate ?? false,
    enabled: iface?.enabled ?? true,
    allowOpen: iface?.security === 'none',
  };
}

/** What is wrong with a draft before it is sent, or null. */
export function draftProblem(draft: ApDraft, editing: boolean): string | null {
  if (!draft.ssid.trim()) return 'Name the network.';
  if (new TextEncoder().encode(draft.ssid).length > 32) return 'A network name is at most 32 bytes.';
  if (draft.security === 'none') return draft.allowOpen ? null : 'Confirm the network is open to anybody.';
  if (!draft.key && editing) return null;
  if (draft.key.length < 8 || draft.key.length > 63) return 'A passphrase is 8 to 63 characters.';
  return null;
}

function bodyOf(draft: ApDraft) {
  return {
    ssid: draft.ssid,
    security: draft.security,
    key: draft.security === 'none' ? undefined : draft.key || undefined,
    network: draft.network,
    hidden: draft.hidden,
    isolate: draft.isolate,
    enabled: draft.enabled,
    allowOpen: draft.security === 'none' ? draft.allowOpen : undefined,
  };
}

export interface ApTarget {
  /** The hosted network being edited. */
  iface?: RadioInterface;
  /** The radio a new one goes on; absent, the dialog asks. */
  radio?: Radio;
  /** In place of the uplink's station on that radio. */
  replace?: boolean;
}

/**
 * A network a radio hosts. Its name and key go to the organization's Wi-Fi
 * networks as well, where the backend can keep them (Save to Organization):
 * the next gateway on the site hosts or joins it from there. The key is
 * written there only when one was typed; an edit that keeps it keeps the
 * stored one.
 */
export function ApDialog({ backend, status, target, onClose, onSent }: {
  backend: WifiBackend;
  status: RadiosStatus;
  target: ApTarget;
  onClose: () => void;
  onSent: () => void;
}) {
  const editing = target.iface ?? null;
  const choices = status.radios.filter((r) => r.capabilities.room.ap && r.present);
  const [draft, setDraft] = useState<ApDraft>(() => draftFor(status, target.iface));
  const [radio, setRadio] = useState(target.radio?.id ?? choices[0]?.id ?? '');
  const [save, setSave] = useState(!!backend.saveHosted);
  const set = (next: Partial<ApDraft>) => setDraft({ ...draft, ...next });
  const send = useCall(async () => {
    await backend.send('/radios/ap', { ...bodyOf(draft), ...(editing ? { id: editing.id } : { radio, replace: target.replace }) });
    // Kept after the gateway took it: a network the organization holds and
    // no gateway hosts helps nobody.
    if (save && backend.saveHosted && (draft.key || draft.security === 'none')) {
      await backend.saveHosted({ ssid: draft.ssid.trim(), security: draft.security, key: draft.key || undefined });
    }
    onSent();
    onClose();
  });

  const problem = draftProblem(draft, !!editing);
  const securities = (Object.keys(SECURITY_LABELS) as ApSecurity[])
    .filter((s) => status.sae || (s !== 'sae' && s !== 'sae-mixed'))
    .map((s) => ({ value: s, label: SECURITY_LABELS[s] }));
  const title = editing ? `Edit ${editing.ssid ?? 'Network'}`
    : target.replace && target.radio ? `Host on ${radioName(status.radios, target.radio.id)}`
    : 'Add Network';

  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!!problem || (!editing && !radio)} loading={send.pending}
                  onClick={() => void send.run().catch(() => undefined)}>
            {editing ? 'Save' : target.replace ? 'Switch' : 'Add'}
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        {!editing && !target.radio && (
          <SelectField label="Radio" value={radio} onChange={setRadio}
                       options={choices.map((r) => ({ value: r.id, label: label(status, r) }))} />
        )}
        <TextField label="Network Name" value={draft.ssid} maxLength={32} autoComplete="off" autoFocus
                   onChange={(e) => set({ ssid: e.target.value })} />
        <LabeledControl label="Security">
          <Segmented aria-label="Security" value={draft.security} options={securities}
                     onChange={(security) => set({ security })} />
        </LabeledControl>
        {draft.security === 'none' ? (
          <CheckboxField label="Open to Anybody Nearby" checked={draft.allowOpen}
                         onChange={(e) => set({ allowOpen: e.target.checked })} />
        ) : (
          <TextField label="Passphrase" type="password" autoComplete="new-password" value={draft.key}
                     placeholder={editing ? 'Unchanged' : ''} maxLength={63}
                     onChange={(e) => set({ key: e.target.value })} />
        )}
        {status.networks.length > 1 && (
          <SelectField label="Network" value={draft.network} onChange={(network) => set({ network })}
                       options={status.networks.map((n) => ({ value: n.id, label: n.label }))} />
        )}
        <div className={styles.checks}>
          <CheckboxField label="Hidden" checked={draft.hidden} onChange={(e) => set({ hidden: e.target.checked })} />
          <CheckboxField label="Isolate Clients" checked={draft.isolate}
                         onChange={(e) => set({ isolate: e.target.checked })} />
          {editing && (
            <CheckboxField label="On" checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          )}
          {backend.saveHosted && (
            <CheckboxField label="Save to Organization" checked={save} onChange={(e) => setSave(e.target.checked)} />
          )}
        </div>
        {send.error && <Notice tone="error">{send.error.message}</Notice>}
      </div>
    </Dialog>
  );
}

export function RemoveApDialog({ backend, status, iface, onClose, onSent }: {
  backend: WifiBackend;
  status: RadiosStatus;
  iface: RadioInterface;
  onClose: () => void;
  onSent: () => void;
}) {
  const send = useSend(backend, onSent, onClose);
  const radio = status.radios.find((r) => r.interfaces.some((i) => i.id === iface.id));
  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={`Remove ${iface.ssid ?? 'Network'}`}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={send.pending}
                  onClick={() => void send.run('/radios/ap/remove', { id: iface.id }).catch(() => undefined)}>
            Remove
          </Button>
        </>
      }
    >
      <dl className={styles.facts}>
        <dt>Network</dt><dd>{iface.networks.map((n) => n.label).join(', ') || '—'}</dd>
        <dt>Clients</dt><dd>{iface.clients?.length ?? 0}</dd>
        {radio && status.radios.length > 1 && <><dt>Radio</dt><dd>{label(status, radio)}</dd></>}
      </dl>
      {send.error && <Notice tone="error">{send.error.message}</Notice>}
    </Dialog>
  );
}

// ── an uplink on a radio ────────────────────────────────────────────────────

/**
 * The uplink onto a radio that has none while another radio's carries it:
 * the network the uplink is on now, rejoined here, or another one through the
 * join wizard (onChooseNetwork). The radio carrying it keeps carrying it
 * until this one is online, then stays as the fallback.
 *
 * The network the uplink is on now is offered only when this radio hears it:
 * a 2.4 GHz-only network rejoined on the 5 GHz radio is a join that cannot
 * work, found out two minutes later.
 */
export function UplinkDialog({ backend, status, radio, ssid, onClose, onSent, onChooseNetwork }: {
  backend: WifiBackend;
  status: RadiosStatus;
  radio: Radio;
  /** The network the other radio's uplink is on. */
  ssid: string | null;
  onClose: () => void;
  onSent: () => void;
  onChooseNetwork: () => void;
}) {
  const send = useSend(backend, onSent, onClose);
  const [network, setNetwork] = useState<'keep' | 'new'>(ssid ? 'keep' : 'new');
  const scan = useCall(() => backend.scan(radio.id));
  useEffect(() => {
    if (ssid) void scan.run().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radio.id]);
  // A scan that heard nothing proves nothing about the network, so only a
  // list without it counts as not heard.
  const heard = scan.data?.networks ?? [];
  const unheard = !!ssid && heard.length > 0 && !heard.some((n) => n.ssid === ssid);
  const carrying = status.uplinks.find((u) => u.radio !== radio.id);
  const from = status.radios.find((r) => r.id === carrying?.radio);
  const keep = network === 'keep' && !!ssid && !unheard;
  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={`Uplink on ${radioName(status.radios, radio.id)}`}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={send.pending || (keep && scan.pending)}
                  onClick={() => (keep
                    ? void send.run('/radios/uplink', { radio: radio.id, ssid, saved: true }).catch(() => undefined)
                    : onChooseNetwork())}>
            {keep ? 'Join' : 'Choose Network'}
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        {unheard && <Notice tone="warning">{`${ssid} is not heard on ${BAND_NAMES[radio.band]}.`}</Notice>}
        {ssid && !unheard && (
          <LabeledControl label="Network">
            <Segmented aria-label="Network" value={network} onChange={setNetwork}
                       options={[{ value: 'keep', label: ssid }, { value: 'new', label: 'Another Network' }]} />
          </LabeledControl>
        )}
        <dl className={styles.facts}>
          <dt>Radio</dt><dd>{label(status, radio)}</dd>
          {from && <><dt>Fallback</dt><dd>{label(status, from)}</dd></>}
        </dl>
        {send.error && <Notice tone="error">{send.error.message}</Notice>}
      </div>
    </Dialog>
  );
}

/** A radio's uplink taken off it. The first uplink leaves its network
    (keeping it saved); a second uplink's station is removed. */
export function RemoveUplinkDialog({ backend, status, iface, onClose, onSent }: {
  backend: WifiBackend;
  status: RadiosStatus;
  iface: RadioInterface;
  onClose: () => void;
  onSent: () => void;
}) {
  const send = useSend(backend, onSent, onClose);
  const radio = status.radios.find((r) => r.interfaces.some((i) => i.id === iface.id));
  const first = iface.owner === 'uplink';
  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={`Disconnect ${iface.ssid ?? 'Uplink'}`}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={send.pending} disabled={!radio}
                  onClick={() => void (first
                    ? send.run('/access/wifi/forget', { ssid: iface.ssid, keep: true })
                    : send.run('/radios/uplink/remove', { radio: radio!.id })).catch(() => undefined)}>
            Disconnect
          </Button>
        </>
      }
    >
      {radio && (
        <dl className={styles.facts}>
          <dt>Radio</dt><dd>{label(status, radio)}</dd>
          {first && <><dt>Saved</dt><dd>Kept</dd></>}
        </dl>
      )}
      {send.error && <Notice tone="error">{send.error.message}</Notice>}
    </Dialog>
  );
}
