import { useCallback, useEffect, useRef, useState } from 'react';
import type { FromWorker, ToWorker, WireFrame, WireSource, WireTree } from './protocol';

export interface CaptureParams {
  /** A network interface on the gateway: a port (lan1), a bridge, `any`. */
  interface: string;
  /** tcpdump's filter (BPF), applied on the gateway. */
  filter?: string;
  seconds: number;
  packets: number;
}

export interface CaptureInterface {
  name: string;
  kind: string;
}

/**
 * How a console reaches its gateway's capture: PulzrOS's own API, or the
 * cloud's relay through the gateway's link. `start` answers with the
 * capture's id and its pcap stream, which ends when the gateway stops it.
 */
export interface CaptureTransport {
  interfaces(): Promise<CaptureInterface[]>;
  start(params: CaptureParams, signal: AbortSignal): Promise<{ id: string; body: ReadableStream<Uint8Array> }>;
  stop(id: string): Promise<void>;
}

/** A streamed capture from a fetch Response: its id header, its body. */
export async function captureResponse(response: Response) {
  if (!response.ok || !response.body) {
    const answer = await response.json().catch(() => null) as { error?: string; message?: string } | null;
    throw new Error(answer?.error ?? answer?.message ?? `The gateway answered ${response.status}.`);
  }
  return { id: response.headers.get('X-Pulzr-Capture') ?? '', body: response.body };
}

export type CaptureState = 'idle' | 'starting' | 'running' | 'done';

export interface CaptureProgress {
  packets: number;
  bytes: number;
}

/**
 * One capture at a time, in a worker of its own: started, streamed into the
 * worker, stopped. A new capture gets a new worker, so nothing of the last
 * one's bytes or Wireshark state is left in memory.
 */
export function useCaptureSession(transport: CaptureTransport) {
  const worker = useRef<Worker | null>(null);
  const abort = useRef<AbortController | null>(null);
  const id = useRef('');
  const waiting = useRef(new Map<number, (message: FromWorker) => void>());
  const next = useRef(0);

  const [state, setState] = useState<CaptureState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<CaptureProgress>({ packets: 0, bytes: 0 });
  const [columns, setColumns] = useState<string[] | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  /** Rows matching the display filter, and a counter that moves when they may have changed. */
  const [matched, setMatched] = useState(0);
  const [generation, setGeneration] = useState(0);

  const send = (message: ToWorker, transfer?: Transferable[]) => worker.current?.postMessage(message, transfer ?? []);
  const call = useCallback(<K extends FromWorker['kind']>(message: ToWorker & { id: number }) =>
    new Promise<Extract<FromWorker, { kind: K }>>((resolve, reject) => {
      if (!worker.current) return reject(new Error('No capture.'));
      waiting.current.set(message.id, (answer) => {
        if (answer.kind === 'error') reject(new Error(answer.message));
        else resolve(answer as Extract<FromWorker, { kind: K }>);
      });
      worker.current.postMessage(message);
    }), []);

  const end = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    worker.current?.terminate();
    worker.current = null;
    waiting.current.clear();
  }, []);

  useEffect(() => end, [end]);

  const start = useCallback(async (params: CaptureParams) => {
    end();
    setError(null);
    setProgress({ packets: 0, bytes: 0 });
    setMatched(0);
    setUnavailable(null);
    setState('starting');

    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (worker.current !== w) return;
      switch (data.kind) {
        case 'ready': setColumns(data.columns); setGeneration((g) => g + 1); break;
        case 'unavailable': setUnavailable(data.message); setGeneration((g) => g + 1); break;
        case 'progress':
          setProgress({ packets: data.packets, bytes: data.bytes });
          break;
        case 'dissected': setMatched(data.matched); setGeneration((g) => g + 1); break;
        default:
          if ('id' in data && data.id !== undefined) {
            waiting.current.get(data.id)?.(data);
            waiting.current.delete(data.id);
          } else if (data.kind === 'error') setError(data.message);
      }
    };
    send({ kind: 'start' });

    const controller = new AbortController();
    abort.current = controller;
    try {
      const stream = await transport.start(params, controller.signal);
      id.current = stream.id;
      setState('running');
      const reader = stream.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        // Copied, so the buffer can be handed over rather than cloned.
        const chunk = value.slice().buffer;
        w.postMessage({ kind: 'data', chunk } satisfies ToWorker, [chunk]);
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError((failure as Error).message);
    } finally {
      if (worker.current === w) {
        w.postMessage({ kind: 'end' } satisfies ToWorker);
        setState('done');
      }
    }
  }, [end, transport]);

  const stop = useCallback(async () => {
    if (id.current) {
      // The gateway stops tcpdump and ends the stream, so what it captured
      // until now is all delivered; aborting would lose the last second.
      await transport.stop(id.current).catch(() => abort.current?.abort());
    } else abort.current?.abort();
  }, [transport]);

  // Without the bytes only the record count is known; the list then counts records.
  const total = columns && !unavailable ? matched : progress.packets;

  const frames = useCallback(async (skip: number, limit: number): Promise<WireFrame[]> =>
    (await call<'frames'>({ kind: 'frames', id: ++next.current, skip, limit })).frames, [call]);
  const frame = useCallback(async (number: number): Promise<{ tree: WireTree[]; sources: WireSource[] }> =>
    call<'frame'>({ kind: 'frame', id: ++next.current, number }), [call]);
  const setFilter = useCallback(async (filter: string) => {
    const answer = await call<'filter'>({ kind: 'filter', id: ++next.current, filter });
    if (answer.ok && answer.matched !== undefined) {
      setMatched(answer.matched);
      setGeneration((g) => g + 1);
    }
    return answer;
  }, [call]);
  const save = useCallback(async (name: string) =>
    (await call<'saved'>({ kind: 'save', id: ++next.current, interface: name })).file, [call]);

  return {
    state, error, progress, columns: columns && !unavailable ? columns : null, unavailable, total, generation,
    start, stop, frames, frame, setFilter, save,
  };
}
