/**
 * Which of a gateway's network clients a list shows, the same in every
 * console: as a router does, the ones heard from lately. A client ages out
 * CLIENT_ACTIVE_SECONDS after it was last heard, whatever is configured for
 * it (a reservation, a forward, a ban): those stay on the pages that set
 * them, and the list's "All" shows it again. One a person ignored is hidden
 * until it is heard from after that.
 */

/** An hour: past a DHCP client's quiet spells and a device rebooting, short of last week's visitor. */
export const CLIENT_ACTIVE_SECONDS = 3600;

export interface ClientPresence {
  /** Answering on the LAN now. */
  online: boolean;
  /** When it was last heard, in seconds since the epoch. */
  lastSeen: number | null;
  /** When a person ignored it, in seconds since the epoch. */
  ignoredAt?: number | null;
}

/** Whether a client belongs on the list now; `now` in seconds since the epoch. */
export function clientActive(c: ClientPresence, now: number = Date.now() / 1000): boolean {
  if (c.ignoredAt != null && (c.lastSeen == null || c.lastSeen <= c.ignoredAt)) return false;
  if (c.online) return true;
  return c.lastSeen != null && now - c.lastSeen < CLIENT_ACTIVE_SECONDS;
}
