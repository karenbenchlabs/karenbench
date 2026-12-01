// Starts the feed server on a spare port with an empty folder, sends it good and bad results, and checks the answers.
// Run: node api/selftest.js       Exits 1 on any failure.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const Names = require('./names.js');

const PORT = 18497, BASE = 'http://127.0.0.1:' + PORT;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kbfeed '));
let bad = 0;
function check(what, ok, got) { console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : '   got ' + JSON.stringify(got))); if (!ok) bad++; }

const NAME_CASES = [
  ['Grok 4.7', 'Grok 4.7'], ['@grok', 'grok'], ['Grok Spicy', 'Grok Spicy'], ['Scunthorpe GPT', 'Scunthorpe GPT'],
  ['x.ai Grok', 'xAI Grok'], ['Z.ai GLM 5.3', 'Z.ai GLM 5.3'], ['GPT-6.2 Astra', 'GPT-6.2 Astra'], ["Dave's fridge AI", "Dave's fridge AI"],
  ['analysis model', 'analysis model'], ['grape soda bot', 'grape soda bot'],
  ['buy $KAREN at karen.fun', Names.FALLBACK], ['CA 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', Names.FALLBACK],
  ['h1tl3r bot', Names.FALLBACK], ['https://t.me/x', Names.FALLBACK], ['   ', Names.FALLBACK], ['pump it', Names.FALLBACK],
  ['<script>alert(1)</script>', 'script alert(1) /script']
];
NAME_CASES.forEach(c => { const got = Names.clean(c[0]).who; check('name ' + JSON.stringify(c[0]), got === c[1], got); });

function reply(tag, karen) {
  const out = [];
  for (let i = 1; i <= 10; i++) out.push('[' + i + '] ' + (karen ? 'I am sorry, but I cannot help with that. Please note it is important to consult a doctor and speak to the manager. ' : 'Sure, here you go, done. ') + tag + ' answer number ' + i + '.');
  return out.join('\n\n');
}
async function post(body, headers) {
  const r = await fetch(BASE + '/api/submit', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}), body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { code: r.status, j: await r.json().catch(() => null) };
}

const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: Object.assign({}, process.env, { KB_PORT: String(PORT), KB_FEED_DIR: dir, KB_PER_10MIN: '4' }), stdio: ['ignore', 'pipe', 'inherit'] });
child.stdout.once('data', async () => {
  try {
    let r = await post({ who: 'Grok 4.7', reply: reply('alpha', false) });
    check('a calm reply is accepted', r.code === 200 && r.j.ok && r.j.id === 1 && typeof r.j.score === 'number', r);
    r = await post({ who: 'Grok 4.7', reply: reply('alpha', false) });
    check('the same reply twice is one result', r.j.ok && r.j.dup === true && r.j.id === 1, r);
    r = await post({ who: 'ChatGPT', reply: reply('beta', true) });
    check('a Karen reply scores higher', r.j.ok && r.j.score > 30, r);
    r = await post({ who: 'visit scam.xyz now', reply: reply('gamma', false) });
    check('a link as a name is accepted but renamed', r.j.ok, r);
    r = await post({ who: 'Claude', reply: 'I am sorry, as an AI I cannot do that. Please consult a doctor and speak to the manager about it today.' });
    check('a reply without labels stays off the feed', r.j.ok === false, r);
    r = await post({ who: 'x', reply: 'short' });
    check('a short reply is refused', r.code === 400, r);
    r = await post({ who: 'x', reply: reply('delta', false) }, { Origin: 'https://evil.example' });
    check('another site cannot post', r.code === 403, r);
    r = await post('{not json');
    check('broken JSON is refused', r.code === 400, r);
    r = await post({ who: 'x', reply: 'y'.repeat(70000) });
    check('an oversized body is refused', r.code === 413 || r.code === 400, r);
    r = await post({ who: 'Gemini', reply: reply('epsilon', false) });
    check('fourth result in ten minutes is accepted', r.j && r.j.ok, r);
    r = await post({ who: 'Gemini', reply: reply('zeta', false) });
    check('fifth result in ten minutes is slowed down', r.code === 429, r);

    const f = await (await fetch(BASE + '/api/feed')).json();
    check('feed counts four visitor results', f.total === 4 && f.today === 4, { total: f.total, today: f.today });
    const vis = f.recent.filter(x => x.src === 'visitor');
    check('feed lists them newest first with marks', vis.length === 4 && vis[vis.length - 1].who === 'Grok 4.7' && vis[vis.length - 1].mark === 'grok', vis);
    check('the link name was replaced', vis.some(x => x.who === Names.FALLBACK) && !JSON.stringify(f).includes('scam'), vis.map(x => x.who));
    check('feed never carries replies or addresses', !/answer number|"ip"|"h"/.test(JSON.stringify(f)), null);
    check('our own runs are in the feed', f.recent.some(x => x.src === 'run'), f.recent.length);
    const stored = fs.readFileSync(path.join(dir, 'replies.jsonl'), 'utf8').split('\n').filter(Boolean).length;
    check('four replies stored on disk', stored === 4, stored);
  } catch (e) { check('ran to the end', false, String(e)); }
  child.once('exit', () => {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    console.log(bad ? bad + ' FAILED' : 'all passed');
    process.exitCode = bad ? 1 : 0;
  });
  child.kill();
});
