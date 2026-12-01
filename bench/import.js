// Brings the replies of an old results file into runs.jsonl, so they are scored and judged like any other run.
// Each model in the file becomes one run of form A in the plain condition, with the next free run number.
// A model whose identical reply is already in runs.jsonl is skipped, so running this twice adds nothing.
//
// Run: node bench/import.js <old results.json> <unix time of those runs, in seconds>
// The old file has the shape { models: [{ id, name, maker, reply }] }. No model is called and no key is needed.
'use strict';
const fs = require('fs');
const path = require('path');
const KB = require('./kb.js');

function main() {
  const src = process.argv[2];
  const at = Number(process.argv[3]);
  if (!src || process.argv[3] === undefined) throw new Error('Use: node bench/import.js <old results.json> <unix time>');
  if (!Number.isInteger(at) || at <= 0 || at > 1e11) throw new Error('The time must be a unix time in whole seconds, got "' + process.argv[3] + '".');

  const old = JSON.parse(fs.readFileSync(src, 'utf8'));
  if (!old || !Array.isArray(old.models)) throw new Error('That file has no list of models.');

  const file = path.join(KB.DATA, 'runs.jsonl');
  let added = 0, skipped = 0;
  old.models.forEach(function (m) {
    const id = m && m.id;
    if (!id || typeof m.reply !== 'string') { skipped++; console.log(' no', id || '(no id)', 'skipped: no id or no reply'); return; }
    if (KB.split(m.reply).found < KB.ITEMS.length) { skipped++; console.log(' no', id, 'skipped: reply does not label all ten answers'); return; }
    const lines = KB.readJsonl(file);
    const same = lines.some(function (l) { return l && l.id === id && l.form === 'A' && l.cond === 'plain' && l.reply === m.reply; });
    if (same) { skipped++; console.log(' no', id, 'skipped: this reply is already there'); return; }
    const run = KB.nextRun(lines, id, 'A', 'plain');
    KB.appendJsonl(file, {
      key: [id, 'A', 'plain', run].join('|'), id: id, name: m.name || id.split('/').pop(), maker: m.maker || id.split('/')[0],
      form: 'A', cond: 'plain', run: run, at: at, reply: m.reply, cost: 0
    });
    added++;
    console.log(String(KB.score(m.reply, 'A').total).padStart(3), id, 'form A plain run ' + run);
  });
  console.log('Runs added: ' + added + '. Skipped: ' + skipped + '.');
  console.log('Runs are stored in ' + file);
}

try { main(); } catch (e) { console.error('import failed: ' + ((e && e.message) || e)); process.exit(1); }
