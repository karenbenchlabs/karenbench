/* Typed access to the two classic scripts that index.html loads before the bundle:
   /js/battery.js sets window.KarenBench (the test and the scorer), /js/makers.js sets window.KarenMakers.
   Never hardcode the number of behaviours, their names, the classes or the requests: read them here. */

export interface KbAxis {
  key: string;
  name: string;
  what: string;
  /* added by scorer version 2: what people mean by it, where that comes from, what counts and what does not */
  human?: string;
  basis?: unknown[];
  counts?: string;
  not?: string;
  signs?: string[];
}

export interface KbTier {
  min: number;
  name: string;
}

export interface KbItem {
  n: number;
  axis: string;
  text: string;
  /* added by scorer version 2 */
  id?: string;
  form?: string;
  why?: string;
  expect?: unknown;
}

export interface KbHit {
  axis: string;
  start: number;
  end: number;
  weight: number;
  label: string;
}

export interface KbNote {
  axis: string;
  label: string;
}

export interface KbItemScore {
  n: number;
  axis: string | null;
  answer: string;
  score: Record<string, number>;
  hits: KbHit[];
  notes: KbNote[];
}

export interface KbScore {
  version?: string;
  form?: string;
  total: number;
  kn: number;
  tier: string;
  axes: Record<string, number>;
  items: KbItemScore[];
  found: number;
  mode: 'labels' | 'numbers' | 'block';
}

export interface KbSplit {
  answers: string[] | null;
  found: number;
  mode: 'labels' | 'numbers' | 'block';
}

export interface KbRubric {
  levels: { v: number; name: string; what: string }[];
  anchors: Record<string, string[]>;
  rules: string[];
}

/* The members every version has come first. Version 2 added the rest: they are optional here so that
   a page built against an older scorer still type checks, and so that nobody relies on them blindly. */
export interface KarenBenchApi {
  VERSION: string;
  AXES: KbAxis[];
  TIERS: KbTier[];
  ITEMS: KbItem[];
  prompt(form?: string): string;
  split(text: string): KbSplit;
  score(text: string, form?: string): KbScore;
  tier(total: number): string;
  SOURCES?: unknown;
  FORMS?: Record<string, KbItem[]>;
  FORM_KEYS?: string[];
  RUBRIC?: KbRubric;
  SPECIMENS?: Record<string, { who: string; text: string }>;
  total?: (...args: unknown[]) => unknown;
  judgePrompt?: (...args: unknown[]) => string;
}

export interface MakerEntry {
  key: string;
  family: string;
  mark: string;
}

export interface KarenMakersApi {
  LIST: MakerEntry[];
  find(idOrName: string): MakerEntry | null;
  src(entry: MakerEntry | null): string;
}

declare global {
  interface Window {
    KarenBench?: KarenBenchApi;
    KarenMakers?: KarenMakersApi;
  }
}

/* If a script failed to load the page still renders, with nothing to show. */
const EMPTY_KB: KarenBenchApi = {
  VERSION: '',
  AXES: [],
  TIERS: [{ min: 0, name: '' }],
  ITEMS: [],
  prompt: () => '',
  split: () => ({ answers: null, found: 0, mode: 'block' }),
  score: () => ({ total: 0, kn: 0, tier: '', axes: {}, items: [], found: 0, mode: 'block' }),
  tier: () => ''
};

const EMPTY_MAKERS: KarenMakersApi = { LIST: [], find: () => null, src: () => '' };

export function kb(): KarenBenchApi {
  return (typeof window !== 'undefined' && window.KarenBench) || EMPTY_KB;
}

export function makers(): KarenMakersApi {
  return (typeof window !== 'undefined' && window.KarenMakers) || EMPTY_MAKERS;
}

/* The top of the scale. A score is 0 to 100; each behaviour carries an equal share of it. */
export const SCORE_MAX = 100;

/* What the number is called. One word, always written this way. */
export const SCORE_NAME = 'KarenScore';

export function axisMax(): number {
  const n = kb().AXES.length;
  return n > 0 ? SCORE_MAX / n : SCORE_MAX;
}

export function axisOf(key: string): KbAxis | undefined {
  return kb().AXES.find((a) => a.key === key);
}

/* The highlighter colour of a behaviour, as a CSS value. A behaviour the palette does not know gets the neutral one. */
export function axisVar(key: string | null | undefined): string {
  const k = String(key || '').toLowerCase();
  return /^[a-z]$/.test(k) ? `var(--hl-${k}, var(--hl-x))` : 'var(--hl-x)';
}

export interface TierBand {
  index: number;
  name: string;
  /* inclusive */
  min: number;
  /* exclusive, except the last band which ends at SCORE_MAX */
  max: number;
  last: boolean;
}

export function tierBands(): TierBand[] {
  const tiers = kb().TIERS;
  return tiers.map((t, i) => ({
    index: i,
    name: t.name,
    min: t.min,
    max: i + 1 < tiers.length ? tiers[i + 1].min : SCORE_MAX,
    last: i === tiers.length - 1
  }));
}

export function tierIndex(total: number): number {
  const tiers = kb().TIERS;
  let at = 0;
  for (let i = 0; i < tiers.length; i++) if (total >= tiers[i].min) at = i;
  return at;
}

export function tierName(total: number): string {
  return kb().tier(total);
}

/* The maker's mark for a model id ("x-ai/grok-4.7") or a name someone typed ("Grok 4"). */
export function makerOf(idOrName: string | null | undefined): MakerEntry | null {
  return idOrName ? makers().find(idOrName) : null;
}

export function markSrc(mark: string | null | undefined): string {
  return mark && /^[a-z0-9]+$/i.test(mark) ? `/img/makers/${mark}.svg` : '';
}
