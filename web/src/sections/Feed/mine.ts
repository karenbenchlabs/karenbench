/* What this visitor added to the feed, so the list can show it at once and mark it as theirs.
   The test section writes here when the server accepts a result; the feed section reads.
   The feed itself is polled every 20 s: until the next poll brings the row, the list shows this copy of it. */

import { useSyncExternalStore } from 'react';

export interface MineRow {
  id: string | number;
  /* the name as typed */
  who: string;
  mark: string;
  score: number;
  tier: string;
  /* when it was measured, local clock, ms */
  since: number;
}

export interface Mine {
  /* results added during this visit, newest first */
  rows: MineRow[];
  /* ids of every result this browser added, this visit and earlier ones */
  ids: ReadonlySet<string>;
  /* how many visitor results the server had after the last one was added; 0 when unknown */
  total: number;
}

const KEY = 'karenbench.mine';
const KEEP = 30;

function remembered(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string').slice(0, KEEP) : [];
  } catch {
    return [];
  }
}

function remember(ids: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids.slice(0, KEEP)));
  } catch {
    /* private mode, storage full: the mark simply does not survive a reload */
  }
}

let state: Mine = { rows: [], ids: new Set(typeof window === 'undefined' ? [] : remembered()), total: 0 };
const listeners = new Set<() => void>();

export function addMine(row: MineRow, total: number): void {
  const id = String(row.id);
  const ids = [id, ...[...state.ids].filter((v) => v !== id)];
  remember(ids);
  state = {
    rows: [row, ...state.rows.filter((r) => String(r.id) !== id)].slice(0, KEEP),
    ids: new Set(ids),
    total: Math.max(state.total, total)
  };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const get = () => state;

export function useMine(): Mine {
  return useSyncExternalStore(subscribe, get, get);
}
