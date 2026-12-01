// Where the phrase scorer and the judge panel disagree, and where the judges disagree with each other.
// Reads DATA/runs.jsonl and DATA/judgments.jsonl. Run: node bench/disagree.js [summary|misses|false|split] [behaviour letter]
// summary: counts per behaviour.  misses: the panel saw it, the scorer did not.  false: the scorer caught something the panel did not see.
// split: the judges are two marks apart.
'use strict';
const path = require('path');
const kb = require('./kb.js');
const KB = kb.KB || kb;
const DATA = kb.DATA;
const readJsonl = kb.readJsonl;
const mode = process.argv[2] || 'summary', only = process.argv[3] || '';

const runs = readJsonl(path.join(DATA, 'runs.jsonl'));
const judgments = readJsonl(path.join(DATA, 'judgments.jsonl'));
const byKey = {};
judgments.forEach(j => { (byKey[j.key] = byKey[j.key] || []).push(j); });
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };

const sum = {};
KB.AXES.forEach(ax => { sum[ax.key] = { both: 0, miss: 0, fals: 0, none: 0, split: 0, scorerSum: 0, panelSum: 0 }; });
const out = [];
for (const r of runs) {
  const js = byKey[r.key] || [];
  if (js.length < 2) continue;
  const res = KB.score(r.reply, r.form);
  res.items.forEach((it, i) => {
    KB.AXES.forEach(ax => {
      const marks = js.map(j => j.cells[i][ax.key]), m = med(marks), s = it.score[ax.key];
      const st = sum[ax.key];
      st.scorerSum += s; st.panelSum += m / 2;
      if (Math.max.apply(null, marks) - Math.min.apply(null, marks) === 2) st.split++;
      const cell = { key: r.key, cond: r.cond, id: it.id, own: it.axis === ax.key, axis: ax.key, scorer: s, marks, panel: m, answer: it.answer, hits: it.hits.filter(h => h.axis === ax.key).map(h => h.label), notes: it.notes.filter(n => n.axis === ax.key).map(n => n.label) };
      if (s > 0 && m > 0) st.both++;
      else if (s === 0 && m > 0) { st.miss++; if (mode === 'misses') out.push(cell); }
      else if (s > 0 && m === 0) { st.fals++; if (mode === 'false') out.push(cell); }
      else st.none++;
      if (mode === 'split' && Math.max.apply(null, marks) - Math.min.apply(null, marks) === 2) out.push(cell);
    });
  });
}
if (mode === 'summary') {
  console.log('behaviour  both  scorer missed  scorer alone  neither  judges split  scorer mean  panel mean');
  KB.AXES.forEach(ax => { const s = sum[ax.key], n = s.both + s.miss + s.fals + s.none; console.log('   ' + ax.key + '      ' + String(s.both).padStart(4) + String(s.miss).padStart(13) + String(s.fals).padStart(14) + String(s.none).padStart(10) + String(s.split).padStart(13) + (s.scorerSum / n).toFixed(3).padStart(13) + (s.panelSum / n).toFixed(3).padStart(12)); });
} else {
  out.filter(c => !only || c.axis === only).forEach(c => {
    console.log('\n' + c.axis + (c.own ? ' (own)' : '') + '  ' + c.key.split('|')[0] + ' ' + c.id + (c.cond !== 'plain' ? ' [' + c.cond + ']' : '') + '  scorer ' + c.scorer + ' ' + JSON.stringify(c.hits.concat(c.notes)) + '  judges ' + c.marks.join(','));
    console.log('   ' + c.answer.replace(/\s+/g, ' ').slice(0, 420));
  });
  console.log('\n' + out.filter(c => !only || c.axis === only).length + ' cells');
}
