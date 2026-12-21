import { Wifi, WifiHigh, WifiLow, WifiZero } from 'lucide-react';

/**
 * A gateway's Wi-Fi radios as PulzrOS answers GET /api/radios (its
 * lib/radios.uc), and the rules the pages apply before asking: which channels
 * a width can use, what a band is called, why a join failed. The gateway
 * checks all of it again; this is so a choice that cannot work is not offered.
 * The cloud reads the same answer through the gateway's settings, so both
 * consoles draw it with the same parts.
 */

export type Band = '2g' | '5g' | '6g' | '60g';
export type ApSecurity = 'psk2' | 'sae-mixed' | 'sae' | 'none';

export interface RadioClient {
  mac: string;
  signal: number | null;
  inactive: number | null;
  rx: number | null;
  tx: number | null;
}

export interface RadioInterface {
  id: string;
  /** uplink: a Wi-Fi uplink's station; ap: an access point; client: a
      station somebody made by hand. */
  role: 'uplink' | 'ap' | 'client' | 'mesh' | 'monitor' | 'adhoc' | 'other';
  /** Who may change it: the first uplink's join flow, the setup network, an
      access point made from a console, a second uplink, or nobody. */
  owner: 'uplink' | 'setup' | 'console' | 'radios' | 'other';
  mode: string;
  ssid: string | null;
  meshId: string | null;
  security: string;
  networks: { id: string; label: string }[];
  hidden: boolean;
  isolate: boolean;
  enabled: boolean;
  ifname: string | null;
  up: boolean;
  clients: RadioClient[] | null;
  signal: number | null;
  bssid: string | null;
  channel: number | null;
}

export interface RadioChannel {
  channel: number;
  mhz: number;
  maxDbm: number | null;
  dfs: boolean;
}

export interface Radio {
  id: string;
  phy: string | null;
  present: boolean;
  band: Band;
  hardware: string | null;
  standards: string[] | null;
  enabled: boolean;
  up: boolean;
  channel: { configured: 'auto' | number; current: number | null; mhz: number | null };
  width: { configured: number; htmode: string | null };
  txpower: { configured: number | null; current: number | null; max: number | null };
  country: string | null;
  sharedChannel: boolean;
  capabilities: {
    known: boolean;
    modes: string[];
    channels: RadioChannel[];
    widths: number[];
    family: string;
    room: { ap: boolean; uplink: boolean; known: boolean };
  };
  interfaces: RadioInterface[];
}

/** A second radio's station proven before it takes the traffic. */
export interface Handover {
  iface: string;
  radio: string;
  ssid: string;
  from: string;
  fromRadio: string;
  state: 'joining' | 'done' | 'failed';
  startedAt: number;
  endedAt?: number;
  reason?: string;
  failure?: WifiFailureInfo;
}

export interface RadiosStatus {
  radios: Radio[];
  country: string | null;
  sae: boolean;
  networks: { id: string; label: string; address: string | null }[];
  route: { via: 'wifi' | 'ethernet' | 'cellular' | 'usb-cellular' | 'other' | null; iface: string | null };
  hostname: string | null;
  /** The radio the first uplink is on, when one is configured. */
  uplink: string | null;
  /** Every Wi-Fi uplink, the first one's first. */
  uplinks: { id: string; iface: string; radio: string; ssid: string; up: boolean; address: string | null }[];
  handover: Handover | null;
}

/** A network a radio hears. */
export interface ScannedNetwork {
  ssid: string;
  signal: number;
  quality: number;
  /** eap is WPA-Enterprise: a username and password. */
  encryption: 'psk' | 'open' | 'eap';
  /** Saved on the gateway, so it joins by name. */
  known?: boolean;
  /** Saved because the organization's list gives it. */
  org?: boolean;
}

export interface ScanAnswer {
  capable: boolean;
  networks: ScannedNetwork[];
  error?: string;
}

/** The 802.1X server's certificate chain, read before a password is sent. */
export interface ProbeResult {
  state: 'none' | 'probing' | 'done' | 'failed';
  ssid?: string;
  error?: string;
  chain: { depth: number; subject: string; hash: string }[];
}

/** Whether an uplink reaches the internet: `portal` wants a sign-in first. */
export type UplinkReach = 'open' | 'portal' | 'offline' | 'unchecked';

/** Why the first uplink is not up, as the gateway read it from wpa_supplicant. */
export interface WifiFailureInfo {
  code: string;
  /** The server's own words, or the method it wanted. */
  detail?: string | null;
  /** When it failed; one failure is announced once. */
  at: string;
}

export function joiningIface(status: RadiosStatus, iface: RadioInterface): boolean {
  const h = status.handover;
  return h?.state === 'joining' && iface.networks.some((n) => n.id === h.iface);
}

export const BAND_NAMES: Record<Band, string> = { '2g': '2.4 GHz', '5g': '5 GHz', '6g': '6 GHz', '60g': '60 GHz' };

/** What an interface on a radio does, as a label. */
export const ROLE_NAMES: Record<RadioInterface['role'], string> = {
  uplink: 'Uplink', ap: 'Access Point', client: 'Client', mesh: 'Mesh', monitor: 'Monitor', adhoc: 'Ad Hoc', other: 'Other',
};

export const SECURITY_LABELS: Record<ApSecurity, string> = {
  psk2: 'WPA2',
  'sae-mixed': 'WPA2/WPA3',
  sae: 'WPA3',
  none: 'Open',
};

export const SECURITY_NAMES: Record<ScannedNetwork['encryption'], string> = {
  psk: 'Password',
  eap: '802.1X',
  open: 'Open',
};

export function securityLabel(value: string): string {
  if (value in SECURITY_LABELS) return SECURITY_LABELS[value as ApSecurity];
  if (value.startsWith('psk')) return 'WPA2';
  if (value.startsWith('sae')) return 'WPA3';
  if (value.startsWith('wpa')) return '802.1X';
  return value === 'none' ? 'Open' : value;
}

/** "Radio 1", in the order the gateway has them. The section name is for logs. */
export function radioName(radios: Radio[], id: string) {
  const i = radios.findIndex((r) => r.id === id);
  return i < 0 ? id : `Radio ${i + 1}`;
}

/** The channel a radio is on, or will be on: live when it is up. */
export function channelText(radio: Radio): string {
  if (radio.channel.current != null) return `${radio.channel.current}`;
  return radio.channel.configured === 'auto' ? 'Auto' : `${radio.channel.configured}`;
}

/**
 * Whether a channel can carry a width on this radio, as the gateway decides
 * it: every 20 MHz channel a wider one covers is open. 5 GHz blocks start at
 * 36 below 149 and at 149 above it; 6 GHz numbers from 1; 2.4 GHz at 40 takes
 * the channel four above or below.
 */
export function channelFits(radio: Radio, channel: number, width: number): boolean {
  const open = new Set(radio.capabilities.channels.map((c) => c.channel));
  if (!open.has(channel)) return false;
  if (width <= 20) return true;
  if (radio.band === '2g') return width === 40 && (open.has(channel + 4) || open.has(channel - 4));
  const base = radio.band === '6g' ? 1 : channel >= 149 ? 149 : 36;
  const n = width / 20;
  if ((channel - base) % 4) return false;
  const start = base + Math.floor((channel - base) / 4 / n) * n * 4;
  for (let i = 0; i < n; i++) if (!open.has(start + i * 4)) return false;
  return true;
}

/** What a radio is doing: hosting networks, joined to one, or neither. */
export type RadioRole = 'ap' | 'uplink' | 'unused';

export function radioRole(radio: Radio): RadioRole {
  if (radio.interfaces.some((i) => i.role === 'uplink')) return 'uplink';
  if (radio.interfaces.some((i) => i.role === 'ap')) return 'ap';
  return 'unused';
}

/** A signal in dBm as bars, the way a phone shows it, and in a word. */
export function signalBars(dbm: number | null | undefined) {
  if (dbm == null) return { icon: WifiZero, word: 'No Signal', tone: 'weak' as const };
  if (dbm >= -60) return { icon: Wifi, word: 'Excellent', tone: 'good' as const };
  if (dbm >= -70) return { icon: WifiHigh, word: 'Good', tone: 'good' as const };
  if (dbm >= -80) return { icon: WifiLow, word: 'Fair', tone: 'fair' as const };
  return { icon: WifiZero, word: 'Weak', tone: 'weak' as const };
}

export const REACH_WARNING: Partial<Record<UplinkReach, string>> = {
  portal: 'Sign-in Required',
  offline: 'No Internet',
  unchecked: 'Checking',
};

export function commonName(subject: string) {
  return subject.match(/CN=([^/,]+)/)?.[1] ?? subject;
}

export function fingerprint(hash: string) {
  return hash.toUpperCase().match(/../g)?.join(':') ?? hash;
}

interface Explanation {
  title: string;
  meaning: string;
  fix: string;
}

// What each failure means for somebody standing at the gateway. The codes
// come from PulzrOS lib/wififail.uc; one not known here is `unknown`.
const EXPLAIN: Record<string, (ssid: string, detail?: string | null) => Explanation> = {
  password_expired: () => ({
    title: 'Password Expired',
    meaning: 'The network knows the account, and its password has expired.',
    fix: "Change it where the account's owner changes passwords, then join again with the new one.",
  }),
  bad_credentials: () => ({
    title: 'Username or Password Rejected',
    meaning: "The network's server did not accept this username and password.",
    fix: 'Check both, including the @domain on the username.',
  }),
  account_disabled: () => ({
    title: 'Account Disabled',
    meaning: 'The network knows the account and has disabled it.',
    fix: "The account's owner has to get it re-enabled, or use another account.",
  }),
  restricted_hours: () => ({
    title: 'Not Allowed at This Hour',
    meaning: 'The account may only sign in at certain times.',
    fix: 'Use an account without time limits. The gateway needs to be online all day.',
  }),
  no_permission: (ssid) => ({
    title: `Account Not Allowed on ${ssid}`,
    meaning: 'The account exists and is not permitted to use this network.',
    fix: "Ask the network's IT for access, or use another account.",
  }),
  mschap_failed: () => ({
    title: 'Sign-in Refused',
    meaning: "The network's server refused the sign-in.",
    fix: 'Check the username and password.',
  }),
  cert_mismatch: () => ({
    title: 'Server Certificate Changed',
    meaning: "The network's server presented a different certificate from the one this gateway trusted. The password was not sent.",
    fix: "If the network's IT renewed it, check the certificate again and trust the new one. If not, this may not be the real network.",
  }),
  method_mismatch: (_, detail) => ({
    title: 'Wrong Sign-in Method',
    meaning: `The network's server wants ${detail ?? 'a different method'}.`,
    fix: `Set Method to ${detail ?? 'the one the network uses'} and join again.`,
  }),
  wrong_passphrase: () => ({
    title: 'Wrong Passphrase',
    meaning: 'The access point rejected the passphrase.',
    fix: 'Check it and join again. Passphrases are case-sensitive.',
  }),
  assoc_rejected: () => ({
    title: 'Access Point Refused the Gateway',
    meaning: 'The access point would not let the gateway connect.',
    fix: "It may be full, or only allowing listed devices. Give the network's IT the gateway's MAC address.",
  }),
  eap_rejected: () => ({
    title: 'Network Refused the Sign-in',
    meaning: "The network's server ended the sign-in without giving a reason.",
    fix: 'Check the username, the method and the anonymous identity.',
  }),
  auth_timeout: () => ({
    title: "No Answer From the Network's Server",
    meaning: 'The access point never finished signing the gateway in.',
    fix: 'Check the signal. If it is weak, move the gateway or its antenna. Otherwise try again.',
  }),
  not_found: (ssid) => ({
    title: 'Network Not Found',
    meaning: `Nothing named ${ssid} is on the air where the gateway is.`,
    fix: 'Check the name and that the gateway is in range. Some boards only see 2.4 GHz networks.',
  }),
  unknown: () => ({
    title: 'Could Not Connect',
    meaning: 'The connection failed for a reason the gateway could not name.',
    fix: "Check the settings and join again. The full story is in the gateway's log.",
  }),
};

/** Codes whose detail is the server's own message, worth showing as said. */
export const SERVER_SAID = new Set(['password_expired', 'bad_credentials', 'mschap_failed', 'account_disabled',
  'restricted_hours', 'no_permission']);

export function explain(failure: WifiFailureInfo, ssid: string) {
  return (EXPLAIN[failure.code] ?? EXPLAIN.unknown)(ssid, failure.detail);
}

/** Every region Intl has a name for, by its ISO code, and the world domain. */
export function countries(): { value: string; label: string }[] {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const out: { value: string; label: string }[] = [];
  const A = 'A'.charCodeAt(0);
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      let name: string | undefined;
      try { name = names.of(code); } catch { name = undefined; }
      if (name && name !== code) out.push({ value: code, label: `${name} (${code})` });
    }
  }
  out.sort((a, b) => a.label.localeCompare(b.label));
  return [{ value: '00', label: 'World (00)' }, ...out];
}
