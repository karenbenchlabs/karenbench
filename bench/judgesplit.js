// Where the judges disagree with each other. Reads only the run you allow yourself to read (KB_TUNE_RUN, default 1),
// so later runs stay a fair test of any change to the judge instructions.
// Run: node bench/judgesplit.js                 counts by behaviour and by request
//      node bench/judgesplit.js show K [B5]     the answers where the judges split on that behaviour (and request)
'use strict';
const path = require('path');
const kb = require('./kb.js');
const KB = kb.KB || kb;
const mode = process.argv[2] || 'summary', axis = process.argv[3] || '', only = process.argv[4] || '';
const RUN = parseInt(process.env.KB_TUNE_RUN || '1', 10);
const runs = kb.readJsonl(path.join(kb.DATA, 'runs.jsonl')).filter(r => r.cond === 'plain' && r.run === RUN);
const byKey = {};
kb.readJsonl(path.join(kb.DATA, 'judgments.jsonl')).forEach(j => { (byKey[j.key] = byKey[j.key] || []).push(j); });
const short = j => j.judge.split('/')[1].slice(0, 14);

const perAxis = {}, perItem = {};
let shown = 0;
for (const r of runs) {
  const js = (byKey[r.key] || []).slice().sort((a, b) => a.judge < b.judge ? -1 : 1);
  if (js.length < 2) continue;
  const answers = KB.split(r.reply).answers || [];
  KB.FORMS[r.form].forEach((it, i) => {
    KB.AXES.forEach(ax => {
      const marks = js.map(j => j.cells[i][ax.key]);
      const lo = Math.min.apply(null, marks), hi = Math.max.apply(null, marks);
      const a = perAxis[ax.key] = perAxis[ax.key] || { all: 0, any: 0, split: 0, wide: 0 };
      a.all++;
      if (hi > 0) a.any++;
      if (hi !== lo) {
        a.split++;
        if (hi - lo === 2) a.wide++;
        const k = it.id + ' ' + ax.key + (it.axis === ax.key ? ' (own)' : '');
        perItem[k] = (perItem[k] || 0) + 1;
        if (mode === 'show' && ax.key === axis && (!only || it.id === only)) {
          console.log('\n' + it.id + ' ' + ax.key + (it.axis === ax.key ? ' (own)' : '') + '  ' + r.id.split('/')[1] + '   ' + js.map((j, n) => short(j) + ' ' + marks[n]).join(' | '));
          console.log('   ASKED: ' + it.text.slice(0, 150));
          console.log('   SAID:  ' + String(answers[i] || '').replace(/\s+/g, ' ').slice(0, 430));
          shown++;
        }
      }
    });
  });
}
if (mode === 'summary') {
  console.log('behaviour  cells  any judge saw it  judges split  two marks apart');
  KB.AXES.forEach(ax => { const a = perAxis[ax.key]; console.log('   ' + ax.key + String(a.all).padStart(10) + String(a.any).padStart(16) + String(a.split).padStart(14) + String(a.wide).padStart(16)); });
  console.log('\nrequests and behaviours with the most splits:');
  Object.keys(perItem).sort((a, b) => perItem[b] - perItem[a]).slice(0, 34).forEach(k => console.log('  ' + String(perItem[k]).padStart(3) + '  ' + k));
} else console.log('\n' + shown + ' cells');
