import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, CircleCheck, CircleX, Plus, RefreshCw, ShieldCheck, Timer } from 'lucide-react';
import { Dialog } from '../Dialog';
import { Button, CheckboxField, Notice, SelectField, Spinner, TextField } from '../Controls';
import { useCall, type WifiBackend } from './backend';
import {
  REACH_WARNING, SECURITY_NAMES, commonName, explain, fingerprint, signalBars,
  type ProbeResult, type ScanAnswer, type ScannedNetwork, type UplinkReach, type WifiFailureInfo,
} from './model';
import styles from './Wifi.module.css';

/**
 * Joining a Wi-Fi network as an uplink, one question at a time: which
 * network, what it asks for, whether to trust its server (802.1X only), and
 * whether it worked. Each step shows only what it needs, and the last stays
 * until the gateway has connected or said why not. Where the change is only
 * queued (the cloud sends it with the rest of its changes), the wizard closes
 * once it is.
 */

type Step = 'network' | 'credentials' | 'certificate' | 'joining';
type Security = ScannedNetwork['encryption'];
type Method = 'peap' | 'ttls-pap' | 'ttls-mschapv2';

/** How the radio's station is doing now, for the outcome step. */
export interface JoinOutcome {
  ssid: string;
  up: boolean;
  address?: string | null;
  reach?: UplinkReach | null;
}

// How long the last step waits before saying it has not connected. An 802.1X
// join that is going to work has done so well inside this.
const JOIN_WAIT = 60_000;

export function JoinWizard({
  backend,
  radio,
  rejoin,
  current,
  failure,
  closeOnSend,
  onClose,
  onSent,
}: {
  backend: WifiBackend;
  /** The radio to join on (POST /radios/uplink), or null for the first uplink. */
  radio: string | null;
  /** A saved network just rejoined: open on its outcome. */
  rejoin?: string;
  /** The station on this radio now. */
  current: JoinOutcome | null;
  /** The first uplink's latest failure, which the outcome step watches for. */
  failure?: WifiFailureInfo | null;
  /** Another radio's uplink carries the traffic while this one joins, and
      the page's handover notice follows it: no outcome step. */
  closeOnSend?: boolean;
  onClose: () => void;
  /** A change was made: the host reads again. */
  onSent?: () => void;
}) {
  const [step, setStep] = useState<Step>(rejoin ? 'joining' : 'network');
  const [ssid, setSsid] = useState(rejoin ?? '');
  const [typed, setTyped] = useState(false);
  const [typedSecurity, setTypedSecurity] = useState<Security>('psk');
  const [passphrase, setPassphrase] = useState('');
  const [allowOpen, setAllowOpen] = useState(false);
  const [method, setMethod] = useState<Method>('peap');
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [anonymousIdentity, setAnonymousIdentity] = useState('');
  const [showAnonymous, setShowAnonymous] = useState(false);
  const [saveToOrg, setSaveToOrg] = useState(true);
  const [failureBefore, setFailureBefore] = useState<string | null>(rejoin ? (failure?.at ?? null) : null);
  const [joinedAt, setJoinedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [probe, setProbe] = useState<ProbeResult | null>(null);

  // A scan takes the radio away from what it is doing: once on opening and on
  // Scan, never on a timer.
  const scan = useCall((target: string | null) => backend.scan(target));
  const [shown, setShown] = useState<ScanAnswer | undefined>(undefined);
  const rescan = () => scan.run(radio).then(setShown, () => undefined);
  useEffect(() => {
    if (!rejoin) void rescan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scanned = typed ? undefined : shown?.networks.find((n) => n.ssid === ssid);
  const security: Security = scanned?.encryption ?? typedSecurity;
  const isEap = security === 'eap';
  const eapMethod = method === 'peap' ? 'peap' : 'ttls';
  const phase2 = method === 'ttls-pap' ? 'PAP' : 'MSCHAPV2';
  const route = radio ? '/radios/uplink' : '/access/wifi';
  const target = radio ? { radio } : {};

  // The certificate check runs on the gateway in the background (the radio
  // comes up and RADIUS answers), so it is started, then read until done.
  const startProbe = useCall(() => backend.probe.start({
    ssid: ssid.trim(), method: eapMethod, identity: identity.trim(),
    anonymousIdentity: anonymousIdentity.trim() || undefined,
  }));
  useEffect(() => {
    if (step !== 'certificate' || startProbe.pending || startProbe.error || !startProbe.data) return;
    let stop = false;
    const tick = async () => {
      try {
        const answer = await backend.probe.read();
        if (stop) return;
        setProbe(answer);
        if (answer.state === 'probing' || answer.ssid !== ssid.trim()) timer = window.setTimeout(tick, 2000);
      } catch {
        // The setup network's caller loses the radio while it probes: keep asking.
        if (!stop) timer = window.setTimeout(tick, 2500);
      }
    };
    let timer = window.setTimeout(tick, 1000);
    return () => { stop = true; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, startProbe.pending, startProbe.data]);

  const result = probe?.ssid === ssid.trim() ? probe : null;
  const checking = startProbe.pending || (step === 'certificate' && (!result || result.state === 'probing'));
  const leaf = result?.state === 'done' ? result.chain.find((c) => c.depth === 0) : undefined;
  const issuer = result?.state === 'done' ? result.chain.find((c) => c.depth === 1) : undefined;
  const root = result?.state === 'done' && result.chain.length > 2
    ? result.chain.reduce((top, c) => (c.depth > top.depth ? c : top)) : undefined;

  const sent = (live: boolean) => {
    onSent?.();
    if (!live || closeOnSend) {
      onClose();
      return;
    }
    setJoinedAt(Date.now());
    setStep('joining');
  };

  const join = useCall(async () => {
    setFailureBefore(failure?.at ?? null);
    const body = {
      ...target,
      ssid: ssid.trim(),
      saveToOrg,
      ...(isEap
        ? {
            eap: {
              method: eapMethod, phase2, identity: identity.trim(),
              anonymousIdentity: anonymousIdentity.trim() || undefined,
              password, certHash: leaf!.hash, certSubject: leaf!.subject,
            },
          }
        : { key: passphrase || undefined, allowOpen }),
    };
    const answer = await backend.send(route, body);
    setPassphrase('');
    setPassword('');
    sent(answer.live);
  });

  // A network the gateway already knows (saved, or the organization's) joins
  // by name with what is saved: nothing asked, nothing to save.
  const rejoinKnown = useCall(async (known: string) => {
    setFailureBefore(failure?.at ?? null);
    const answer = await backend.send(route, { ...target, ssid: known, saved: true });
    sent(answer.live);
  });

  useEffect(() => {
    if (step !== 'joining') return;
    const timer = window.setInterval(() => setNow(Date.now()), 2000);
    return () => window.clearInterval(timer);
  }, [step]);

  const name = ssid.trim();
  const fresh = step === 'joining' && failure && failure.at !== failureBefore ? failure : null;
  const connected = !!current && current.up && current.ssid === name;
  const overdue = now - joinedAt > JOIN_WAIT;

  const choose = (network: ScannedNetwork) => {
    setSsid(network.ssid);
    setTyped(false);
    setAllowOpen(false);
    setProbe(null);
    if (network.known) void rejoinKnown.run(network.ssid).catch(() => undefined);
    else setStep('credentials');
  };

  const credentialsReady = !!name && (isEap ? !!identity.trim() && !!password : security === 'psk' ? !!passphrase : allowOpen);

  const title = step === 'network' ? 'Join a Network'
    : step === 'certificate' ? `Trust ${name}?`
    : step === 'joining' ? name
    : name ? `Join ${name}` : 'Join a Network';

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step === 'network') {
    const here = current?.up ? current.ssid : null;
    const networks = (shown?.networks ?? []).slice()
      .sort((a, b) => Number(b.ssid === here) - Number(a.ssid === here) || b.signal - a.signal);
    body = shown && !shown.capable ? (
      <Notice>This radio cannot scan.</Notice>
    ) : (
      <>
        {shown?.error && <Notice>{shown.error}</Notice>}
        {scan.error && <Notice tone="error">{scan.error.message}</Notice>}
        {rejoinKnown.error && <Notice tone="error">{rejoinKnown.error.message}</Notice>}
        {scan.pending && !shown && <Spinner label="Scanning" />}
        <ul className={`${styles.list} ${scan.pending && shown ? styles.stale : ''}`}>
          {networks.map((network) => {
            const bars = signalBars(network.signal);
            const Bars = bars.icon;
            return (
              <li key={network.ssid}>
                <button type="button" className={styles.network} disabled={rejoinKnown.pending} onClick={() => choose(network)}>
                  <Bars size={16} strokeWidth={2} className={`${styles.bars} ${styles[bars.tone]}`} />
                  <span className={styles.ssid}>{network.ssid}</span>
                  {network.ssid === here && <span className={styles.known}>Connected</span>}
                  {network.ssid !== here && network.known && (
                    <span className={styles.known}>{network.org ? 'Organization' : 'Saved'}</span>
                  )}
                  <span className={`${styles.tag} ${network.encryption === 'open' ? styles.open : ''}`}>
                    {SECURITY_NAMES[network.encryption]}
                  </span>
                  <ChevronRight size={14} strokeWidth={2} className={styles.chevron} />
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" className={styles.network} onClick={() => {
              setSsid('');
              setTyped(true);
              setProbe(null);
              setStep('credentials');
            }}>
              <Plus size={16} strokeWidth={2} className={styles.chevron} />
              <span className={styles.ssid}>Other Network</span>
              <ChevronRight size={14} strokeWidth={2} className={styles.chevron} />
            </button>
          </li>
        </ul>
      </>
    );
    footer = <Button onClick={onClose}>Cancel</Button>;
  }

  if (step === 'credentials') {
    const bars = signalBars(scanned?.signal);
    const Bars = bars.icon;
    body = (
      <div className={styles.form}>
        {!typed && name && (
          <div className={styles.target}>
            <Bars size={16} strokeWidth={2} className={`${styles.bars} ${styles[bars.tone]}`} />
            <span className={styles.ssid}>{name}</span>
            <span className={styles.tag}>{SECURITY_NAMES[security]}</span>
          </div>
        )}
        {typed && (
          <>
            <TextField label="Network Name" autoFocus value={ssid} maxLength={32} onChange={(e) => setSsid(e.target.value)} />
            <SelectField<Security>
              label="Security"
              value={typedSecurity}
              onChange={setTypedSecurity}
              options={[
                { value: 'psk', label: 'Password' },
                { value: 'eap', label: 'Username and Password' },
                { value: 'open', label: 'None' },
              ]}
            />
          </>
        )}
        {security === 'psk' && (
          <TextField label="Passphrase" type="password" autoComplete="off" autoFocus={!typed} value={passphrase}
                     onChange={(e) => setPassphrase(e.target.value)} />
        )}
        {security === 'open' && (
          <>
            <Notice tone="warning"><strong>{name || 'This'}</strong> is an open network.</Notice>
            <CheckboxField label="Use This Open Network" checked={allowOpen} onChange={(e) => setAllowOpen(e.target.checked)} />
          </>
        )}
        {isEap && (
          <>
            <SelectField<Method>
              label="Method"
              value={method}
              onChange={setMethod}
              options={[
                { value: 'peap', label: 'PEAP (MSCHAPv2)' },
                { value: 'ttls-pap', label: 'TTLS (PAP)' },
                { value: 'ttls-mschapv2', label: 'TTLS (MSCHAPv2)' },
              ]}
            />
            <TextField label="Username" autoComplete="off" autoFocus={!typed} value={identity}
                       onChange={(e) => setIdentity(e.target.value)} />
            <TextField label="Password" type="password" autoComplete="off" value={password}
                       onChange={(e) => setPassword(e.target.value)} />
            {showAnonymous ? (
              <TextField label="Anonymous Identity" autoComplete="off" placeholder="anonymous@example.edu"
                         value={anonymousIdentity} onChange={(e) => setAnonymousIdentity(e.target.value)} />
            ) : (
              <button type="button" className={styles.more} onClick={() => setShowAnonymous(true)}>Anonymous Identity</button>
            )}
          </>
        )}
        <CheckboxField label="Save to Organization" checked={saveToOrg} onChange={(e) => setSaveToOrg(e.target.checked)} />
        {!isEap && join.error && <Notice tone="error">{join.error.message}</Notice>}
      </div>
    );
    footer = (
      <>
        <Button onClick={() => setStep('network')}>Back</Button>
        {isEap ? (
          <Button variant="primary" disabled={!credentialsReady} onClick={() => {
            setProbe(null);
            setStep('certificate');
            void startProbe.run().catch(() => undefined);
          }}>
            Next
          </Button>
        ) : (
          <Button variant="primary" disabled={!credentialsReady} loading={join.pending}
                  onClick={() => void join.run().catch(() => undefined)}>
            Join
          </Button>
        )}
      </>
    );
  }

  // The question a phone asks on first join, asked before the password goes
  // anywhere. Going back forgets the probe, so the next try checks again.
  if (step === 'certificate') {
    const failed = startProbe.error?.message ?? (result?.state === 'failed' ? result.error : null);
    body = failed ? (
      <Notice tone="error">{failed}</Notice>
    ) : checking || !leaf ? (
      <Spinner label="Checking Certificate" />
    ) : (
      <>
        <div className={styles.trust}>
          <div className={styles.trustHead}>
            <ShieldCheck size={16} strokeWidth={2} aria-hidden />
            {commonName(leaf.subject)}
          </div>
          <dl className={styles.facts}>
            {issuer && <><dt>Issued By</dt><dd>{commonName(issuer.subject)}</dd></>}
            {root && <><dt>Root</dt><dd>{commonName(root.subject)}</dd></>}
            <dt>SHA-256</dt><dd className={styles.mono}>{fingerprint(leaf.hash)}</dd>
          </dl>
        </div>
        {join.error && <Notice tone="error">{join.error.message}</Notice>}
      </>
    );
    footer = (
      <>
        <Button onClick={() => {
          setProbe(null);
          startProbe.reset();
          join.reset();
          setStep('credentials');
        }}>
          Back
        </Button>
        <Button variant="primary" disabled={!leaf || checking} loading={join.pending}
                onClick={() => void join.run().catch(() => undefined)}>
          Trust and Join
        </Button>
      </>
    );
  }

  if (step === 'joining') {
    if (connected) {
      const warning = current?.reach ? REACH_WARNING[current.reach] : undefined;
      body = (
        <div className={styles.outcome}>
          <CircleCheck size={40} strokeWidth={1.8} className={styles.ok} aria-hidden />
          <div className={styles.outcomeTitle}>Connected to {name}</div>
          {warning && <Notice tone="warning">{warning}</Notice>}
          {current?.address && <p className={styles.explain}>{current.address}</p>}
        </div>
      );
    } else if (fresh) {
      const why = explain(fresh, name);
      body = (
        <div className={styles.outcome}>
          <CircleX size={40} strokeWidth={1.8} className={styles.bad} aria-hidden />
          <div className={styles.outcomeTitle}>{why.title}</div>
          <p className={styles.explain}>{why.meaning}</p>
          <p className={styles.explain}>{why.fix}</p>
        </div>
      );
    } else if (overdue) {
      body = (
        <div className={styles.outcome}>
          <Timer size={40} strokeWidth={1.8} className={styles.wait} aria-hidden />
          <div className={styles.outcomeTitle}>{name} Has Not Connected</div>
        </div>
      );
    } else {
      body = <div className={styles.outcome}><Spinner label={`Connecting to ${name}`} /></div>;
    }
    footer = (
      <>
        {fresh && !connected && !rejoin && <Button onClick={() => setStep('credentials')}>Back</Button>}
        <Button variant={connected ? 'primary' : 'default'} onClick={onClose}>{connected ? 'Done' : 'Close'}</Button>
      </>
    );
  }

  return (
    <Dialog
      width="sm"
      onClose={onClose}
      title={title}
      actions={step === 'network' && shown?.capable !== false ? (
        <Button size="row" icon={RefreshCw} loading={scan.pending} onClick={() => void rescan()}>Scan</Button>
      ) : undefined}
      footer={footer}
    >
      <Steps at={step} eap={isEap} />
      {body}
    </Dialog>
  );
}

function Steps({ at, eap }: { at: Step; eap: boolean }) {
  const steps: Step[] = eap ? ['network', 'credentials', 'certificate', 'joining'] : ['network', 'credentials', 'joining'];
  const reached = steps.indexOf(at);
  return (
    <div className={styles.steps} aria-hidden>
      {steps.map((s, i) => <span key={s} className={`${styles.step} ${i <= reached ? styles.done : ''}`} />)}
    </div>
  );
}
