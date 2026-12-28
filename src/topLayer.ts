import { useCallback } from 'react';

/**
 * Lifts a floating element into the browser's top layer, where Astryx puts
 * its dialogs, menus and tooltips. Without it, a menu portalled to <body>
 * and opened from inside a dialog drew underneath that dialog, whatever its
 * z-index: the top layer is above every z-index.
 *
 * A manual popover: the caller still decides when it closes (by unmounting),
 * and the browser adds no light dismiss of its own. Where the Popover API is
 * missing it is a plain fixed element, as before.
 */
export function useTopLayer<T extends HTMLElement>(also?: (node: T | null) => void) {
  return useCallback((node: T | null) => {
    also?.(node);
    if (!node || typeof node.showPopover !== 'function') return;
    node.setAttribute('popover', 'manual');
    if (!node.matches(':popover-open')) node.showPopover();
  }, [also]);
}
