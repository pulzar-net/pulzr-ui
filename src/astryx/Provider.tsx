import type { ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { pulzrTheme } from './theme';
import { ToastBridge } from './toast';

/**
 * Around a console's whole tree: the Pulzr theme for every Astryx part, the
 * layer stack dialogs, menus and toasts share, and the bridge `toast` calls
 * through. The browser picks light or dark; there is no switch.
 */
export function PulzrProvider({ children }: { children: ReactNode }) {
  return (
    <Theme theme={pulzrTheme} mode="system">
      <LayerProvider toast={{ position: 'bottomEnd' }}>
        <ToastBridge />
        {children}
      </LayerProvider>
    </Theme>
  );
}
