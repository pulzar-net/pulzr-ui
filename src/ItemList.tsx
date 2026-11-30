import type { CSSProperties, ElementType, ReactNode } from 'react';
import { Chip, type ChipTone } from './Card';
import { StatusDot, type Tone } from './Status';
import styles from './ItemList.module.css';

/** One of a thing's parts: an interface, an uplink, a radio. */
export interface Item {
  key: string;
  /** A glyph on its color's tint, at the row's start. */
  icon?: ReactNode;
  /** The tint behind the icon: a radio's or a kind's color. */
  color?: string;
  title: ReactNode;
  /** Under the title, quiet: its system name (`wan`, `phy1-sta0`). */
  sub?: ReactNode;
  /** Its state as a dot and a word, and a detail after it ("1 Gbps"). */
  state?: { tone: Tone; label: string; detail?: ReactNode };
  /** Its address, read a character at a time; several are listed in full on hover. */
  address?: ReactNode;
  /** The whole address list, for the hover title when `address` is cut short. */
  addressTitle?: string;
  /** What it is doing: the router behind it, the network it joined. */
  detail?: ReactNode;
  /** Its role, as a chip at the row's end: "Uplink 1", "Clients". */
  tag?: { label: string; tone?: ChipTone };
  /** Where the row goes: its page. */
  to?: string;
}

/**
 * A router's link (react-router's `Link`), so a row navigates in place; it
 * is given `to`, `className` and the row. An `<a>` by default.
 */
export type LinkComponent = ElementType;

function Anchor({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return <a href={to} className={className}>{children}</a>;
}

/**
 * A short list of a thing's parts, each its row: icon, name, state, address,
 * what it is doing, its role, and where it goes. No header row: each column
 * says what it is by what is in it. Rows with `to` are links with a chevron.
 */
export function ItemList({ items, link: LinkAs = Anchor }: { items: Item[]; link?: LinkComponent }) {
  return (
    <div className={styles.list}>
      {items.map((item) => {
        const body = (
          <>
            <span className={styles.icon} style={item.color ? ({ ['--item' as string]: item.color } as CSSProperties) : undefined}>
              {item.icon}
            </span>
            <span className={styles.name}>
              <span className={styles.title}>{item.title}</span>
              {item.sub && <span className={styles.sub}>{item.sub}</span>}
            </span>
            <span className={styles.state}>
              {item.state && <StatusDot tone={item.state.tone}>{item.state.label}</StatusDot>}
              {item.state?.detail && <span className={styles.sub}>{item.state.detail}</span>}
            </span>
            <span className={styles.address} title={item.addressTitle}>{item.address ?? <span className={styles.none}>—</span>}</span>
            <span className={styles.detail}>{item.detail}</span>
            <span className={styles.tag}>{item.tag && <Chip tone={item.tag.tone ?? 'neutral'}>{item.tag.label}</Chip>}</span>
            <span className={styles.chevron} aria-hidden="true">{item.to ? '›' : ''}</span>
          </>
        );
        return item.to
          ? <LinkAs key={item.key} to={item.to} className={`${styles.row} ${styles.link}`}>{body}</LinkAs>
          : <div key={item.key} className={styles.row}>{body}</div>;
      })}
    </div>
  );
}
