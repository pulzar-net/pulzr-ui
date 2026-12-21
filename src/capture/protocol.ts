/** What the dialog and its worker say to each other. */

export interface WireFrame {
  number: number;
  /** In the order of the `ready` message's columns. */
  columns: string[];
}

export interface WireTree {
  label: string;
  /** The display filter that matches this field. */
  filter: string;
  /** Its bytes in data source `source`. */
  start: number;
  length: number;
  source: number;
  children: WireTree[];
}

export interface WireSource {
  name: string;
  bytes: Uint8Array;
}

export type ToWorker =
  | { kind: 'start' }
  | { kind: 'data'; chunk: ArrayBuffer }
  | { kind: 'end' }
  | { kind: 'filter'; id: number; filter: string }
  | { kind: 'frames'; id: number; skip: number; limit: number }
  | { kind: 'frame'; id: number; number: number }
  | { kind: 'save'; id: number; interface: string };

export type FromWorker =
  | { kind: 'ready'; columns: string[] }
  | { kind: 'unavailable'; message: string }
  | { kind: 'progress'; packets: number; bytes: number; ended: boolean }
  | { kind: 'dissected'; matched: number }
  | { kind: 'filter'; id: number; ok: boolean; error: string; matched?: number }
  | { kind: 'frames'; id: number; skip: number; frames: WireFrame[] }
  | { kind: 'frame'; id: number; tree: WireTree[]; sources: WireSource[] }
  | { kind: 'saved'; id: number; file: Blob | null }
  | { kind: 'error'; id?: number; message: string };
