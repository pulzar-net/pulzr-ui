import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { shift, useFloating } from '@floating-ui/react-dom';
import { ChevronRight, Copy, Pencil, Radar, Trash2 } from 'lucide-react';
import type { IconComponent } from './Tip';
import styles from './ContextMenu.module.css';
import { toBody } from './portal';
import { useTopLayer } from './topLayer';

/**
 * A right-click menu, at the cursor.
 *
 * Portalled to <body>: tables live inside cards and dialogs that clip their
 * own overflow, and no z-index reaches past an ancestor's `overflow: hidden`.
 * Items are data rather than children so a page describes a menu per row
 * without rendering one per row: only one is ever open.
 *
 * ONE ORDER, EVERY LIST
 *
 *   1. open      what a plain click does, named the same everywhere
 *   2. rename    when the row has a name somebody chose
 *   3. …         whatever this kind of row can do
 *   4. copy      the identifier, separated from the actions above it
 *   5. danger    destructive, last, marked
 *
 * `openItem`, `renameItem`, `copyItem` and `removeItem` build the fixed
 * ones, so a page that follows the order does not also have to remember the
 * icon and the wording.
 */

export interface MenuItem {
  label: string;
  icon?: IconComponent;
  onSelect: () => void;
  /** Destructive actions read as destructive before they are clicked. */
  danger?: boolean;
  disabled?: boolean;
  /** Draws a rule above this item. */
  separated?: boolean;
}

export interface MenuAnchor {
  x: number;
  y: number;
}

export function ContextMenu({ at, items, onClose }: {
  at: MenuAnchor;
  items: MenuItem[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  // At the cursor, kept on screen: a right-click near the bottom edge would
  // otherwise open a menu mostly below the fold.
  const cursor = useMemo(() => ({ getBoundingClientRect: () => new DOMRect(at.x, at.y, 0, 0) }), [at]);
  const { refs, floatingStyles, isPositioned } = useFloating({
    placement: 'bottom-start',
    strategy: 'fixed',
    middleware: [shift({ padding: 8, crossAxis: true })],
    elements: { reference: cursor },
  });

  useEffect(() => {
    const away = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'ArrowDown' ? at + 1 : (at < 0 ? buttons.length : at) - 1;
      buttons[(next + buttons.length) % buttons.length]?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    // Positioned against the viewport, so scrolling would leave it behind
    // the row it belongs to. Closing is more honest than chasing.
    window.addEventListener('scroll', onClose, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [onClose]);

  const setFloating = refs.setFloating;
  const lift = useTopLayer<HTMLDivElement>(useCallback((node: HTMLDivElement | null) => {
    ref.current = node;
    setFloating(node);
  }, [setFloating]));

  if (items.length === 0) return null;

  return toBody(
    <div
      ref={lift}
      className={styles.menu}
      role="menu"
      style={{ ...floatingStyles, visibility: isPositioned ? undefined : 'hidden' }}
      // In the body, but React passes its events up the tree it was opened
      // from: a menu opened in a table row that opens its own menu on a
      // click re-opened that one under the dialog an item had just opened.
      // (pointerdown is left to bubble: other menus close on it.)
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onTouchStart={(event) => event.stopPropagation()}
    >
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <button
            key={`${item.label}-${index}`}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={`${styles.item} ${item.danger ? styles.danger : ''} ${item.separated ? styles.separated : ''}`}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {Icon ? <Icon size={14} strokeWidth={1.8} /> : <span className={styles.gap} />}
            {item.label}
          </button>
        );
      })}
    </div>,
  );
}

export function openItem(onSelect: () => void, label = 'Open'): MenuItem {
  return { label, icon: ChevronRight, onSelect };
}

export function renameItem(onSelect: () => void): MenuItem {
  return { label: 'Rename', icon: Pencil, onSelect };
}

/** `what` names the identifier, e.g. "MAC": the menu reads "Copy MAC".
    `onCopied` is the host's acknowledgement (a toast, say). */
export function copyItem(what: string, value: string, onCopied?: () => void): MenuItem {
  return {
    label: `Copy ${what}`,
    icon: Copy,
    separated: true,
    onSelect: () => void navigator.clipboard?.writeText(value).then(() => onCopied?.()),
  };
}

/** A packet capture on the row's interface (a port): `@pulzr/ui/capture`'s dialog. */
export function captureItem(onSelect: () => void): MenuItem {
  return { label: 'Capture Packets', icon: Radar, onSelect };
}

export function removeItem(onSelect: () => void, label = 'Remove…'): MenuItem {
  return { label, icon: Trash2, danger: true, separated: true, onSelect };
}

/** How long a finger holds a row to open its menu. */
const LONG_PRESS_MS = 500;

/**
 * A menu for many rows, one open at a time: `bind(row)` goes on each row,
 * and opens the menu there on a right-click or a held finger, as a touch
 * screen has no right button. `menu` is the open one, to render.
 */
export function useContextMenu<T>(itemsFor: (row: T) => MenuItem[]) {
  const [open, setOpen] = useState<{ at: MenuAnchor; row: T } | null>(null);
  const timer = useRef<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const bind = (row: T) => ({
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      setOpen({ at: { x: event.clientX, y: event.clientY }, row });
    },
    onTouchStart: (event: TouchEvent) => {
      const touch = event.touches[0];
      cancel();
      timer.current = window.setTimeout(() => setOpen({ at: { x: touch.clientX, y: touch.clientY }, row }), LONG_PRESS_MS);
    },
    onTouchEnd: cancel,
    onTouchMove: cancel,
  });

  /** Opens the row's menu under a button: a row's ⋯, or a card's. */
  const openAt = (element: Element, row: T) => {
    const box = element.getBoundingClientRect();
    setOpen({ at: { x: box.left, y: box.bottom + 4 }, row });
  };

  const menu = open ? <ContextMenu at={open.at} items={itemsFor(open.row)} onClose={close} /> : null;
  return { bind, openAt, menu };
}
