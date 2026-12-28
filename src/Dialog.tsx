import type { ReactNode } from 'react';
import { Dialog as AstryxDialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import styles from './Dialog.module.css';
import { toBody } from './portal';

/**
 * The consoles' one dialog, on Astryx's: the browser's own <dialog>, so focus
 * is trapped, the page behind is inert, Escape closes the top one only, and
 * focus goes back where it was. It sits in the top layer, so anything opened
 * from inside it must too: Astryx's tooltips and menus do, and so does
 * ContextMenu (see topLayer.ts).
 *
 * Portalled to <body> like before: a dialog opened from a table row does
 * not take the row's text styles, and React's events (a click, a
 * right-click) stop at the dialog instead of reaching the row.
 *
 * The props are the ones the consoles already pass.
 */

export type DialogWidth = 'sm' | 'md' | 'lg' | 'xl';
const WIDTH: Record<DialogWidth, number> = { sm: 420, md: 560, lg: 840, xl: 1240 };

export function Dialog({
  open = true,
  title,
  onClose,
  actions,
  footer,
  width = 'md',
  flush,
  dark,
  dismissible = true,
  children,
}: {
  /** Mounting it opens it; `open` is for a caller that keeps it mounted. */
  open?: boolean;
  title?: string;
  onClose: () => void;
  /** Controls beside the title, before the close button. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** sm 420, md 560, lg 840, xl 1240. */
  width?: DialogWidth;
  /** Body runs to the panel's edges: a wizard with its own sidebar, a table. */
  flush?: boolean;
  /** Terminal chrome: a black frame, fixed tall. */
  dark?: boolean;
  /** False: Escape and the backdrop do not close it, for something shown once. */
  dismissible?: boolean;
  children: ReactNode;
}) {
  const close = (isOpen: boolean) => {
    if (!isOpen) onClose();
  };
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return toBody(
    <div className={styles.host} onClick={stop} onContextMenu={stop} onTouchStart={stop}>
    <AstryxDialog
      isOpen={open}
      onOpenChange={close}
      width={WIDTH[width]}
      purpose={dismissible ? 'info' : 'required'}
      padding={0}
      aria-label={title}
      className={dark ? styles.dark : undefined}
    >
      <Layout
        header={(title || actions) ? (
          <DialogHeader title={title ?? ''} endContent={actions} onOpenChange={dismissible ? close : undefined} hasDivider />
        ) : undefined}
        content={(
          <LayoutContent padding={flush || dark ? 0 : undefined} isScrollable={!(flush || dark)}>
            {flush || dark ? <div className={styles.bodyFlush}>{children}</div> : children}
          </LayoutContent>
        )}
        footer={footer ? (
          <LayoutFooter hasDivider>
            <div className={styles.footer}>{footer}</div>
          </LayoutFooter>
        ) : undefined}
      />
    </AstryxDialog>
    </div>,
  );
}
