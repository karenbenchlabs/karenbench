/* Everything the page fetches. Same origin only.
   Every hook tolerates failure quietly: a section that has no data stays in its reserved state. */

import { useSyncExternalStore } from 'react';

export interface ResultModel {
  id: string;
  name: string;
  maker: string;
  score: number;
  axes: Record<string, number>;
  tier: string;
  scores: number[];
  found: number;
  reply: string;
  /* when this model was run, unix seconds (results version 2) */
  at?: number;
  /* what the panel of judge models gave the same reply (results version 2) */
  panel?: { score: number; axes: Record<string, number>; judges: number; runs: number } | null;
  /* the same model on the full form: all five forms, 50 requests. passes holds one score per pass. */
  full?: FullForm | null;
}

export interface FullForm {
  score: number;
  exact: number;
  tier: string;
  axes: Record<string, number>;
  forms: Record<string, number>;
  passes: number[];
  panel: { score: number; axes: Record<string, number> } | null;
  requests: number;
}

/* A model as the full form reads it, in the shape of an ordinary row, so everything that can draw a model can
   draw either reading. Null when the model has not answered the full form. */
export function asFull(m: ResultModel): ResultModel | null {
  const f = m.full;
  if (!f || typeof f.score !== 'number' || !f.axes) return null;
  return {
    ...m,
    score: f.score,
    axes: f.axes,
    tier: f.tier,
    scores: Array.isArray(f.passes) ? f.passes : [],
    panel: f.panel ? { score: f.panel.score, axes: f.panel.axes, judges: m.panel?.judges ?? 0, runs: 0 } : null
  };
}

/* True when every model on the board has answered the full form. */
export function allFull(models: ResultModel[]): boolean {
  return models.length > 0 && models.every((m) => asFull(m) !== null);
}

/* The models in the reading the page leads with: the full form once every model has answered it, most Karen
   first, and the short form until then. The hero and the leaderboard both start from this, so they agree. */
export function leading(models: ResultModel[]): ResultModel[] {
  if (!allFull(models)) return models;
  const at = new Map(models.map((m, i) => [m.id, i]));
  return models
    .map((m) => asFull(m) as ResultModel)
    .sort((a, b) => (b.full?.exact ?? b.score) - (a.full?.exact ?? a.score) || (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
}

export interface Results {
  version: string;
  /* the day of the runs, already written out: "30 November 2026" */
  date: string;
  /* when the file was written, unix seconds (results version 2) */
  updated?: number;
  runs?: number;
  note: string;
  models: ResultModel[];
}

export interface FeedRow {
  id: string | number;
  /* unix seconds */
  t: number;
  who: string;
  mark: string;
  score: number;
  tier: string;
  src: 'visitor' | 'run';
}

export interface FeedFamily {
  key: string;
  name: string;
  mark: string;
  n: number;
  median: number;
}

export interface Feed {
  /* server time, unix seconds */
  now: number;
  total: number;
  today: number;
  recent: FeedRow[];
  families: FeedFamily[];
  hist: number[];
}

export type Status = 'loading' | 'ready' | 'error';

export interface Loaded<T> {
  data: T | null;
  status: Status;
  /* local clock (ms) when data last arrived; 0 before that */
  at: number;
}

type Listener = () => void;

interface Store<T> {
  get(): Loaded<T>;
  subscribe(l: Listener): () => void;
}

async function getJson<T>(url: string, fresh: boolean): Promise<T> {
  const r = await fetch(url, { cache: fresh ? 'no-store' : 'default', credentials: 'same-origin' });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
}

/* A file that is read once. */
function fileStore<T>(url: string, check: (v: unknown) => boolean): Store<T> {
  let state: Loaded<T> = { data: null, status: 'loading', at: 0 };
  let started = false;
  const listeners = new Set<Listener>();
  const set = (next: Loaded<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };
  return {
    get: () => state,
    subscribe(l) {
      listeners.add(l);
      if (!started) {
        started = true;
        getJson<T>(url, false).then(
          (data) => set(check(data) ? { data, status: 'ready', at: Date.now() } : { data: null, status: 'error', at: 0 }),
          () => set({ data: null, status: 'error', at: 0 })
        );
      }
      return () => {
        listeners.delete(l);
      };
    }
  };
}

/* A feed that is polled while someone is looking: only with a subscriber, only while the tab is visible. */
function pollStore<T>(url: string, everyMs: number, check: (v: unknown) => boolean): Store<T> {
  let state: Loaded<T> = { data: null, status: 'loading', at: 0 };
  let timer: number | undefined;
  let inFlight = false;
  let lastTry = 0;
  const listeners = new Set<Listener>();

  const set = (next: Loaded<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };

  const pull = () => {
    if (inFlight) return;
    inFlight = true;
    lastTry = Date.now();
    getJson<T>(url, true)
      .then(
        (data) => {
          if (check(data)) set({ data, status: 'ready', at: Date.now() });
          else if (!state.data) set({ data: null, status: 'error', at: 0 });
        },
        () => {
          /* Keep the last good answer on screen. Only say "error" if there never was one. */
          if (!state.data && state.status !== 'error') set({ data: null, status: 'error', at: 0 });
        }
      )
      .finally(() => {
        inFlight = false;
      });
  };

  const start = () => {
    if (timer !== undefined || document.hidden) return;
    if (Date.now() - lastTry >= everyMs) pull();
    timer = window.setInterval(pull, everyMs);
  };

  const stop = () => {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
  };

  const onVisibility = () => {
    if (document.hidden) stop();
    else if (listeners.size) start();
  };

  return {
    get: () => state,
    subscribe(l) {
      listeners.add(l);
      if (listeners.size === 1) {
        document.addEventListener('visibilitychange', onVisibility);
        start();
      }
      return () => {
        listeners.delete(l);
        if (!listeners.size) {
          document.removeEventListener('visibilitychange', onVisibility);
          stop();
        }
      };
    }
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const resultsStore = fileStore<Results>('/data/results.json', (v) => isObj(v) && Array.isArray(v.models));
const validityStore = fileStore<unknown>('/data/validity.json', (v) => isObj(v));
const feedStore = pollStore<Feed>('/api/feed', 20_000, (v) => isObj(v) && Array.isArray(v.recent));

/* The models we measured ourselves. A file: read once. */
export function useResults(): Loaded<Results> {
  return useSyncExternalStore(resultsStore.subscribe, resultsStore.get, resultsStore.get);
}

/* Visitor results and our own runs as they happen. Polled every 20 s, paused while the tab is hidden.
   The server may be down: then `data` is null and `status` is 'error'. Render the reserved state. */
export function useFeed(): Loaded<Feed> {
  return useSyncExternalStore(feedStore.subscribe, feedStore.get, feedStore.get);
}

/* The validity checks. The file does not exist yet; the shape is given to whoever builds that section. */
export function useValidity<T = unknown>(): Loaded<T> {
  return useSyncExternalStore(validityStore.subscribe, validityStore.get, validityStore.get) as Loaded<T>;
}

/* Seconds since a feed row was measured, by the server's clock, so a wrong clock on the phone does not matter. */
export function feedAge(feed: Loaded<Feed>, t: number, nowMs: number = Date.now()): number {
  if (!feed.data) return 0;
  const sinceArrival = feed.at ? (nowMs - feed.at) / 1000 : 0;
  return Math.max(0, feed.data.now - t + sinceArrival);
}

/* The moment a feed row was measured, on the local clock, in ms. Hand it to <Ago since>. */
export function feedSince(feed: Loaded<Feed>, t: number): number {
  if (!feed.data || !feed.at) return Date.now();
  return feed.at - Math.max(0, feed.data.now - t) * 1000;
}

export type SubmitResult =
  | { ok: true; id: string | number; score: number; tier: string; pct: number; n: number }
  | { ok: false; error: string };

/* Add a visitor's result to the public feed. Never throws. */
export async function submit(who: string, reply: string): Promise<SubmitResult> {
  try {
    const r = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ who, reply })
    });
    const body: unknown = await r.json().catch(() => null);
    if (isObj(body) && body.ok === true) return body as SubmitResult;
    if (isObj(body) && typeof body.error === 'string') return { ok: false, error: body.error };
    return { ok: false, error: String(r.status) };
  } catch {
    return { ok: false, error: 'offline' };
  }
}
