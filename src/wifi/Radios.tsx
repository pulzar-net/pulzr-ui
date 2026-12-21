import { useState, type ComponentType } from 'react';
import {
  ArrowUpFromLine, ChevronDown, LogIn, Pencil, Plus, RadioTower, SlidersHorizontal, Trash2, Unplug, Waypoints,
} from 'lucide-react';
import { Chip, type ChipTone } from '../Card';
import { Notice, Segmented } from '../Controls';
import { IconHint } from '../Tip';
import type { WifiBackend } from './backend';
import { JoinWizard } from './JoinWizard';
import {
  ApDialog, RadioDialog, RemoveApDialog, RemoveUplinkDialog, UplinkDialog, type ApTarget,
} from './RadioDialogs';
import {
  BAND_NAMES, REACH_WARNING, channelText, explain, joiningIface, radioName, radioRole, securityLabel, signalBars,
  type Radio, type RadioClient, type RadioInterface, type RadiosStatus, type UplinkReach, type WifiFailureInfo,
} from './model';
import styles from './Wifi.module.css';

/**
 * A gateway's Wi-Fi, a card per radio. Each radio does one job: it hosts
 * networks (an access point) or it joins one (an uplink). The card's first
 * control is that choice; under it, the networks it hosts or the one it is
 * on. Switching a joined radio to hosting gives its uplink up in the same
 * change; switching a hosting radio to an uplink asks for the network, and,
 * where another radio's uplink carries the traffic, keeps that one until the
 * new one is online (the gateway's handover).
 *
 * Both consoles draw this page. What it reads is GET /api/radios as the
 * gateway answers it; what it changes goes through the backend.
 */

type Wizard = { radio: string | null; closeOnSend?: boolean; current: { ssid: string; up: boolean; address: string | null } | null };

export function Radios({
  backend,
  status,
  editable = true,
  reach,
  failure,
  ClientName,
  open,
  onOpen,
  onSent,
}: {
  backend: WifiBackend;
  status: RadiosStatus;
  /** False: nothing on the page changes anything (no access, or offline). */
  editable?: boolean;
  /** Whether a Wi-Fi uplink, by its interface (wwifi), reaches the internet. */
  reach?: (iface: string) => UplinkReach | undefined;
  /** Why the first uplink is not up, as the gateway last read it. */
  failure?: WifiFailureInfo | null;
  /** A client's name or maker, linked to its page where the host has one. */
  ClientName?: ComponentType<{ mac: string }>;
  /** The radio whose settings are open, where the host opens them too (a
   *  diagram of the gateway); left out, the page keeps it. */
  open?: string | null;
  onOpen?: (radio: string | null) => void;
  /** A change was made: read again, and watch it settle. */
  onSent: () => void;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const settingsId = open !== undefined ? open : opened;
  const setSettings = (radio: Radio | null) => (onOpen ?? setOpened)(radio?.id ?? null);
  const settings = status.radios.find((r) => r.id === settingsId) ?? null;
  const [ap, setAp] = useState<ApTarget | null>(null);
  const [removingAp, setRemovingAp] = useState<RadioInterface | null>(null);
  const [removingUplink, setRemovingUplink] = useState<RadioInterface | null>(null);
  const [moving, setMoving] = useState<Radio | null>(null);
  const [wizard, setWizard] = useState<Wizard | null>(null);

  const stationOn = (radio: Radio) => status.uplinks.find((u) => u.radio === radio.id) ?? null;
  const otherUplink = (radio: Radio) => status.uplinks.find((u) => u.radio !== radio.id) ?? null;

  // A radio becoming an uplink: with another radio's carrying the traffic
  // there is a choice of network (the same one, or another); with none, the
  // wizard on this radio's scan.
  const toUplink = (radio: Radio) => {
    if (otherUplink(radio)) setMoving(radio);
    else setWizard({ radio: radio.id, current: null });
  };
  const changeNetwork = (radio: Radio, iface: RadioInterface) => {
    const station = stationOn(radio);
    setWizard({
      // The first uplink's network is changed through its own route, which
      // keeps its saved networks and roaming; any other through the radio's.
      radio: iface.owner === 'uplink' ? null : radio.id,
      current: station ? { ssid: station.ssid, up: station.up, address: station.address } : null,
    });
  };

  if (!status.radios.length) return null;

  return (
    <div className={styles.radios}>
      <HandoverNotice status={status} />
      {status.radios.map((radio) => (
        <RadioCard
          key={radio.id}
          status={status}
          radio={radio}
          editable={editable}
          reach={reach}
          failure={failure}
          ClientName={ClientName}
          signIn={backend.signIn}
          onSettings={() => setSettings(radio)}
          onHost={() => setAp({ radio, replace: radioRole(radio) === 'uplink' })}
          onUplink={() => toUplink(radio)}
          onAddAp={() => setAp({ radio })}
          onEditAp={(iface) => setAp({ iface, radio })}
          onRemoveAp={setRemovingAp}
          onChangeNetwork={(iface) => changeNetwork(radio, iface)}
          onDisconnect={setRemovingUplink}
        />
      ))}

      {settings && (
        <RadioDialog backend={backend} status={status} radio={settings} onClose={() => setSettings(null)} onSent={onSent} />
      )}
      {ap && <ApDialog backend={backend} status={status} target={ap} onClose={() => setAp(null)} onSent={onSent} />}
      {removingAp && (
        <RemoveApDialog backend={backend} status={status} iface={removingAp} onClose={() => setRemovingAp(null)} onSent={onSent} />
      )}
      {removingUplink && (
        <RemoveUplinkDialog backend={backend} status={status} iface={removingUplink}
                            onClose={() => setRemovingUplink(null)} onSent={onSent} />
      )}
      {moving && (
        <UplinkDialog
          backend={backend}
          status={status}
          radio={moving}
          ssid={otherUplink(moving)?.ssid ?? null}
          onClose={() => setMoving(null)}
          onSent={onSent}
          onChooseNetwork={() => {
            setMoving(null);
            setWizard({ radio: moving.id, closeOnSend: true, current: null });
          }}
        />
      )}
      {wizard && (
        <JoinWizard
          backend={backend}
          radio={wizard.radio}
          closeOnSend={wizard.closeOnSend}
          current={wizard.current && { ...wizard.current, reach: reachOf(status, wizard.radio, reach) }}
          failure={wizard.radio === null ? failure : null}
          onClose={() => setWizard(null)}
          onSent={onSent}
        />
      )}
    </div>
  );
}

function reachOf(status: RadiosStatus, radio: string | null, reach?: (iface: string) => UplinkReach | undefined) {
  const station = status.uplinks.find((u) => u.radio === (radio ?? status.uplink));
  return station && reach ? reach(station.iface) ?? null : null;
}

function radioState(radio: Radio): { label: string; tone: ChipTone } {
  if (!radio.present) return { label: 'Not Detected', tone: 'bad' };
  if (!radio.enabled) return { label: 'Off', tone: 'neutral' };
  if (radio.up) return { label: 'Up', tone: 'ok' };
  if (radio.interfaces.some((i) => i.enabled)) return { label: 'Down', tone: 'bad' };
  return { label: 'Idle', tone: 'neutral' };
}

function RadioCard({
  status, radio, editable, reach, failure, ClientName, signIn,
  onSettings, onHost, onUplink, onAddAp, onEditAp, onRemoveAp, onChangeNetwork, onDisconnect,
}: {
  status: RadiosStatus;
  radio: Radio;
  editable: boolean;
  reach?: (iface: string) => UplinkReach | undefined;
  failure?: WifiFailureInfo | null;
  ClientName?: ComponentType<{ mac: string }>;
  signIn?: () => void;
  onSettings: () => void;
  onHost: () => void;
  onUplink: () => void;
  onAddAp: () => void;
  onEditAp: (iface: RadioInterface) => void;
  onRemoveAp: (iface: RadioInterface) => void;
  onChangeNetwork: (iface: RadioInterface) => void;
  onDisconnect: (iface: RadioInterface) => void;
}) {
  const name = radioName(status.radios, radio.id);
  const role = radioRole(radio);
  const state = radioState(radio);
  const power = radio.txpower.current ?? radio.txpower.configured;
  const hosting = radio.interfaces.some((i) => i.role === 'ap');
  // Hosting needs a LAN to put the network on; a radio that hosts networks
  // gives them up before it joins one, so the change is never a surprise.
  const canHost = radio.present && status.networks.length > 0
    && (!radio.capabilities.known || radio.capabilities.modes.includes('AP'));
  const canUplink = radio.present && !hosting && radio.capabilities.modes.includes('managed') && radio.capabilities.room.uplink;
  const canAdd = role === 'ap' && radio.present && radio.capabilities.room.ap && status.networks.length > 0;

  return (
    <section className={styles.card}>
      <header className={styles.head}>
        <h3 className={styles.title}>
          <RadioTower size={15} strokeWidth={1.9} aria-hidden />
          {name}
          <span className={styles.band}>{BAND_NAMES[radio.band]}</span>
        </h3>
        <span className={styles.specs}>
          <span title="Channel">Ch {channelText(radio)}{radio.channel.configured === 'auto' && !radio.sharedChannel ? ' (Auto)' : ''}</span>
          <span title="Width">{radio.width.configured} MHz</span>
          <span title="Transmit Power">{power != null ? `${power} dBm` : 'Max Power'}</span>
        </span>
        <span className={styles.headEnd}>
          <Chip tone={state.tone}>{state.label}</Chip>
          {editable && radio.present && <IconHint icon={SlidersHorizontal} label={`${name} Settings`} size={15} onClick={onSettings} />}
        </span>
      </header>

      {radio.present && (
        <div className={styles.roleBar}>
          <Segmented
            aria-label={`${name} Role`}
            value={role === 'unused' ? '' : role}
            disabled={!editable}
            onChange={(next) => (next === 'ap' ? onHost() : onUplink())}
            options={[
              { value: 'ap', label: 'Access Point', disabled: !canHost && role !== 'ap',
                title: !status.networks.length ? 'No LAN to Host On' : undefined },
              { value: 'uplink', label: 'Uplink', disabled: !canUplink && role !== 'uplink',
                title: hosting ? 'Remove Its Networks First' : undefined },
            ]}
          />
          {editable && canAdd && <IconHint icon={Plus} label="Add Network" size={15} onClick={onAddAp} />}
        </div>
      )}

      {radio.interfaces.length > 0 ? (
        <ul className={styles.ifaces}>
          {radio.interfaces.map((iface) => (
            <InterfaceRow
              key={iface.id}
              iface={iface}
              radio={radio}
              editable={editable}
              joining={joiningIface(status, iface)}
              reach={stationReach(status, iface, reach)}
              failure={iface.owner === 'uplink' && !iface.up ? failure : null}
              ClientName={ClientName}
              signIn={iface.owner === 'uplink' ? signIn : undefined}
              onEdit={onEditAp}
              onRemove={onRemoveAp}
              onChangeNetwork={onChangeNetwork}
              onDisconnect={onDisconnect}
            />
          ))}
        </ul>
      ) : (
        <div className={styles.unused}>{radio.present ? 'Unused' : '—'}</div>
      )}
    </section>
  );
}

function stationReach(status: RadiosStatus, iface: RadioInterface, reach?: (iface: string) => UplinkReach | undefined) {
  if (iface.role !== 'uplink' || !reach) return undefined;
  const station = status.uplinks.find((u) => iface.networks.some((n) => n.id === u.iface));
  return station ? reach(station.iface) : undefined;
}

const ROLE_NAMES: Record<RadioInterface['role'], string> = {
  uplink: 'Uplink', ap: 'Access Point', client: 'Client', mesh: 'Mesh', monitor: 'Monitor', adhoc: 'Ad Hoc', other: 'Other',
};

function InterfaceRow({
  iface, radio, editable, joining, reach, failure, ClientName, signIn, onEdit, onRemove, onChangeNetwork, onDisconnect,
}: {
  iface: RadioInterface;
  radio: Radio;
  editable: boolean;
  joining: boolean;
  reach?: UplinkReach;
  failure?: WifiFailureInfo | null;
  ClientName?: ComponentType<{ mac: string }>;
  signIn?: () => void;
  onEdit: (iface: RadioInterface) => void;
  onRemove: (iface: RadioInterface) => void;
  onChangeNetwork: (iface: RadioInterface) => void;
  onDisconnect: (iface: RadioInterface) => void;
}) {
  const [open, setOpen] = useState(false);
  const station = iface.role === 'uplink' || iface.role === 'client';
  const Icon = station ? ArrowUpFromLine : iface.role === 'mesh' ? Waypoints : RadioTower;
  const clients = iface.clients ?? [];
  const bars = signalBars(iface.up ? iface.signal : null);
  const live = radio.enabled && iface.enabled && iface.up;
  const warning = iface.up && reach ? REACH_WARNING[reach] : undefined;
  const sub = [
    iface.owner === 'setup' ? 'Setup Network' : ROLE_NAMES[iface.role],
    station ? null : iface.networks.map((n) => n.label).join(', '),
    iface.role === 'ap' || station ? securityLabel(iface.security) : null,
    iface.hidden ? 'Hidden' : null,
    failure ? explain(failure, iface.ssid ?? '').title : null,
  ].filter(Boolean);
  const hosted = iface.owner === 'console';
  const uplink = iface.role === 'uplink' && (iface.owner === 'uplink' || iface.owner === 'radios');

  return (
    <li className={styles.iface}>
      <div className={styles.ifaceRow}>
        <span className={`${styles.glyph} ${live ? styles.live : ''}`}>
          <Icon size={15} strokeWidth={2} aria-hidden />
        </span>
        <div className={styles.ifaceText}>
          <span className={styles.ifaceName}>{(iface.role === 'mesh' ? iface.meshId : iface.ssid) ?? 'Unnamed'}</span>
          <span className={styles.ifaceSub}>{sub.map((part, i) => <span key={i}>{part}</span>)}</span>
        </div>
        <div className={styles.ifaceState}>
          {!iface.enabled ? <Chip tone="neutral">Off</Chip>
            : joining ? <Chip tone="neutral">Joining</Chip>
            : !iface.up ? <Chip tone={radio.enabled ? 'bad' : 'neutral'}>Down</Chip>
            : warning ? <Chip tone={reach === 'unchecked' ? 'neutral' : 'warn'}>{warning}</Chip>
            : station ? (
              <span className={`${styles.reading} ${styles[bars.tone]}`}>
                <bars.icon size={15} strokeWidth={2} aria-hidden /> {iface.signal != null ? `${iface.signal} dBm` : bars.word}
              </span>
            ) : (
              <button type="button" className={styles.clientCount} onClick={() => setOpen(!open)}
                      aria-expanded={open} disabled={!clients.length}>
                {clients.length} {clients.length === 1 ? 'Client' : 'Clients'}
                {clients.length > 0 && <ChevronDown size={14} strokeWidth={2} className={open ? styles.flipped : undefined} />}
              </button>
            )}
        </div>
        <div className={styles.ifaceActions}>
          {reach === 'portal' && iface.up && signIn && <IconHint icon={LogIn} label="Sign In" size={15} onClick={signIn} />}
          {editable && hosted && (
            <>
              <IconHint icon={Pencil} label={`Edit ${iface.ssid ?? ''}`} size={15} onClick={() => onEdit(iface)} />
              <IconHint icon={Trash2} label={`Remove ${iface.ssid ?? ''}`} size={15} onClick={() => onRemove(iface)} />
            </>
          )}
          {editable && uplink && (
            <>
              <IconHint icon={Pencil} label="Change Network" size={15} onClick={() => onChangeNetwork(iface)} />
              <IconHint icon={Unplug} label="Disconnect" size={15} onClick={() => onDisconnect(iface)} />
            </>
          )}
        </div>
      </div>
      {open && clients.length > 0 && (
        <ul className={styles.clients}>
          {clients.map((c) => <ClientRow key={c.mac} client={c} ClientName={ClientName} />)}
        </ul>
      )}
    </li>
  );
}

function ClientRow({ client, ClientName }: { client: RadioClient; ClientName?: ComponentType<{ mac: string }> }) {
  const bars = signalBars(client.signal);
  return (
    <li className={styles.client}>
      <span className={styles.mono}>{client.mac}</span>
      <span className={styles.vendor}>{ClientName && <ClientName mac={client.mac} />}</span>
      <span className={`${styles.reading} ${styles[bars.tone]}`}>
        <bars.icon size={14} strokeWidth={2} aria-hidden /> {client.signal != null ? `${client.signal} dBm` : ''}
      </span>
      <span className={styles.rate}>{client.rx != null ? `${Math.round(client.rx / 1000)} Mb/s` : ''}</span>
    </li>
  );
}

/** The handover while it runs, and for fifteen minutes after it failed. */
function HandoverNotice({ status }: { status: RadiosStatus }) {
  const h = status.handover;
  if (!h) return null;
  const to = radioName(status.radios, h.radio);
  const from = radioName(status.radios, h.fromRadio);
  if (h.state === 'joining') {
    return <Notice>{`${to} joining ${h.ssid}; ${from} carries traffic until then.`}</Notice>;
  }
  if (h.state === 'failed' && h.endedAt && Date.now() / 1000 - h.endedAt < 900) {
    const why = h.failure ? `${explain(h.failure, h.ssid).title}.` : (h.reason ?? 'No internet.');
    return <Notice tone="warning">{`${to} did not take over from ${from}: ${why}`}</Notice>;
  }
  return null;
}
