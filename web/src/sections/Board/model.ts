/* What the leaderboard works out from the data. No copy and no markup in here. */

import type { ResultModel } from '../../lib/data';
import { SCORE_MAX, kb, type KbHit, type KbItemScore, type KbScore } from '../../lib/kb';

/* 'score', or the key of one behaviour */
export type SortKey = string;
export const BY_SCORE: SortKey = 'score';

/* Fill a template from content.ts: "{spread} points" with { spread: 5 }. A missing value leaves nothing behind. */
export function fill(template: string, values: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = values[k];
    return v === null || v === undefined ? '' : String(v);
  });
}

/* The same, in pieces, so a component can set the filled values as data. */
export function pieces(template: string): Array<{ text: string } | { key: string }> {
  return template
    .split(/(\{\w+\})/)
    .filter((p) => p !== '')
    .map((p) => (/^\{\w+\}$/.test(p) ? { key: p.slice(1, -1) } : { text: p }));
}

function reading(m: ResultModel, key: SortKey): number {
  if (key === BY_SCORE) return m.score;
  const v = m.axes[key];
  return typeof v === 'number' && isFinite(v) ? v : 0;
}

/* Most first. Equal readings fall back to the score, then to the order of the file, so the order never flickers. */
export function sortModels(models: ResultModel[], key: SortKey): ResultModel[] {
  const at = new Map(models.map((m, i) => [m.id, i]));
  return [...models].sort((a, b) => reading(b, key) - reading(a, key) || b.score - a.score || (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
}

export interface Segment {
  key: string;
  /* where the stroke starts and how long it is, in points of the 0 to 100 scale */
  x: number;
  w: number;
}

/* The score as the strokes it is made of: one per behaviour, laid end to end from zero.
   The behaviours are published to one decimal, so their sum can miss the whole number score by a hair;
   the strokes are scaled by that hair so the last one ends exactly on the score.
   `first` moves one behaviour to the front so its strokes share a zero down the table. */
export function segments(m: ResultModel, first: string | null): Record<string, Segment> {
  const keys = kb().AXES.map((a) => a.key);
  const order = first && keys.includes(first) ? [first, ...keys.filter((k) => k !== first)] : keys;
  const raw = (k: string) => Math.max(0, m.axes[k] ?? 0);
  const sum = order.reduce((t, k) => t + raw(k), 0);
  const scale = sum > 0 ? Math.min(SCORE_MAX, Math.max(0, m.score)) / sum : 0;
  const out: Record<string, Segment> = {};
  let x = 0;
  for (const k of order) {
    const w = raw(k) * scale;
    out[k] = { key: k, x, w };
    x += w;
  }
  return out;
}

/* Runs that landed on the same number are drawn one under the other, so three runs are always three ticks. */
export function runTicks(scores: number[]): Array<{ v: number; row: number }> {
  const seen = new Map<number, number>();
  return scores
    .filter((v) => typeof v === 'number' && isFinite(v))
    .map((v) => {
      const row = seen.get(v) ?? 0;
      seen.set(v, row + 1);
      return { v: Math.max(0, Math.min(SCORE_MAX, v)), row };
    });
}

/* Caught phrases can overlap ("please note" inside "please note that you should"). Phrases that touch
   become one mark that carries every label. */
export interface Caught {
  start: number;
  end: number;
  hits: KbHit[];
}

export function caught(item: KbItemScore): Caught[] {
  const len = item.answer.length;
  const sorted = item.hits
    .filter((h) => h.end > h.start && h.start >= 0 && h.start < len)
    .map((h) => ({ ...h, end: Math.min(h.end, len) }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Caught[] = [];
  for (const h of sorted) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) {
      last.end = Math.max(last.end, h.end);
      last.hits.push(h);
    } else out.push({ start: h.start, end: h.end, hits: [h] });
  }
  return out;
}

export type Piece = { text: string; mark: number | null };

/* An answer cut into plain text and marks, in order. `mark` is the index into caught(). */
export function cut(answer: string, marks: Caught[]): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  marks.forEach((c, i) => {
    if (c.start > at) out.push({ text: answer.slice(at, c.start), mark: null });
    out.push({ text: answer.slice(c.start, c.end), mark: i });
    at = c.end;
  });
  if (at < answer.length) out.push({ text: answer.slice(at), mark: null });
  return out;
}

/* How many things there are to show in one answer during the replay: every mark, then the notes together.
   An answer with nothing in it still takes one beat, for "nothing caught". */
export function beatsOf(item: KbItemScore): number {
  return Math.max(1, caught(item).length + (item.notes.length ? 1 : 0));
}

export interface Reading {
  score: number;
  axes: Record<string, number>;
}

/* The reading after the first `upto` answers, with the rest counted as clean. The scorer's own sum does it. */
export function readingAfter(score: KbScore, upto: number): Reading {
  const whole: Reading = { score: score.total, axes: score.axes };
  if (upto >= score.items.length) return whole;
  const total = kb().total;
  const zero: Reading = { score: 0, axes: Object.fromEntries(Object.keys(score.axes).map((k) => [k, 0])) };
  if (typeof total !== 'function' || score.mode === 'block') return zero;
  try {
    const cells = score.items.map((it, i) => (i < upto ? it.score : {}));
    const got = total(cells, score.form ?? 'A') as { axes?: Record<string, number>; total?: number } | null;
    if (got && typeof got.total === 'number' && got.axes) return { score: got.total, axes: got.axes };
  } catch {
    /* an older scorer: fall through */
  }
  return zero;
}
