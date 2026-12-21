/**
 * The capture as it arrives (tcpdump -w: libpcap's format) and as it is
 * saved (pcapng).
 *
 * Written here rather than taken from @netkitty/pcap-core, which does both:
 * its package exports only a `require` entry, which a bundler resolving an
 * `import` (Vite) refuses, and it needs a Node Buffer polyfill in the
 * worker. Swap it in if it gains an `import` entry. What this needs of either
 * format is three blocks and a record header, from the formats' own specs:
 * https://www.tcpdump.org/manpages/pcap-savefile.5.txt and
 * https://www.ietf.org/archive/id/draft-ietf-opsawg-pcapng-03.html
 */

export interface PcapHeader {
  little: boolean;
  /** Record timestamps in nanoseconds, not microseconds. */
  nano: boolean;
  snaplen: number;
  linktype: number;
}

const HEADER = 24;
const RECORD = 16;

export function pcapHeader(bytes: Uint8Array): PcapHeader | null {
  if (bytes.length < HEADER) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (const little of [true, false]) {
    const magic = view.getUint32(0, little);
    if (magic !== 0xa1b2c3d4 && magic !== 0xa1b23c4d) continue;
    return { little, nano: magic === 0xa1b23c4d, snaplen: view.getUint32(16, little), linktype: view.getUint32(20, little) & 0x0fffffff };
  }
  throw new Error('Not a pcap stream.');
}

export interface PcapRecord {
  /** Seconds and the fraction in the file's unit. */
  seconds: number;
  fraction: number;
  /** Where its bytes are, and how long the packet was on the wire. */
  offset: number;
  length: number;
  original: number;
}

/**
 * The whole records in `bytes` from `from` (a record boundary) on. A record
 * still arriving is left for the next call: `end` is where it starts.
 */
export function pcapRecords(bytes: Uint8Array, header: PcapHeader, from = HEADER) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const records: PcapRecord[] = [];
  let at = from;
  while (at + RECORD <= bytes.length) {
    const length = view.getUint32(at + 8, header.little);
    if (length > Math.max(header.snaplen, 262144)) throw new Error('The capture stream is corrupt.');
    if (at + RECORD + length > bytes.length) break;
    records.push({
      seconds: view.getUint32(at, header.little),
      fraction: view.getUint32(at + 4, header.little),
      offset: at + RECORD,
      length,
      original: view.getUint32(at + 12, header.little),
    });
    at += RECORD + length;
  }
  return { records, end: at };
}

/** pcapng's three blocks: a section, its one interface, a packet each. */
export function toPcapng(bytes: Uint8Array, header: PcapHeader, records: PcapRecord[], name: string): Blob {
  const parts: BlobPart[] = [];

  const section = block(0x0a0d0d0a, 16, (v) => {
    v.setUint32(8, 0x1a2b3c4d, true);
    v.setUint16(12, 1, true);
    v.setUint16(14, 0, true);
    // Section length unknown: -1.
    v.setInt32(16, -1, true);
    v.setInt32(20, -1, true);
  });
  parts.push(section);

  // if_name (2) and, for a nanosecond file, if_tsresol (9) = 10^-9.
  const nameBytes = new TextEncoder().encode(name);
  const options = option(2, nameBytes).concat(header.nano ? option(9, new Uint8Array([9])) : [], option(0, new Uint8Array()));
  const optionBytes = concat(options);
  parts.push(block(0x00000001, 8 + optionBytes.length, (v, b) => {
    v.setUint16(8, header.linktype, true);
    v.setUint16(10, 0, true);
    v.setUint32(12, header.snaplen, true);
    b.set(optionBytes, 16);
  }));

  const scale = BigInt(header.nano ? 1_000_000_000 : 1_000_000);
  for (const r of records) {
    const padded = (r.length + 3) & ~3;
    const stamp = BigInt(r.seconds) * scale + BigInt(r.fraction);
    parts.push(block(0x00000006, 20 + padded, (v, b) => {
      v.setUint32(8, 0, true);
      v.setUint32(12, Number(stamp >> 32n), true);
      v.setUint32(16, Number(stamp & 0xffffffffn), true);
      v.setUint32(20, r.length, true);
      v.setUint32(24, r.original, true);
      b.set(bytes.subarray(r.offset, r.offset + r.length), 28);
    }));
  }
  return new Blob(parts, { type: 'application/x-pcapng' });
}

/** A block: type, total length, `body` bytes, total length again. */
function block(type: number, body: number, fill: (view: DataView, bytes: Uint8Array) => void) {
  const total = 12 + body;
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, type, true);
  view.setUint32(4, total, true);
  fill(view, bytes);
  view.setUint32(total - 4, total, true);
  return bytes;
}

function option(code: number, value: Uint8Array): Uint8Array[] {
  const head = new Uint8Array(4);
  new DataView(head.buffer).setUint16(0, code, true);
  new DataView(head.buffer).setUint16(2, value.length, true);
  const pad = new Uint8Array((4 - (value.length % 4)) % 4);
  return [head, value, pad];
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
