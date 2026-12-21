import type { ReactElement } from 'react';
import { createPortal } from 'react-dom';

/**
 * Into the body in a browser, out of any ancestor's overflow and stacking;
 * in place where there is no document (a server render, a host's check run
 * under node), so what a dialog or a tip draws can still be read there.
 */
export function toBody(node: ReactElement): ReactElement {
  return typeof document === 'undefined' ? node : createPortal(node, document.body);
}
