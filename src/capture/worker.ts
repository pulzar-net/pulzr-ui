/**
 * The capture's own thread: it holds the bytes as they stream in, keeps
 * Wireshark's dissection of them current, and writes the pcapng.
 *
 * Wireshark is wiregasm (Wireshark compiled to WebAssembly, GPL-2.0-or-later),
 * fetched from oss.pulzr.net when a capture opens and run here, never bundled
 * into this MIT package: a separate program, and 22 MB nobody downloads
 * until they capture. This repository's wiregasm workflow publishes it there.
 * Without it (no internet from the browser, say) the list still fills from
 * the records themselves, and the download is the same.
 */

import { pcapHeader, pcapRecords, toPcapng, type PcapHeader, type PcapRecord } from './pcap';
import type { FromWorker, ToWorker, WireFrame, WireTree } from './protocol';

// The workflow publishes each wiregasm major at its own path; bump both
// together, after checking the API below against the new one's types.
const WIREGASM = 'https://oss.pulzr.net/pulzr-ui/wiregasm/2/';

interface Vector<T> { size(): number; get(i: number): T; delete(): void }
interface ProtoTree { label: string; filter: string; start: number; length: number; data_source_idx: number; tree: Vector<ProtoTree> }
interface Session {
  load(): { code: number; error: string; summary: { packet_count: number } };
  getFrames(filter: string, skip: number, limit: number): { frames: Vector<{ number: number; columns: Vector<string> }>; matched: number };
  getFrame(n: number): {
    number: number; tree: Vector<ProtoTree>; data_sources: Vector<{ name: string; data: string }>;
    comments: Vector<string>; follow: Vector<Vector<string>>;
  };
  delete(): void;
}
interface Wiregasm {
  init(): boolean;
  getColumns(): Vector<string>;
  getUploadDirectory(): string;
  checkFilter(filter: string): { ok: boolean; error: string };
  FS: { writeFile(path: string, data: Uint8Array): void; unlink(path: string): void };
  DissectSession: new (path: string) => Session;
}

const scope = self as unknown as {
  postMessage(message: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
};
const post = (message: FromWorker, transfer?: Transferable[]) => scope.postMessage(message, transfer);

let bytes = new Uint8Array(1 << 20);
let length = 0;
let header: PcapHeader | null = null;
let records: PcapRecord[] = [];
let parsed = 24;
let ended = false;

let lib: Wiregasm | null = null;
let session: Session | null = null;
/** How many records the session was loaded with. */
let dissected = 0;
let filter = '';
let refresh: ReturnType<typeof setTimeout> | null = null;
let last = 0;

function append(chunk: Uint8Array) {
  if (length + chunk.length > bytes.length) {
    const grown = new Uint8Array(Math.max(bytes.length * 2, length + chunk.length));
    grown.set(bytes.subarray(0, length));
    bytes = grown;
  }
  bytes.set(chunk, length);
  length += chunk.length;
  const view = bytes.subarray(0, length);
  header ??= pcapHeader(view);
  if (!header) return;
  const next = pcapRecords(view, header, parsed);
  records = records.concat(next.records);
  parsed = next.end;
}

/** Fetch a gzipped file and inflate it with the browser's own gzip. */
async function inflate(url: string) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function load() {
  try {
    const [module, wasmBinary, data] = await Promise.all([
      import(/* @vite-ignore */ `${WIREGASM}wiregasm.mjs`),
      inflate(`${WIREGASM}wiregasm.wasm.gz`),
      inflate(`${WIREGASM}wiregasm.data.gz`),
    ]);
    const loaded: Wiregasm = await module.default({
      wasmBinary,
      locateFile: (path: string) => WIREGASM + path,
      getPreloadedPackage: () => data,
      print: () => {},
      printErr: () => {},
    });
    if (!loaded.init()) throw new Error('Wireshark did not start.');
    lib = loaded;
    post({ kind: 'ready', columns: take(loaded.getColumns()) });
    schedule();
  } catch (error) {
    post({ kind: 'unavailable', message: String((error as Error)?.message ?? error) });
  }
}

/** Embind vectors live on the wasm heap: copy out, then free. */
function take<T>(vector: Vector<T>): T[] {
  const out: T[] = [];
  for (let i = 0; i < vector.size(); i++) out.push(vector.get(i));
  vector.delete();
  return out;
}

/**
 * Re-read the file once a second at most while it grows: Wireshark has no
 * way to append to a loaded file, and a reload of a few megabytes is cheap
 * next to the round trip it would save.
 */
function schedule() {
  if (refresh) return;
  const wait = ended ? 0 : Math.max(0, 1000 - (Date.now() - last));
  refresh = setTimeout(() => {
    refresh = null;
    last = Date.now();
    dissect();
  }, wait);
}

function dissect() {
  post({ kind: 'progress', packets: records.length, bytes: length, ended });
  if (!lib || !header || records.length === dissected) return;
  const end = records.length ? records[records.length - 1].offset + records[records.length - 1].length : 24;
  const path = `${lib.getUploadDirectory()}/capture.pcap`;
  session?.delete();
  lib.FS.writeFile(path, bytes.subarray(0, end));
  session = new lib.DissectSession(path);
  const result = session.load();
  if (result.code !== 0) {
    post({ kind: 'unavailable', message: result.error || 'Wireshark could not read the capture.' });
    session.delete();
    session = null;
    lib = null;
    return;
  }
  dissected = records.length;
  post({ kind: 'dissected', matched: count() });
}

function count() {
  if (!session) return records.length;
  const response = session.getFrames(filter, 0, 1);
  take(response.frames).forEach((f) => f.columns.delete());
  return response.matched;
}

function frames(skip: number, limit: number): WireFrame[] {
  if (!session) {
    // Without Wireshark: what the records themselves say.
    const first = records[0];
    return records.slice(skip, skip + limit).map((r, i) => ({
      number: skip + i + 1,
      columns: [String(skip + i + 1), first ? since(r, first) : '', '', '', '', String(r.original), ''],
    }));
  }
  return take(session.getFrames(filter, skip, limit).frames).map((f) => ({
    number: f.number,
    columns: take(f.columns),
  }));
}

function since(r: PcapRecord, first: PcapRecord) {
  const unit = header?.nano ? 1e9 : 1e6;
  return ((r.seconds - first.seconds) + (r.fraction - first.fraction) / unit).toFixed(6);
}

function tree(nodes: Vector<ProtoTree>): WireTree[] {
  return take(nodes).map((n) => ({
    label: n.label,
    filter: n.filter,
    start: n.start,
    length: n.length,
    source: n.data_source_idx,
    children: tree(n.tree),
  }));
}

function base64(data: string) {
  const text = atob(data);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

scope.onmessage = ({ data: message }) => {
  try {
    switch (message.kind) {
      case 'start':
        void load();
        break;
      case 'data':
        append(new Uint8Array(message.chunk));
        schedule();
        break;
      case 'end':
        ended = true;
        schedule();
        break;
      case 'filter': {
        const check = lib ? lib.checkFilter(message.filter) : { ok: message.filter === '', error: 'Filters need Wireshark.' };
        if (check.ok) filter = message.filter;
        post({ kind: 'filter', id: message.id, ok: check.ok, error: check.error, matched: check.ok ? count() : undefined });
        break;
      }
      case 'frames':
        post({ kind: 'frames', id: message.id, skip: message.skip, frames: frames(message.skip, message.limit) });
        break;
      case 'frame': {
        if (!session) {
          const r = records[message.number - 1];
          post({ kind: 'frame', id: message.id, tree: [], sources: r ? [{ name: 'Frame', bytes: bytes.slice(r.offset, r.offset + r.length) }] : [] });
          break;
        }
        const frame = session.getFrame(message.number);
        frame.comments.delete();
        take(frame.follow).forEach((f) => f.delete());
        const sources = take(frame.data_sources).map((s) => ({ name: s.name, bytes: base64(s.data) }));
        post({ kind: 'frame', id: message.id, tree: tree(frame.tree), sources });
        break;
      }
      case 'save': {
        if (!header) {
          post({ kind: 'saved', id: message.id, file: null });
          break;
        }
        post({ kind: 'saved', id: message.id, file: toPcapng(bytes, header, records, message.interface) });
        break;
      }
    }
  } catch (error) {
    post({ kind: 'error', id: 'id' in message ? message.id : undefined, message: String((error as Error)?.message ?? error) });
  }
};
