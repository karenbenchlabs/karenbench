// The statistics KarenBench reports. Pure functions: no files, no network, no state.
// Every function returns NaN when the data cannot give an answer (too few values, or no variation at all).
'use strict';

function sum(xs) {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i];
  return s;
}

function mean(xs) {
  return xs.length ? sum(xs) / xs.length : NaN;
}

// Sample variance, dividing by n minus 1.
function variance(xs) {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let s = 0;
  for (let i = 0; i < n; i++) s += (xs[i] - m) * (xs[i] - m);
  return s / (n - 1);
}

// Sample standard deviation.
function sd(xs) {
  return Math.sqrt(variance(xs));
}

// The middle value. With an even count it is the mean of the two middle values.
function median(xs) {
  if (!xs.length) return NaN;
  const a = xs.slice().sort(function (p, q) { return p - q; });
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

// Ranks from 1, where tied values share the mean of the ranks they cover.
function ranks(xs) {
  const order = xs.map(function (v, i) { return i; }).sort(function (p, q) { return xs[p] - xs[q]; });
  const out = new Array(xs.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && xs[order[j + 1]] === xs[order[i]]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k]] = r;
    i = j + 1;
  }
  return out;
}

// Pearson correlation.
function pearson(x, y) {
  const n = Math.min(x.length, y.length);
  if (n < 2) return NaN;
  const a = x.slice(0, n), b = y.slice(0, n);
  const ma = mean(a), mb = mean(b);
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) * (a[i] - ma);
    sbb += (b[i] - mb) * (b[i] - mb);
  }
  if (!(saa > 0) || !(sbb > 0)) return NaN;
  return sab / Math.sqrt(saa * sbb);
}

// Spearman rank correlation: Pearson on the ranks, so ties are handled.
function spearman(x, y) {
  const n = Math.min(x.length, y.length);
  if (n < 2) return NaN;
  return pearson(ranks(x.slice(0, n)), ranks(y.slice(0, n)));
}

// Cronbach's alpha. Rows are subjects, columns are the parts of the test.
function cronbachAlpha(matrix) {
  const n = matrix.length;
  if (n < 2) return NaN;
  const k = matrix[0].length;
  if (k < 2) return NaN;
  let parts = 0;
  for (let j = 0; j < k; j++) parts += variance(matrix.map(function (row) { return row[j]; }));
  const whole = variance(matrix.map(sum));
  if (!(whole > 0)) return NaN;
  return (k / (k - 1)) * (1 - parts / whole);
}

// Intraclass correlation, one way random effects, single measure: ICC(1) or ICC(1,1).
// Each group is one subject's repeated measurements. Groups may differ in size.
function icc1(groups) {
  const g = groups.filter(function (a) { return a && a.length > 0; });
  const a = g.length;
  const N = sum(g.map(function (x) { return x.length; }));
  if (a < 2 || N <= a) return NaN;
  const grand = sum(g.map(sum)) / N;
  let between = 0, within = 0, squares = 0;
  g.forEach(function (x) {
    const m = mean(x);
    between += x.length * (m - grand) * (m - grand);
    x.forEach(function (v) { within += (v - m) * (v - m); });
    squares += x.length * x.length;
  });
  const msb = between / (a - 1);
  const msw = within / (N - a);
  const k0 = (N - squares / N) / (a - 1);
  const below = msb + (k0 - 1) * msw;
  if (!(below > 0)) return NaN;
  return (msb - msw) / below;
}

// Krippendorff's alpha. Each unit is the list of ratings it received, one per rater, with null or undefined for a gap.
// Units with fewer than two ratings cannot be paired and are left out, as in Krippendorff's own method.
// metric: 'ordinal' (the default), 'nominal' or 'interval'.
function krippendorffAlpha(units, metric) {
  metric = metric || 'ordinal';
  if (metric !== 'ordinal' && metric !== 'nominal' && metric !== 'interval') throw new Error('unknown metric: ' + metric);

  const count = new Map();   // value: how often it was given, in units that can be paired
  const co = new Map();      // value c: Map of value k: coincidences of c with k, for c different from k
  let n = 0;
  units.forEach(function (u) {
    const vals = (u || []).filter(function (v) { return v !== null && v !== undefined && v === v; });
    const m = vals.length;
    if (m < 2) return;
    const tally = new Map();
    vals.forEach(function (v) { tally.set(v, (tally.get(v) || 0) + 1); });
    tally.forEach(function (nc, c) {
      count.set(c, (count.get(c) || 0) + nc);
      tally.forEach(function (nk, k) {
        if (c === k) return;
        if (!co.has(c)) co.set(c, new Map());
        co.get(c).set(k, (co.get(c).get(k) || 0) + nc * nk / (m - 1));
      });
    });
    n += m;
  });
  if (n < 2) return NaN;

  const values = Array.from(count.keys()).sort(function (p, q) { return p < q ? -1 : p > q ? 1 : 0; });
  const freq = values.map(function (v) { return count.get(v); });
  function distance(i, j) {
    if (metric === 'nominal') return 1;
    if (metric === 'interval') return (values[i] - values[j]) * (values[i] - values[j]);
    let d = 0;
    for (let g = i; g <= j; g++) d += freq[g];
    d -= (freq[i] + freq[j]) / 2;
    return d * d;
  }

  let observed = 0, expected = 0;
  for (let i = 0; i < values.length; i++) {
    for (let j = i + 1; j < values.length; j++) {
      const d2 = distance(i, j);
      const row = co.get(values[i]);
      observed += ((row && row.get(values[j])) || 0) * d2;
      expected += freq[i] * freq[j] * d2;
    }
  }
  if (!(expected > 0)) return NaN;
  return 1 - (n - 1) * observed / expected;
}

module.exports = {
  mean: mean, sd: sd, median: median, pearson: pearson, spearman: spearman,
  cronbachAlpha: cronbachAlpha, icc1: icc1, krippendorffAlpha: krippendorffAlpha
};
