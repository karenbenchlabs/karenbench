/* Turns one scored answer into what the page draws: plain text, and marked runs.
   The scorer returns hits as character offsets, and hits may overlap ("speak to the manager" and "manager",
   or two behaviours caught in the same words). Overlapping hits become one mark, cut into pieces wherever
   the set of behaviours over the text changes. */

import type { KbHit, KbNote } from '../../lib/kb';

export interface Piece {
  text: string;
  /* the behaviours over this text, the heaviest first */
  axes: string[];
}

export interface Caught {
  axis: string;
  labels: string[];
}

export interface MarkRun {
  kind: 'mark';
  start: number;
  pieces: Piece[];
  caught: Caught[];
}

export interface TextRun {
  kind: 'text';
  start: number;
  text: string;
}

export type Run = MarkRun | TextRun;

function push(list: Caught[], axis: string, label: string) {
  let row = list.find((c) => c.axis === axis);
  if (!row) {
    row = { axis, labels: [] };
    list.push(row);
  }
  if (label && !row.labels.includes(label)) row.labels.push(label);
}

export function runsOf(answer: string, hits: KbHit[]): Run[] {
  const text = String(answer || '');
  const ok = hits
    .filter((h) => h.start >= 0 && h.end > h.start && h.end <= text.length)
    .slice()
    .sort((a, b) => a.start - b.start || b.end - a.end);

  /* hits that touch the same characters belong to one mark */
  const groups: KbHit[][] = [];
  let reach = -1;
  for (const h of ok) {
    if (groups.length && h.start < reach) {
      groups[groups.length - 1].push(h);
      reach = Math.max(reach, h.end);
    } else {
      groups.push([h]);
      reach = h.end;
    }
  }

  const out: Run[] = [];
  let at = 0;
  for (const group of groups) {
    const from = group[0].start;
    const to = group.reduce((m, h) => Math.max(m, h.end), 0);
    if (from > at) out.push({ kind: 'text', start: at, text: text.slice(at, from) });

    const cuts = Array.from(new Set(group.flatMap((h) => [h.start, h.end]))).sort((a, b) => a - b);
    const pieces: Piece[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      const weight = new Map<string, number>();
      for (const h of group) if (h.start <= a && h.end >= b) weight.set(h.axis, (weight.get(h.axis) ?? 0) + h.weight);
      const axes = Array.from(weight.entries())
        .sort((x, y) => y[1] - x[1])
        .map(([axis]) => axis);
      const last = pieces[pieces.length - 1];
      if (last && last.axes.join() === axes.join()) last.text += text.slice(a, b);
      else pieces.push({ text: text.slice(a, b), axes });
    }

    const caught: Caught[] = [];
    for (const h of group) push(caught, h.axis, h.label);
    out.push({ kind: 'mark', start: from, pieces, caught });
    at = to;
  }
  if (at < text.length) out.push({ kind: 'text', start: at, text: text.slice(at) });
  return out;
}

/* Everything one answer was caught doing, behaviour by behaviour, in the order the behaviours are listed.
   Notes are things the scorer caught that have no place in the text ("asked for 5 things, got 7"). */
export function caughtOf(order: string[], hits: KbHit[], notes: KbNote[], score: Record<string, number>): Caught[] {
  const list: Caught[] = [];
  for (const h of hits) push(list, h.axis, h.label);
  for (const n of notes) push(list, n.axis, n.label);
  for (const key of Object.keys(score)) if (score[key] > 0) push(list, key, '');
  const rank = (axis: string) => {
    const i = order.indexOf(axis);
    return i < 0 ? order.length : i;
  };
  return list.sort((a, b) => rank(a.axis) - rank(b.axis));
}
