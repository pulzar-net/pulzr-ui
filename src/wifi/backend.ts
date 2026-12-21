import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApSecurity, ProbeResult, ScanAnswer } from './model';

/**
 * What the Wi-Fi parts ask of the console they are drawn in. The changes are
 * named by the gateway's own console routes, with the bodies it takes: the
 * gateway's console posts them to itself, the cloud turns each into a
 * settings change it sends over the tunnel. Neither part knows which it is in.
 */
export type WifiRoute =
  | '/access/wifi'
  | '/access/wifi/forget'
  | '/radios/radio'
  | '/radios/ap'
  | '/radios/ap/remove'
  | '/radios/uplink'
  | '/radios/uplink/remove';

export interface WifiBackend {
  /**
   * Make a change. `live` is true when it is being made now (the outcome is
   * worth waiting for in the wizard), false when it was only queued for the
   * host to send (the cloud's Apply bar), when the dialog just closes.
   */
  send(route: WifiRoute, body: Record<string, unknown>): Promise<{ live: boolean }>;
  /** The networks one radio hears; null is the first uplink's radio. */
  scan(radio: string | null): Promise<ScanAnswer>;
  /** The 802.1X server's certificate, started then read until done. */
  probe: {
    start(body: { ssid: string; method: 'peap' | 'ttls'; identity: string; anonymousIdentity?: string }): Promise<unknown>;
    read(): Promise<ProbeResult>;
  };
  /**
   * Keep a network the gateway hosts in the organization's Wi-Fi networks,
   * with its key: absent where there is no organization to keep it in.
   */
  saveHosted?(network: { ssid: string; security: ApSecurity; key?: string }): Promise<unknown>;
  /** The first uplink's sign-in page, where the gateway can proxy it. */
  signIn?(): void;
}

/** A call's state, for the parts that wait on one without a query library. */
export function useCall<A extends unknown[], T>(fn: (...args: A) => Promise<T>) {
  const [state, setState] = useState<{ pending: boolean; error: Error | null; data: T | undefined }>(
    { pending: false, error: null, data: undefined });
  const alive = useRef(true);
  // The latest closure: a call made from a handler sends what is typed now.
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => () => { alive.current = false; }, []);
  const run = useCallback(async (...args: A) => {
    setState((s) => ({ ...s, pending: true, error: null }));
    try {
      const data = await latest.current(...args);
      if (alive.current) setState({ pending: false, error: null, data });
      return data;
    } catch (e) {
      if (alive.current) setState((s) => ({ ...s, pending: false, error: e as Error }));
      throw e;
    }
  }, []);
  const reset = useCallback(() => setState({ pending: false, error: null, data: undefined }), []);
  return { ...state, run, reset };
}
