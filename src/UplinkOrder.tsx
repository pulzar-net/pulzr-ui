import { useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import type { IconComponent } from './Tip';
import styles from './UplinkOrder.module.css';

/**
 * A gateway's uplinks in the order failover tries them, one row each, dragged
 * (or moved with the keyboard) into a new order. The gateway's console and
 * the cloud's draw the same card: what a row says, where it links and what
 * dropping it does are the host's.
 *
 * The order shown is the one dropped until `onOrder` settles, so a row does
 * not jump back for the length of a round trip. An uplink the host leaves off
 * the list (cellular with no modem in) keeps its place: `order` fills the
 * places of the rows shown, in `onOrder`'s answer the host sends whole.
 */

export interface OrderedUplink {
  key: string;
  name: string;
  icon?: IconComponent;
  /** Carrying the traffic now. */
  active?: boolean;
  metered?: boolean;
  /** Its state, as the host's chip. */
  state: ReactNode;
  /** How long it has been in that state, beside it. */
  since?: string | null;
  /** By column id. */
  cells?: Record<string, ReactNode>;
  /** Its settings. */
  to?: string;
  /** Outside the link, at the row's end: a speed test. */
  action?: ReactNode;
}

export interface UplinkColumn {
  id: string;
  header: string;
  /** A grid track: `minmax(90px, 1fr)`, `140px`. */
  width: string;
  /** Left out at narrow widths. */
  optional?: boolean;
  mono?: boolean;
}

function Plain({ to, className, style, children, ...rest }: {
  to: string; className?: string; style?: CSSProperties; children: ReactNode;
}) {
  return <a href={to} className={className} style={style} {...rest}>{children}</a>;
}

const Grip = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
       strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="9" cy="12" r="1" /><circle cx="9" cy="5" r="1" /><circle cx="9" cy="19" r="1" />
    <circle cx="15" cy="12" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="15" cy="19" r="1" />
  </svg>
);

const Chevron = () => (
  <svg className={styles.go} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
);

export function UplinkOrder({
  rows,
  columns = [],
  sortable = true,
  numbered = true,
  disabled = false,
  onOrder,
  link: LinkAs = Plain,
  actions = false,
}: {
  rows: OrderedUplink[];
  columns?: UplinkColumn[];
  /** Whether it can be dragged: a board without failover has fixed paths. */
  sortable?: boolean;
  /** Each row's place in the order. */
  numbered?: boolean;
  disabled?: boolean;
  /** The keys in their new order, shown rows only. */
  onOrder?: (keys: string[]) => void | Promise<unknown>;
  link?: ElementType;
  /** Leave room at each row's end for `action`, so headers line up. */
  actions?: boolean;
}) {
  const [dropped, setDropped] = useState<string[] | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const shown = dropped ? dropped.map((key) => byKey.get(key)).filter((row): row is OrderedUplink => !!row) : rows;
  const canSort = sortable && !!onOrder && rows.length > 1;
  const nameOf = (id: string | number) => byKey.get(String(id))?.name ?? String(id);
  const place = (id: string | number) => shown.findIndex((r) => r.key === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} is at position ${place(over.id)}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} dropped at position ${place(over.id)}.` : undefined),
    onDragCancel: ({ active }) => `${nameOf(active.id)} put back.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !onOrder) return;
    const keys = shown.map((row) => row.key);
    const next = arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id)));
    setDropped(next);
    Promise.resolve(onOrder(next)).finally(() => setDropped(null));
  };

  const grid = {
    '--cols': ['minmax(140px, 1.3fr)', ...columns.map((c) => c.width), 'auto'].join(' '),
    '--cols-narrow': ['minmax(120px, 1fr)', ...columns.filter((c) => !c.optional).map((c) => c.width), 'auto'].join(' '),
  } as CSSProperties;

  return (
    <div className={styles.card}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: 'Space picks a connection up, the arrow keys move it, space drops it, escape puts it back.',
          },
        }}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={shown.map((row) => row.key)} strategy={verticalListSortingStrategy}>
          <div className={styles.head} aria-hidden>
            {canSort && <span className={styles.handleSpace} />}
            {numbered && <span className={styles.position} />}
            <span className={`${styles.cols} ${styles.headCols}`} style={grid}>
              <span>Connection</span>
              {columns.map((c) => <span key={c.id} className={c.optional ? styles.optional : ''}>{c.header}</span>)}
              <span className={styles.stateCol}>State</span>
            </span>
            {actions && <span className={styles.actionSpace} />}
          </div>
          <ol className={styles.rows}>
            {shown.map((row, i) => (
              <Row
                key={row.key}
                row={row}
                columns={columns}
                grid={grid}
                position={numbered ? i + 1 : null}
                sortable={canSort}
                disabled={disabled || dropped !== null}
                link={LinkAs}
                actions={actions}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function Row({ row, columns, grid, position, sortable, disabled, link: LinkAs, actions }: {
  row: OrderedUplink;
  columns: UplinkColumn[];
  grid: CSSProperties;
  position: number | null;
  sortable: boolean;
  disabled: boolean;
  link: ElementType;
  actions: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: row.key, disabled: !sortable || disabled });
  const dash = <span className={styles.dim}>—</span>;
  const Icon = row.icon;
  const body = (
    <>
      <span className={styles.name}>
        {Icon && <Icon size={16} strokeWidth={1.9} className={styles.icon} />}
        <span className={styles.nameText}>{row.name}</span>
        {row.active && <span className={styles.tag}>In Use</span>}
        {row.metered && <span className={styles.metered}>Metered</span>}
      </span>
      {columns.map((c) => (
        <span key={c.id} className={`${styles.cell} ${c.optional ? styles.optional : ''} ${c.mono ? styles.mono : ''}`}>
          {row.cells?.[c.id] ?? dash}
        </span>
      ))}
      <span className={styles.state}>
        {row.since && <span className={styles.since}>for {row.since}</span>}
        {row.state}
        {row.to && <Chevron />}
      </span>
    </>
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${styles.row} ${row.active ? styles.inUse : ''} ${isDragging ? styles.dragging : ''}`}
    >
      {sortable && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          className={styles.handle}
          aria-label={`Move ${row.name}`}
          title="Drag to reorder"
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <Grip />
        </button>
      )}
      {position != null && <span className={styles.position}>{position}</span>}
      {row.to ? (
        <LinkAs to={row.to} className={`${styles.main} ${styles.cols} ${styles.link}`} style={grid}
                aria-label={`${row.name} settings`}>
          {body}
        </LinkAs>
      ) : (
        <span className={`${styles.main} ${styles.cols}`} style={grid}>{body}</span>
      )}
      {actions && <span className={styles.action}>{row.action}</span>}
    </li>
  );
}
