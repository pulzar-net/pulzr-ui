import type { ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { LinkProvider, type LinkComponentType } from '@astryxdesign/core/Link';
import { pulzrTheme } from './theme';
import { ToastBridge } from './ToastBridge';

/**
 * Around a console's whole tree: the Pulzr theme for every Astryx part, the
 * layer stack dialogs, menus and toasts share, and the bridge `toast` calls
 * through. The browser picks light or dark; there is no switch.
 *
 * `link` is the console's router link: a Button, Tab or Breadcrumb with an
 * href then moves through the router instead of reloading the page.
 */
export function PulzrProvider({ link, children }: { link?: LinkComponentType; children: ReactNode }) {
  const tree = (
    <LayerProvider toast={{ position: 'bottomEnd' }}>
      <ToastBridge />
      {children}
    </LayerProvider>
  );
  return (
    <Theme theme={pulzrTheme} mode="system">
      {link ? <LinkProvider component={link}>{tree}</LinkProvider> : tree}
    </Theme>
  );
}
