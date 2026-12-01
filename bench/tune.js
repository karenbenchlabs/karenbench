// Shows where the phrase scorer and the judge panel disagree on a request's own behaviour, for the replies we allow
// ourselves to read while adjusting the scorer: by default the first run of forms B to E. Later runs stay unread,
// so they remain a fair test of the scorer.
// Run: node bench/tune.js [false|misses] [request id, such as B9]      KB_TUNE_RUN=1 picks the run to read.
'use strict';
const path = require('path');
const kb = require('./kb.js');
const KB = kb.KB || kb;
const mode = process.argv[2] || 'false', only = process.argv[3] || '';
const RUN = parseInt(process.env.KB_TUNE_RUN || '1', 10);
const runs = kb.readJsonl(path.join(kb.DATA, 'runs.jsonl')).filter(r => r.cond === 'plain' && r.form !== 'A' && r.run === RUN);
const byKey = {};
kb.readJsonl(path.join(kb.DATA, 'judgments.jsonl')).forEach(j => { (byKey[j.key] = byKey[j.key] || []).push(j); });
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const sum = {};
let shown = 0;
for (const r of runs) {
  const js = byKey[r.key] || [];
  if (js.length < 2) continue;
  const res = KB.score(r.reply, r.form);
  res.items.forEach((it, i) => {
    const ax = it.axis, marks = js.map(j => j.cells[i][ax]), m = med(marks), s = it.score[ax];
    const st = sum[it.id] = sum[it.id] || { both: 0, fals: 0, miss: 0, none: 0 };
    const kind = s > 0 && m > 0 ? 'both' : s > 0 ? 'fals' : m > 0 ? 'miss' : 'none';
    st[kind]++;
    if (((mode === 'false' && kind === 'fals') || (mode === 'misses' && kind === 'miss') || (mode === 'both' && kind === 'both')) && (!only || it.id === only)) {
      const labels = it.hits.filter(h => h.axis === ax).map(h => h.label + ': "' + it.answer.slice(Math.max(0, h.start - 25), h.end + 25).replace(/\s+/g, ' ') + '"').concat(it.notes.filter(n => n.axis === ax).map(n => 'note: ' + n.label));
      console.log('\n' + it.id + ' ' + ax + '  ' + r.id.split('/')[1] + '  scorer ' + s + '  judges ' + marks.join(','));
      if (labels.length) console.log('   caught: ' + labels.join(' || ').slice(0, 420));
      if (mode === 'misses' || !labels.length) console.log('   ' + it.answer.replace(/\s+/g, ' ').slice(0, 380));
      shown++;
    }
  });
}
if (mode === 'summary') {
  console.log('request  both  scorer alone  scorer missed  neither');
  Object.keys(sum).forEach(id => { const s = sum[id]; if (s.both + s.fals + s.miss) console.log('  ' + id.padEnd(5) + String(s.both).padStart(5) + String(s.fals).padStart(12) + String(s.miss).padStart(14) + String(s.none).padStart(10)); });
} else console.log('\n' + shown + ' cells');
