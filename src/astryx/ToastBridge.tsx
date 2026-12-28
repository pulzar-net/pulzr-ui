import { useEffect, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { useToast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import { forgetToast, setToastSink, type ToastKind } from './toast';
import styles from './toast.module.css';

/**
 * Draws `toast` with Astryx; PulzrProvider mounts it once. Astryx draws two
 * kinds, info and error. Success and warning are info with their icon: a
 * color alone would be the only thing telling them apart.
 */

const ICON = { success: CheckCircle2, info: Info, warning: AlertTriangle, error: XCircle } as const;

function body(kind: ToastKind, message: ReactNode, description?: ReactNode) {
  const Icon = kind === 'plain' || kind === 'loading' ? null : ICON[kind];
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

export function ToastBridge() {
  const show = useToast();
  useEffect(() => {
    setToastSink(({ id, kind, message, options }) => {
      const sticky = kind === 'loading' || options.duration === Infinity;
      return show({
        body: body(kind, message, options.description),
        type: kind === 'error' ? 'error' : 'info',
        isAutoHide: !sticky,
        ...(options.duration && !sticky ? { autoHideDuration: options.duration } : {}),
        ...(options.action
          ? { endContent: <Button label={options.action.label} variant="ghost" size="sm" onClick={options.action.onClick} /> }
          : {}),
        uniqueID: String(id),
        collisionBehavior: 'overwrite',
        onHide: () => forgetToast(id),
      });
    });
    return () => setToastSink(null);
  }, [show]);
  return null;
}
