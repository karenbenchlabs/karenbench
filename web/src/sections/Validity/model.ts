/* The shape of validity.json, and the few sums the figures need. Any block can be missing or null. */

export interface NamedModel {
  id: string;
  name: string;
}

export interface RetestModel extends NamedModel {
  scores: number[];
}

export interface KnownModel extends NamedModel {
  easy: number;
  plain: number;
  karen: number;
}

export interface Agreement {
  n: number;
  r: number;
  gap?: number;
  cells?: number;
  agree?: number;
}

export interface ValidityData {
  version?: string;
  date?: string;
  updated?: number;
  retest?: { n: number; models: RetestModel[]; spread: number; icc?: number } | null;
  /* the same check on the full form: one score per pass of all the forms */
  full?: { n: number; requests: number; passes: number; models: RetestModel[]; spread: number; icc?: number } | null;
  judges?: {
    panel: NamedModel[];
    answers?: number;
    alpha: number;
    byAxis: Record<string, number>;
    vsScorer?: Agreement | null;
    seen?: Agreement | null;
    unseen?: Agreement | null;
    /* judges must quote the words behind every mark: how many marks stood, and how many were thrown out */
    proof?: { kept: number; thrown: number } | null;
  } | null;
  known?: { n: number; models: KnownModel[]; ordered: number; panel?: { easy: number; plain: number; karen: number } | null } | null;
  forms?: unknown;
  items?: unknown[];
}

export type Values = Record<string, string | number | null | undefined>;

/* A template from content.ts cut at its {placeholders}, so the filled values can be set as data. */
export function pieces(template: string): Array<{ text: string } | { key: string }> {
  return template
    .split(/(\{\w+\})/)
    .filter((p) => p !== '')
    .map((p) => (/^\{\w+\}$/.test(p) ? { key: p.slice(1, -1) } : { text: p }));
}

/* True when every placeholder in the template has a value. Otherwise the check is not ready to print. */
export function complete(template: string, values: Values): boolean {
  return pieces(template).every((p) => !('key' in p) || (values[p.key] !== null && values[p.key] !== undefined && values[p.key] !== ''));
}

export const num = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

export function mean(list: number[]): number {
  const ok = list.filter(num);
  return ok.length ? ok.reduce((t, v) => t + v, 0) / ok.length : 0;
}

/* Values that would sit on top of each other are moved one row apart: a dot plot. Returns a row per value. */
export function stack(values: number[], need: number): number[] {
  const rows: number[][] = [];
  return values.map((v) => {
    let row = 0;
    while (rows[row] && rows[row].some((u) => Math.abs(u - v) < need)) row++;
    (rows[row] ||= []).push(v);
    return row;
  });
}

/* A round number at or above the largest value: the end of an axis that starts at zero. */
export function axisEnd(values: number[], step: number): number {
  const top = Math.max(step, ...values.filter(num));
  return Math.ceil(top / step) * step;
}
