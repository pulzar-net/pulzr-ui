import { useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Download, Play, Square, TriangleAlert } from 'lucide-react';
import { Dialog } from '../Dialog';
import { Button, Notice, SelectField, TextField } from '../Controls';
import { IconHint } from '../Tip';
import type { WireFrame, WireSource, WireTree } from './protocol';
import { useCaptureSession, type CaptureInterface, type CaptureTransport } from './session';
import styles from './Capture.module.css';

const ROW = 24;
const PAGE = 200;
const MAX_SECONDS = 300;
const MAX_PACKETS = 100_000;
/** Wireshark's default columns, which the fallback rows follow too. */
const COLUMNS = ['No.', 'Time', 'Source', 'Destination', 'Protocol', 'Length', 'Info'];

/**
 * A packet capture on one of a gateway's interfaces, opened from a port's
 * menu: tcpdump on the gateway, streamed here, dissected by Wireshark in a
 * worker as it arrives, saved as pcapng. Nothing is kept anywhere once the
 * dialog closes.
 */
export function CaptureDialog({ transport, interface: preset, title, fileName, onClose }: {
  transport: CaptureTransport;
  /** The port's interface, chosen when the dialog opens. */
  interface: string;
  /** "Capture LAN 1". */
  title: string;
  /** The download's name before its time and extension: the gateway's name. */
  fileName?: string;
  onClose: () => void;
}) {
  const capture = useCaptureSession(transport);
  const [interfaces, setInterfaces] = useState<CaptureInterface[] | null>(null);
  const [iface, setIface] = useState(preset);
  const [bpf, setBpf] = useState('');
  const [seconds, setSeconds] = useState('60');
  const [packets, setPackets] = useState('10000');
  const [display, setDisplay] = useState('');
  const [displayError, setDisplayError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    transport.interfaces().then((list) => live && setInterfaces(list), () => live && setInterfaces([]));
    return () => { live = false; };
  }, [transport]);

  const running = capture.state === 'starting' || capture.state === 'running';
  const secondsValue = Number(seconds);
  const packetsValue = Number(packets);
  const valid = Number.isInteger(secondsValue) && secondsValue >= 1 && secondsValue <= MAX_SECONDS
    && Number.isInteger(packetsValue) && packetsValue >= 1 && packetsValue <= MAX_PACKETS;

  const start = () => {
    setSelected(null);
    setDisplay('');
    setDisplayError(null);
    applied.current = '';
    void capture.start({ interface: iface, filter: bpf.trim() || undefined, seconds: secondsValue, packets: packetsValue });
  };

  const download = async () => {
    const file = await capture.save(iface);
    if (!file) return;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${[fileName, iface, stamp].filter(Boolean).join('-')}.pcapng`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  const applied = useRef('');
  const applyDisplay = async (value: string) => {
    if (value.trim() === applied.current) return;
    const answer = await capture.setFilter(value.trim());
    if (answer.ok) applied.current = value.trim();
    setDisplayError(answer.ok ? null : answer.error || 'Not a display filter.');
    if (answer.ok) setSelected(null);
  };

  const options = useMemo(() => {
    const list = interfaces ?? [];
    const names = list.some((i) => i.name === preset) ? list : [{ name: preset, kind: '' }, ...list];
    return names.map((i) => ({ value: i.name, label: i.kind && i.kind !== 'device' ? `${i.name} (${i.kind})` : i.name }));
  }, [interfaces, preset]);

  const started = capture.state !== 'idle';
  return (
    <Dialog title={title} onClose={onClose} width="xl" flush
      actions={started && capture.progress.packets > 0
        ? <IconHint icon={Download} label="Download pcapng" size={15} onClick={() => void download()} />
        : undefined}>
      <div className={styles.body}>
        <form className={styles.toolbar} onSubmit={(event) => { event.preventDefault(); if (!running && valid) start(); }}>
          <div className={styles.iface}>
            <SelectField label="Interface" value={iface} onChange={setIface} options={options} disabled={running} />
          </div>
          <div className={styles.grow}>
            <TextField label="Capture Filter" mono value={bpf} onChange={(e) => setBpf(e.target.value)} disabled={running} spellCheck={false} />
          </div>
          <div className={styles.number}>
            <TextField label="Seconds" inputMode="numeric" value={seconds} onChange={(e) => setSeconds(e.target.value)} disabled={running} />
          </div>
          <div className={styles.number}>
            <TextField label="Packets" inputMode="numeric" value={packets} onChange={(e) => setPackets(e.target.value)} disabled={running} />
          </div>
          <div className={styles.go}>
            {running
              ? <Button variant="danger" icon={Square} onClick={() => void capture.stop()} loading={capture.state === 'starting'}>Stop</Button>
              : <Button variant="primary" icon={Play} type="submit" disabled={!valid}>Start</Button>}
          </div>
        </form>

        {capture.error && <div className={styles.notice}><Notice tone="error">{capture.error}</Notice></div>}

        {started && (
          <>
            <div className={styles.filterBar}>
              <div className={styles.grow}>
                <TextField label="Display Filter" mono value={display} spellCheck={false}
                           disabled={!capture.columns} aria-invalid={displayError ? true : undefined}
                           title={displayError ?? undefined}
                           onChange={(e) => setDisplay(e.target.value)}
                           onKeyDown={(e) => { if (e.key === 'Enter') void applyDisplay(display); }}
                           onBlur={() => void applyDisplay(display)} />
              </div>
              {capture.unavailable && (
                <IconHint icon={TriangleAlert} tone="warn" size={14} label="Packets Not Dissected" tip={capture.unavailable} />
              )}
              <span className={styles.count}>
                {capture.total.toLocaleString()}
                {capture.total !== capture.progress.packets && ` of ${capture.progress.packets.toLocaleString()}`}
                {' '}packets · {size(capture.progress.bytes)}
              </span>
            </div>
            <PacketList capture={capture} selected={selected} onSelect={setSelected} running={running} />
            {selected !== null && <PacketDetail number={selected} load={capture.frame} />}
          </>
        )}
      </div>
    </Dialog>
  );
}

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

type Session = ReturnType<typeof useCaptureSession>;

function PacketList({ capture, selected, onSelect, running }: {
  capture: Session;
  selected: number | null;
  onSelect: (n: number) => void;
  running: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(new Map<number, WireFrame[]>());
  const asked = useRef(new Set<number>());
  // Stays at the newest packet while the capture runs, until scrolled away.
  const [follow, setFollow] = useState(true);

  const virtual = useVirtualizer({
    count: capture.total,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 30,
  });

  // A new dissection can add to the last page and changes every page under
  // a new display filter: drop them and ask again.
  useEffect(() => {
    asked.current.clear();
    setPages(new Map());
  }, [capture.generation, capture.columns]);

  const items = virtual.getVirtualItems();
  const first = items[0]?.index ?? 0;
  const last = items[items.length - 1]?.index ?? 0;
  useEffect(() => {
    if (capture.total === 0) return;
    for (let page = Math.floor(first / PAGE); page <= Math.floor(last / PAGE); page++) {
      if (asked.current.has(page)) continue;
      asked.current.add(page);
      capture.frames(page * PAGE, PAGE).then(
        (rows) => setPages((p) => new Map(p).set(page, rows)),
        () => asked.current.delete(page),
      );
    }
  }, [first, last, capture.total, pages, capture.frames]);

  useEffect(() => {
    if (follow && running && capture.total > 0) virtual.scrollToIndex(capture.total - 1, { align: 'end' });
  }, [capture.total, follow, running, virtual]);

  const columns = capture.columns ?? COLUMNS;
  return (
    <div className={styles.list}>
      <div className={styles.head} role="row">
        {columns.map((c, i) => <span key={c} className={styles[`c${i}`]} role="columnheader">{c}</span>)}
      </div>
      <div ref={scroller} className={styles.rows} role="grid" aria-rowcount={capture.total}
           onScroll={(e) => {
             const el = e.currentTarget;
             setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < ROW * 2);
           }}>
        <div style={{ height: virtual.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const row = pages.get(Math.floor(item.index / PAGE))?.[item.index % PAGE];
            return (
              <div key={item.key} role="row" aria-selected={row ? selected === row.number : undefined}
                   className={`${styles.row} ${row && selected === row.number ? styles.selected : ''}`}
                   style={{ transform: `translateY(${item.start}px)`, height: ROW }}
                   onClick={() => row && onSelect(row.number)}>
                {row ? row.columns.map((value, i) => <span key={i} className={styles[`c${i}`]}>{value}</span>) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PacketDetail({ number, load }: {
  number: number;
  load: Session['frame'];
}) {
  const [frame, setFrame] = useState<{ tree: WireTree[]; sources: WireSource[] } | null>(null);
  const [mark, setMark] = useState<{ source: number; start: number; length: number } | null>(null);

  useEffect(() => {
    let live = true;
    setMark(null);
    load(number).then((f) => live && setFrame(f), () => live && setFrame(null));
    return () => { live = false; };
  }, [number, load]);

  if (!frame) return <div className={styles.detail} />;
  const source = frame.sources[mark?.source ?? 0] ?? frame.sources[0];
  return (
    <div className={styles.detail}>
      <div className={styles.tree}>
        {frame.tree.map((node, i) => <TreeNode key={i} node={node} onMark={setMark} />)}
      </div>
      {source && <Hex bytes={source.bytes} mark={mark && (frame.sources[mark.source] === source) ? mark : null} />}
    </div>
  );
}

function TreeNode({ node, onMark }: { node: WireTree; onMark: (m: { source: number; start: number; length: number }) => void }) {
  const mark = () => node.length > 0 && onMark({ source: node.source, start: node.start, length: node.length });
  if (node.children.length === 0) {
    return <div className={styles.leaf} onClick={mark} title={node.filter || undefined}>{node.label}</div>;
  }
  return (
    <details className={styles.branch}>
      <summary onClick={mark} title={node.filter || undefined}>{node.label}</summary>
      {node.children.map((child, i) => <TreeNode key={i} node={child} onMark={onMark} />)}
    </details>
  );
}

/** Offset, sixteen bytes, and what of them is printable: Wireshark's own layout. */
function Hex({ bytes, mark }: { bytes: Uint8Array; mark: { start: number; length: number } | null }) {
  const lines = [];
  const marked = (i: number) => mark !== null && i >= mark.start && i < mark.start + mark.length;
  for (let at = 0; at < bytes.length; at += 16) {
    const slice = [...bytes.subarray(at, at + 16)];
    lines.push(
      <div key={at} className={styles.hexLine}>
        <span className={styles.offset}>{at.toString(16).padStart(4, '0')}</span>
        <span>{slice.map((b, i) => (
          <span key={i} className={marked(at + i) ? styles.mark : undefined}>{b.toString(16).padStart(2, '0')} </span>
        ))}</span>
        <span>{slice.map((b, i) => (
          <span key={i} className={marked(at + i) ? styles.mark : undefined}>{b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.'}</span>
        ))}</span>
      </div>,
    );
  }
  return <div className={styles.hex}>{lines}</div>;
}
