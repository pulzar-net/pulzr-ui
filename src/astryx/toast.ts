import type { ReactNode } from 'react';

/**
 * `toast`, callable from anywhere, as the consoles called sonner's: a save
 * handler, a mutation's onError, the API client. Nothing here draws: this
 * module holds no React, CSS or Astryx, so a plain module (and a check run
 * under node) can import it without the UI. PulzrProvider's ToastBridge
 * draws each one with Astryx; one raised before it mounts waits for it.
 */

export type ToastId = string | number;
export type ToastKind = 'plain' | 'success' | 'info' | 'warning' | 'error' | 'loading';

export interface ToastOptions {
  /** One toast per id: a second with the same id replaces the first. */
  id?: ToastId;
  /** The detail under the message. */
  description?: ReactNode;
  /** One thing to do about it, at the toast's end. */
  action?: { label: string; onClick: () => void };
  /** How long it stays, in ms; Infinity keeps it until closed. */
  duration?: number;
}

export interface ToastRequest {
  id: ToastId;
  kind: ToastKind;
  message: ReactNode;
  options: ToastOptions;
}

/** Draws a toast and returns what closes it. */
type Sink = (request: ToastRequest) => () => void;

let sink: Sink | null = null;
const waiting: ToastRequest[] = [];
const open = new Map<ToastId, () => void>();
let next = 0;

function raise(kind: ToastKind, message: ReactNode, options: ToastOptions = {}): ToastId {
  const request = { id: options.id ?? `pulzr-toast-${++next}`, kind, message, options };
  if (sink) open.set(request.id, sink(request));
  else waiting.push(request);
  return request.id;
}

/** The bridge, once mounted: it draws what waited and everything after. */
export function setToastSink(next: Sink | null) {
  sink = next;
  if (next) for (const request of waiting.splice(0)) open.set(request.id, next(request));
}

/** A toast closed itself (timed out, or its own close button). */
export function forgetToast(id: ToastId) {
  open.delete(id);
}

type Raise = (message: ReactNode, options?: ToastOptions) => ToastId;

export const toast: Raise & {
  success: Raise;
  info: Raise;
  message: Raise;
  warning: Raise;
  error: Raise;
  loading: Raise;
  dismiss: (id?: ToastId) => void;
} = Object.assign((message: ReactNode, options?: ToastOptions) => raise('plain', message, options), {
  success: (message: ReactNode, options?: ToastOptions) => raise('success', message, options),
  info: (message: ReactNode, options?: ToastOptions) => raise('info', message, options),
  message: (message: ReactNode, options?: ToastOptions) => raise('plain', message, options),
  warning: (message: ReactNode, options?: ToastOptions) => raise('warning', message, options),
  error: (message: ReactNode, options?: ToastOptions) => raise('error', message, options),
  loading: (message: ReactNode, options?: ToastOptions) => raise('loading', message, options),
  dismiss: (id?: ToastId) => {
    for (const each of id === undefined ? [...open.keys()] : [id]) {
      open.get(each)?.();
      open.delete(each);
    }
    if (id === undefined) waiting.splice(0);
    else waiting.splice(0, waiting.length, ...waiting.filter((request) => request.id !== id));
  },
});
