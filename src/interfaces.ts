/**
 * What a gateway's network interfaces are called, the same in every console:
 * a jack by what is printed beside it on the case, Wi-Fi by its band, the
 * modem by what it is. One function, so the gateway's own console and the
 * cloud's never name the same interface two ways.
 */

/** A radio band as a gateway reports it ('2g', '5g', '6g', or already "2.4 GHz"). */
export type Band = '2g' | '5g' | '6g' | string;

const BANDS: Record<string, string> = { '2g': '2.4 GHz', '5g': '5 GHz', '6g': '6 GHz', '60g': '60 GHz' };

/** "2.4 GHz" from '2g'; a band already in words is kept; null without one. */
export function bandName(band: Band | null | undefined): string | null {
  if (!band) return null;
  return BANDS[band] ?? band;
}

/**
 * A jack or a VLAN on one as it is printed on the case: lan1 is "LAN 1",
 * wan "WAN", wan.20 "WAN VLAN 20", a single board's eth0 "Ethernet" and eth1
 * "Ethernet 2". Anything else is its own name.
 */
export function portName(device: string | null | undefined): string {
  if (!device) return 'Ethernet';
  const [port, vid] = device.split('.');
  let name = port;
  const named = /^(wan|lan)(\d*)$/.exec(port);
  const eth = /^eth(\d+)$/.exec(port);
  if (named) name = named[1].toUpperCase() + (named[2] ? ` ${named[2]}` : '');
  else if (eth) name = Number(eth[1]) === 0 ? 'Ethernet' : `Ethernet ${Number(eth[1]) + 1}`;
  return vid ? `${name} VLAN ${vid}` : name;
}

export type InterfaceKind = 'ethernet' | 'wifi' | 'cellular' | 'usb-cellular';

export interface Nameable {
  /** Unique within the gateway: the netifd interface, a port, an access point's id. */
  id: string;
  kind: InterfaceKind;
  /** Ethernet: the port or VLAN device (lan1, wan.20); the id when absent. */
  device?: string | null;
  /** Wi-Fi: its radio's band. */
  band?: Band | null;
}

const BASE: Record<Exclude<InterfaceKind, 'ethernet' | 'wifi'>, string> = {
  cellular: 'Cellular',
  'usb-cellular': 'USB Cellular',
};

/**
 * Every interface's name, by id, from the whole list, because a name depends
 * on its neighbours: Wi-Fi is named by its band ("Wi-Fi 2.4 GHz"), and a
 * second interface on the same band (an access point beside a station, two
 * access points) makes them "Wi-Fi 5 GHz 1" and "Wi-Fi 5 GHz 2", in the order
 * given. Wi-Fi with no band known is "Wi-Fi", numbered the same way. Two
 * modems are "Cellular 1" and "Cellular 2". A jack is its printed name.
 */
export function interfaceNames(list: readonly Nameable[]): Map<string, string> {
  const base = (i: Nameable) => i.kind === 'ethernet' ? portName(i.device ?? i.id)
    : i.kind === 'wifi' ? ['Wi-Fi', bandName(i.band)].filter(Boolean).join(' ')
      : BASE[i.kind];
  const count = new Map<string, number>();
  for (const i of list) count.set(base(i), (count.get(base(i)) ?? 0) + 1);
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  for (const i of list) {
    const name = base(i);
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    out.set(i.id, i.kind !== 'ethernet' && (count.get(name) ?? 0) > 1 ? `${name} ${n}` : name);
  }
  return out;
}

/** A link's negotiated rate as it is sold: 1000 is "1 Gb/s", 100 "100 Mb/s", 866.7 "867 Mb/s". */
export function linkRate(mbps: number | null | undefined): string | null {
  if (mbps == null || !Number.isFinite(mbps) || mbps <= 0) return null;
  if (mbps >= 1000) return `${Number((mbps / 1000).toFixed(mbps % 1000 ? 1 : 0))} Gb/s`;
  return `${Math.round(mbps)} Mb/s`;
}
