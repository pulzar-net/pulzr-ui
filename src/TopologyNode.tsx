import type { CSSProperties, ReactNode } from 'react';
import type { Tone } from './Status';
import styles from './TopologyNode.module.css';

/**
 * One thing on a network graph: a disc with its glyph or picture, its name
 * and one line under it. The graph library places it and draws the links;
 * this is only the node, so both consoles' topologies (React Flow in each)
 * draw the same picture. A graph of discs joined by curves reads as a
 * network; a grid of cards joined by right angles read as a spreadsheet
 * (owner, 21 Dec 2026).
 *
 * `children` is where the host puts what its graph library needs on a node
 * (React Flow's handles), centered on the disc.
 */
export function TopologyNode({
  title, sub, icon, picture, size = 'md', tone = null, tint, dashed = false, stacked = false,
  square = false, hit = false, dim = false, badge, toggle, children,
}: {
  title: string;
  /** One line under the name: an address, a signal, how long ago. */
  sub?: string | null;
  /** The glyph on the disc. */
  icon?: ReactNode;
  /** A photo in the glyph's place: a gateway's board. */
  picture?: ReactNode;
  /** lg the root (a gateway, the cloud), md what links to it, sm the leaves. */
  size?: 'lg' | 'md' | 'sm';
  /** Its state as the disc's ring; null for something with no state of its own. */
  tone?: Tone | null;
  /** The radio or wire it belongs to, as a CSS color: the glyph's tint. */
  tint?: string;
  /** Sleeps, or relays: an outline rather than a line. */
  dashed?: boolean;
  /** A folded group: discs behind the disc. */
  stacked?: boolean;
  /** A wire or a bus rather than a device. */
  square?: boolean;
  /** Matches the search. */
  hit?: boolean;
  /** Does not match the search. */
  dim?: boolean;
  /** A count or warning on the disc's shoulder. */
  badge?: ReactNode;
  /** What folds or opens what hangs off it, under the name. */
  toggle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={[styles.node, styles[size], dim ? styles.dim : '', hit ? styles.hit : ''].join(' ')}
      style={tint ? { '--tint': tint } as CSSProperties : undefined}
      title={[title, sub].filter(Boolean).join('\n')}
    >
      <span
        className={[styles.disc, tone ? styles[tone] : '', dashed ? styles.dashed : '',
          stacked ? styles.stacked : '', square ? styles.square : '', picture ? styles.pictured : ''].join(' ')}
      >
        {picture ?? icon}
        {badge && <span className={styles.badge}>{badge}</span>}
        {children}
      </span>
      <span className={styles.title}>{title}</span>
      {sub && <span className={styles.sub}>{sub}</span>}
      {toggle}
    </div>
  );
}

/** The node's width and height on the graph, by size, for the layout engine. */
export const topologyNodeSize = {
  lg: { width: 148, height: 104 },
  md: { width: 132, height: 84 },
  sm: { width: 116, height: 72 },
} as const;
