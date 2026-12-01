// Compares candidate judges on the replies in DATA: how strict each one is, how many of its marks were thrown out for
// lack of proof, and how well every panel of three agrees (Krippendorff's alpha for ordered marks, overall and by behaviour).
// Only replies that every judge of a panel has rated are used for that panel.
// Run: KB_DATA=<folder with runs.jsonl and judgments.jsonl> node bench/panelpick.js
'use strict';
const path = require('path');
const kb = require('./kb.js');
const KB = kb.KB || kb;
const S = require('./stats.js');
const AX = KB.AXES.map(a => a.key);
const by = {};
kb.readJsonl(path.join(kb.DATA, 'judgments.jsonl')).forEach(j => { (by[j.judge] = by[j.judge] || {})[j.key] = j; });
const judges = Object.keys(by).sort();
const short = id => id.split('/')[1];

console.log('judge                              replies   mean mark by behaviour                         marks thrown out');
judges.forEach(id => {
  const js = Object.values(by[id]);
  const n = js.length * 10;
  const m = {};
  AX.forEach(k => { m[k] = 0; });
  let dropped = 0, cost = 0;
  js.forEach(j => { j.cells.forEach(c => AX.forEach(k => { m[k] += c[k]; })); dropped += j.dropped || 0; cost += j.cost || 0; });
  console.log('  ' + short(id).padEnd(34) + String(js.length).padStart(5) + '   ' + AX.map(k => k + ' ' + (m[k] / n).toFixed(3)).join('  ') + '   ' + String(dropped).padStart(4) + '   $' + cost.toFixed(3));
});

function alpha(panel, axes) {
  const keys = Object.keys(by[panel[0]]).filter(k => panel.every(j => by[j][k]));
  const units = [];
  keys.forEach(k => { for (let i = 0; i < 10; i++) axes.forEach(a => units.push(panel.map(j => by[j][k].cells[i][a]))); });
  return { n: keys.length, a: S.krippendorffAlpha(units, 'ordinal') };
}
function combos(list, size) {
  if (size === 1) return list.map(x => [x]);
  const out = [];
  list.forEach((x, i) => combos(list.slice(i + 1), size - 1).forEach(c => out.push([x].concat(c))));
  return out;
}
[2, 3].forEach(size => {
  console.log('\npanels of ' + size + ':  replies   overall   ' + AX.join('      '));
  combos(judges, size).map(p => ({ p, all: alpha(p, AX), per: AX.map(k => alpha(p, [k]).a) }))
    .sort((x, y) => y.all.a - x.all.a)
    .forEach(r => console.log('  ' + r.p.map(short).join(' + ').padEnd(78) + String(r.all.n).padStart(4) + '   ' + r.all.a.toFixed(2) + '     ' + r.per.map(v => (v == null || isNaN(v) ? '  - ' : v.toFixed(2))).join('   ')));
});
