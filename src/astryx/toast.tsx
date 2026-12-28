import { useEffect, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { useToast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import styles from './toast.module.css';

/**
 * `toast` callable from anywhere, as the consoles called sonner's: a save
 * handler, a mutation's onError, a service with no component of its own.
 * Astryx shows a toast through a hook, so PulzrProvider mounts ToastBridge,
 * which hands this module the hook's function; a toast raised before it
 * mounts waits for it.
 *
 * Astryx draws two kinds, info and error. Success and warning are info with
 * their icon: a color alone would be the only thing telling them apart.
 */

type ToastId = string | number;
type Show = ReturnType<typeof useToast>;
type Kind = 'plain' | 'success' | 'info' | 'warning' | 'error' | 'loading';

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

let show: Show | null = null;
const waiting: Array<() => void> = [];
const open = new Map<ToastId, () => void>();
let next = 0;

const ICON = { success: CheckCircle2, info: Info, warning: AlertTriangle, error: XCircle } as const;

function body(kind: Kind, message: ReactNode, description?: ReactNode) {
  const Icon = kind === 'success' || kind === 'info' || kind === 'warning' || kind === 'error' ? ICON[kind] : null;
  return (
    <span className={styles.body}>
      {kind === 'loading' ? <Spinner size="sm" /> : Icon && <Icon size={15} strokeWidth={2} className={styles[kind]} aria-hidden />}
      <span className={styles.text}>
        <span>{message}</span>
        {description && <span className={styles.description}>{description}</span>}
      </span>
    </span>
  );
}

function raise(kind: Kind, message: ReactNode, options: ToastOptions = {}): ToastId {
  const id = options.id ?? `pulzr-toast-${++next}`;
  const fire = () => {
    if (!show) return;
    const sticky = kind === 'loading' || options.duration === Infinity;
    const dismiss = show({
      body: body(kind, message, options.description),
      type: kind === 'error' ? 'error' : 'info',
      isAutoHide: !sticky,
      ...(options.duration && !sticky ? { autoHideDuration: options.duration } : {}),
      ...(options.action
        ? { endContent: <Button label={options.action.label} variant="ghost" size="sm" onClick={options.action.onClick} /> }
        : {}),
      uniqueID: String(id),
      collisionBehavior: 'overwrite',
      onHide: () => open.delete(id),
    });
    open.set(id, dismiss);
  };
  if (show) fire();
  else waiting.push(fire);
  return id;
}

type ToastFn = ((message: ReactNode, options?: ToastOptions) => ToastId) & {
  success: (message: ReactNode, options?: ToastOptions) => ToastId;
  info: (message: ReactNode, options?: ToastOptions) => ToastId;
  message: (message: ReactNode, options?: ToastOptions) => ToastId;
  warning: (message: ReactNode, options?: ToastOptions) => ToastId;
  error: (message: ReactNode, options?: ToastOptions) => ToastId;
  loading: (message: ReactNode, options?: ToastOptions) => ToastId;
  dismiss: (id?: ToastId) => void;
};

export const toast: ToastFn = Object.assign(
  (message: ReactNode, options?: ToastOptions) => raise('plain', message, options),
  {
    success: (message: ReactNode, options?: ToastOptions) => raise('success', message, options),
    info: (message: ReactNode, options?: ToastOptions) => raise('info', message, options),
    message: (message: ReactNode, options?: ToastOptions) => raise('plain', message, options),
    warning: (message: ReactNode, options?: ToastOptions) => raise('warning', message, options),
    error: (message: ReactNode, options?: ToastOptions) => raise('error', message, options),
    loading: (message: ReactNode, options?: ToastOptions) => raise('loading', message, options),
    dismiss: (id?: ToastId) => {
      const ids = id === undefined ? [...open.keys()] : [id];
      for (const each of ids) {
        open.get(each)?.();
        open.delete(each);
      }
    },
  },
);

/** Hands `toast` the provider's show function; PulzrProvider mounts it once. */
export function ToastBridge() {
  const showToast = useToast();
  useEffect(() => {
    show = showToast;
    waiting.splice(0).forEach((fire) => fire());
    return () => {
      if (show === showToast) show = null;
    };
  }, [showToast]);
  return null;
}
