// Look at the visitor feed and take a result off it. Run on the box:
//   node /opt/karenbench/api/admin.js list [how many]
//   node /opt/karenbench/api/admin.js hide <id> [<id> ...]     then: systemctl kill -s HUP karenbench-api
//   node /opt/karenbench/api/admin.js reply <id>               prints the stored reply for one result
// Nothing is deleted. Hiding adds a line; the server skips hidden results after the HUP.
'use strict';
const fs = require('fs');
const path = require('path');
const DIR = process.env.KB_FEED_DIR || (fs.existsSync('/opt/karenbench/data/feed') ? '/opt/karenbench/data/feed' : path.join(__dirname, '../data/feed'));
const FEED = path.join(DIR, 'feed.jsonl'), REPLIES = path.join(DIR, 'replies.jsonl');
const cmd = process.argv[2];

function lines(f) { return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean) : []; }

if (cmd === 'list') {
  const n = parseInt(process.argv[3] || '30', 10), all = lines(FEED), hidden = {};
  all.forEach(e => { if (e.hide != null) hidden[e.hide] = true; });
  const rows = all.filter(e => typeof e.id === 'number');
  rows.slice(-n).forEach(e => console.log(String(e.id).padStart(6), new Date(e.t * 1000).toISOString().slice(0, 16).replace('T', ' '), String(e.score).padStart(3), (hidden[e.id] ? '[hidden] ' : '') + e.who, e.fam ? '(' + e.fam + ')' : ''));
  console.log(rows.length, 'results,', Object.keys(hidden).length, 'hidden');
} else if (cmd === 'hide') {
  const ids = process.argv.slice(3).map(Number).filter(Number.isFinite);
  if (!ids.length) { console.error('give one or more ids'); process.exit(1); }
  ids.forEach(id => fs.appendFileSync(FEED, JSON.stringify({ hide: id }) + '\n'));
  console.log('hidden:', ids.join(', '), '\nnow run: systemctl kill -s HUP karenbench-api');
} else if (cmd === 'reply') {
  const id = Number(process.argv[3]), r = lines(REPLIES).find(x => x.id === id);
  console.log(r ? 'typed name: ' + r.who + '\n\n' + r.reply : 'no stored reply for ' + id);
} else {
  console.log('usage: admin.js list [n] | hide <id>... | reply <id>');
}
