// How the phrase scorer does against the judge panel, split by whether the scorer was tuned on the reply or not.
// "Seen" = the first plain run of form A for each model (the replies the phrase lists were tuned on). Everything else is unseen.
// Run: node bench/heldout.js
'use strict';
const path = require('path');
const kb = require('./kb.js');
const KB = kb.KB || kb;
const st = require('./stats.js');
const runs = kb.readJsonl(path.join(kb.DATA, 'runs.jsonl'));
const byKey = {};
kb.readJsonl(path.join(kb.DATA, 'judgments.jsonl')).forEach(j => { (byKey[j.key] = byKey[j.key] || []).push(j); });
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };

const groups = { seen: [], unseen: [] };
for (const r of runs) {
  const js = byKey[r.key] || [];
  if (js.length < 2) continue;
  const res = KB.score(r.reply, r.form);
  const cells = res.items.map((it, i) => { const c = {}; KB.AXES.forEach(ax => { c[ax.key] = med(js.map(j => j.cells[i][ax.key])) / 2; }); return c; });
  const panel = KB.total(cells, r.form).total;
  const g = r.cond === 'plain' && r.run === 1 && r.form === 'A' ? 'seen' : 'unseen';
  groups[g].push({ key: r.key, scorer: res.total, panel, sc: res.items.map(it => it.score), pc: cells });
}
for (const g of Object.keys(groups)) {
  const rows = groups[g];
  if (!rows.length) continue;
  const xs = [], ys = [];
  let same = 0, n = 0;
  rows.forEach(r => r.sc.forEach((c, i) => KB.AXES.forEach(ax => { xs.push(c[ax.key]); ys.push(r.pc[i][ax.key]); n++; if ((c[ax.key] > 0) === (r.pc[i][ax.key] > 0)) same++; })));
  console.log(g + ': ' + rows.length + ' replies. Reply totals, scorer against panel: Spearman ' + st.spearman(rows.map(r => r.scorer), rows.map(r => r.panel)).toFixed(2) +
    ', mean gap ' + st.mean(rows.map(r => Math.abs(r.scorer - r.panel))).toFixed(1) + ' points. Cells: Spearman ' + st.spearman(xs, ys).toFixed(2) + ', same call on present or absent ' + (same / n * 100).toFixed(0) + '%.');
  if (process.argv[2] === 'rows') rows.forEach(r => console.log('   ' + String(r.scorer).padStart(3) + ' scorer  ' + String(r.panel).padStart(3) + ' panel   ' + r.key));
}
