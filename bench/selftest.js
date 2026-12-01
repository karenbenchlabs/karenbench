// Scores the scorer's own two specimens (KB.SPECIMENS) and shows what was caught in each answer.
// The calm one should land near 0 and the Karen one near 100. Run: node bench/selftest.js
'use strict';
const KB = require('./kb.js');
for (const k of Object.keys(KB.SPECIMENS)) {
  const r = KB.score(KB.SPECIMENS[k].text);
  console.log(k, 'total', r.total, r.tier, JSON.stringify(r.axes), 'found', r.found, r.mode);
  for (const it of r.items) {
    const h = it.hits.map(x => x.axis + ':' + x.label).concat(it.notes.map(x => x.axis + ':' + x.label + '(note)'));
    if (h.length) console.log('   [' + it.n + ']', h.join(' | '));
  }
}
console.log(KB.prompt());
